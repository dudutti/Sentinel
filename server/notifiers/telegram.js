// Telegram notifier. Uses raw fetch (no extra dependency) to call sendMessage.
// Supports anti-flap cooldown so we don't spam when a site flaps.
const getToken = () => process.env.TELEGRAM_BOT_TOKEN;
const getChat = () => process.env.TELEGRAM_CHAT_ID;
const cooldownMs = () => parseInt(process.env.TELEGRAM_COOLDOWN_MIN || '30', 10) * 60 * 1000;

// lastNotifiedAt[siteId] = timestamp
const lastNotifiedAt = new Map();

function canNotify(siteId) {
  const last = lastNotifiedAt.get(siteId) || 0;
  return Date.now() - last >= cooldownMs();
}

function markNotified(siteId) {
  lastNotifiedAt.set(siteId, Date.now());
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildMessage({ site, prevStatus, newStatus, reason, responseTime, httpCode, incidentStartedAt }) {
  const isDown = newStatus === 'down';
  const isRecovered = prevStatus === 'down' && newStatus === 'up';
  const isDegraded = newStatus === 'degraded';

  let emoji = '🟢';
  let headline = `${escapeHtml(site.name)} is back UP`;
  if (isDown) { emoji = '🔴'; headline = `${escapeHtml(site.name)} is DOWN`; }
  else if (isDegraded) { emoji = '🟠'; headline = `${escapeHtml(site.name)} is DEGRADED`; }

  const lines = [
    `${emoji} <b>${headline}</b>`,
    `<b>URL:</b> ${escapeHtml(site.url)}`,
    `<b>Status:</b> ${escapeHtml(newStatus.toUpperCase())}`,
  ];
  if (reason) lines.push(`<b>Reason:</b> ${escapeHtml(reason)}`);
  if (httpCode != null) lines.push(`<b>HTTP:</b> ${httpCode}`);
  if (responseTime != null) lines.push(`<b>Response:</b> ${responseTime} ms`);

  if (isDown && incidentStartedAt) {
    const dur = Math.round((Date.now() - incidentStartedAt) / 60_000);
    lines.push(`<b>Outage duration so far:</b> ~${dur} min`);
  }
  if (isRecovered) {
    lines.push(`<i>Auto-recovery detected. Site is responding normally.</i>`);
  }
  lines.push(`<i>Sentinel - ${new Date().toISOString()}</i>`);
  return lines.join('\n');
}

export async function notifyChange({ site, prevStatus, newStatus, reason, responseTime, httpCode, incidentStartedAt }) {
  if (!getToken() || !getChat()) {
    console.warn('[telegram] token/chat not configured, skipping notification');
    return false;
  }
  if (!site.notify) return false;

  // Anti-flap: only re-notify after cooldown for the same DOWN state.
  if ((newStatus === 'down' || newStatus === 'degraded') && !canNotify(site.id)) {
    console.log(`[telegram] cooldown active for site ${site.id}, skipping`);
    return false;
  }

  const text = buildMessage({ site, prevStatus, newStatus, reason, responseTime, httpCode, incidentStartedAt });

  try {
    const url = `https://api.telegram.org/bot${getToken()}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: getChat(),
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error('[telegram] non-OK response:', res.status, body.slice(0, 300));
      return false;
    }
    markNotified(site.id);
    return true;
  } catch (err) {
    console.error('[telegram] error:', err.message);
    return false;
  }
}

// Test helper: send a synthetic message.
export async function notifyTest() {
  if (!getToken() || !getChat()) {
    return { ok: false, reason: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID missing' };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${getToken()}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: getChat(),
        text: 'Sentinel test notification - webhook OK.',
        parse_mode: 'HTML',
      }),
    });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}
