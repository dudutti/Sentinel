// Monitor orchestrator: cron + per-site checks + incident lifecycle + websocket fanout.
import cron from 'node-cron';
import { URL } from 'node:url';
import { checkHttp, checkSsl } from './checkers/http.js';
import { SiteRepo, CheckRepo, IncidentRepo } from './db.js';
import { notifyChange } from './notifiers/telegram.js';

const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function broadcast(event) {
  for (const fn of listeners) {
    try { fn(event); } catch (e) { console.error('[ws] listener error:', e.message); }
  }
}

export function getCurrentStatuses() {
  // Build a snapshot for new WS clients.
  const sites = SiteRepo.list();
  const latest = CheckRepo.latestPerSite();
  const latestBySite = new Map(latest.map((c) => [c.site_id, c]));
  const ongoing = IncidentRepo.recent(null, 1000)
    .filter((i) => i.ended_at == null)
    .reduce((acc, i) => acc.set(i.site_id, i), new Map());

  return sites.map((s) => {
    const last = latestBySite.get(s.id);
    const incident = ongoing.get(s.id);
    return {
      site: s,
      last_check: last || null,
      ongoing_incident: incident || null,
    };
  });
}

export async function runCheckForSite(site) {
  let url;
  try {
    url = new URL(site.url);
  } catch {
    const check = {
      site_id: site.id, status: 'down', reason: 'Invalid URL', http_code: null, response_time: null,
      content_length: null, ssl_days_remaining: null, raw_error: site.url,
    };
    CheckRepo.insert(check);
    return handleResult(site, null, check);
  }

  const http = await checkHttp(site.url);
  const ssl = url.protocol === 'https:' ? await checkSsl(url.hostname) : null;

  const check = {
    site_id: site.id,
    checked_at: Date.now(),
    status: http.status,
    http_code: http.http_code,
    response_time: http.response_time,
    content_length: http.content_length,
    ssl_days_remaining: ssl,
    reason: http.reason,
    raw_error: http.raw_error,
  };
  CheckRepo.insert(check);
  return handleResult(site, null, check, http);
}

async function handleResult(site, _ignored, check, http) {
  const prev = CheckRepo.latestForSite(site.id, 2);
  // prev[0] is the one we just inserted, prev[1] is the previous one.
  const prevStatus = prev[1]?.status ?? null;
  const newStatus = check.status;
  const ongoing = IncidentRepo.openOngoing(site.id);

  let incidentForBroadcast = null;

  if (newStatus === 'down' || newStatus === 'degraded') {
    if (ongoing) {
      IncidentRepo.incrementSample(ongoing.id);
      IncidentRepo.updatePeak(ongoing.id, check.response_time);
      incidentForBroadcast = IncidentRepo.recent(site.id, 1)[0];
    } else {
      IncidentRepo.open(site.id, check.reason);
      incidentForBroadcast = IncidentRepo.recent(site.id, 1)[0];
      // First time we see this state -> notify.
      await notifyChange({
        site,
        prevStatus,
        newStatus,
        reason: check.reason,
        responseTime: check.response_time,
        httpCode: check.http_code,
        incidentStartedAt: incidentForBroadcast?.started_at,
      });
      if (incidentForBroadcast) IncidentRepo.markNotified(incidentForBroadcast.id);
    }
  } else if (newStatus === 'up') {
    if (ongoing) {
      IncidentRepo.close(ongoing.id);
      // Recovery notification.
      await notifyChange({
        site,
        prevStatus: 'down',
        newStatus: 'up',
        reason: null,
        responseTime: check.response_time,
        httpCode: check.http_code,
        incidentStartedAt: null,
      });
    }
  }

  broadcast({
    type: 'check',
    site_id: site.id,
    check,
    incident: incidentForBroadcast,
    previous_status: prevStatus,
  });
}

let started = false;
let cronHandle = null;

export function startMonitor() {
  if (started) return;
  started = true;

  const expr = process.env.CHECK_CRON || '*/5 * * * *';
  if (!cron.validate(expr)) {
    console.error(`[monitor] invalid CHECK_CRON expression: ${expr}, falling back to */5 * * * *`);
    return startWith('*/5 * * * *');
  }
  startWith(expr);
}

function startWith(expr) {
  // Stagger first run so all sites don't hit the network at once.
  const sites = SiteRepo.enabled();
  sites.forEach((s, idx) => {
    setTimeout(() => runCheckForSite(s).catch((e) => console.error('[monitor] check error:', e.message)), idx * 400);
  });

  cronHandle = cron.schedule(expr, async () => {
    const enabled = SiteRepo.enabled();
    console.log(`[monitor] running scheduled check for ${enabled.length} site(s)`);
    for (const s of enabled) {
      try { await runCheckForSite(s); } catch (e) { console.error(`[monitor] check failed for ${s.name}:`, e.message); }
    }
  });

  // Housekeeping: prune check history older than 30 days, once per day.
  cron.schedule('0 3 * * *', () => {
    const cutoff = Date.now() - 30 * 86_400_000;
    const res = CheckRepo.pruneOlderThan(cutoff);
    console.log(`[monitor] pruned ${res.changes} old check rows`);
  });

  console.log(`[monitor] scheduled with cron "${expr}"`);
}

export function stopMonitor() {
  if (cronHandle) { cronHandle.stop(); cronHandle = null; }
  started = false;
}
