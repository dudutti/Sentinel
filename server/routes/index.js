// REST routes for site CRUD and stats/history/incidents queries.
import { Router } from 'express';
import { SiteRepo, CheckRepo, IncidentRepo, globalStats } from '../db.js';
import { runCheckForSite } from '../monitor.js';

export const sitesRouter = Router();

function validUrl(u) {
  try { new URL(u); return true; } catch { return false; }
}

sitesRouter.get('/', (req, res) => {
  const sites = SiteRepo.list();
  const latest = CheckRepo.latestPerSite();
  const latestBy = new Map(latest.map((c) => [c.site_id, c]));
  const ongoing = IncidentRepo.recent(null, 1000)
    .filter((i) => i.ended_at == null)
    .reduce((m, i) => m.set(i.site_id, i), new Map());

  res.json(sites.map((s) => ({
    ...s,
    last_check: latestBy.get(s.id) || null,
    ongoing_incident: ongoing.get(s.id) || null,
  })));
});

sitesRouter.post('/', (req, res) => {
  const { name, url, category, notify } = req.body || {};
  if (!name || !url) return res.status(400).json({ error: 'name and url are required' });
  if (!validUrl(url)) return res.status(400).json({ error: 'url is not a valid URL' });

  try {
    const site = SiteRepo.create({
      name: String(name).slice(0, 200),
      url: String(url).slice(0, 500),
      category: String(category || 'general').slice(0, 50),
      notify: notify !== false,
    });
    res.status(201).json(site);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'URL already exists' });
    }
    throw err;
  }
});

sitesRouter.patch('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const site = SiteRepo.get(id);
  if (!site) return res.status(404).json({ error: 'site not found' });

  const patch = {};
  for (const k of ['name', 'url', 'category', 'enabled', 'notify']) {
    if (k in (req.body || {})) patch[k] = req.body[k];
  }
  if (patch.url && !validUrl(patch.url)) return res.status(400).json({ error: 'url is not a valid URL' });
  res.json(SiteRepo.update(id, patch));
});

sitesRouter.delete('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const site = SiteRepo.get(id);
  if (!site) return res.status(404).json({ error: 'site not found' });
  SiteRepo.remove(id);
  res.status(204).end();
});

// Manual check trigger.
sitesRouter.post('/:id/check', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const site = SiteRepo.get(id);
  if (!site) return res.status(404).json({ error: 'site not found' });
  try {
    await runCheckForSite(site);
    const last = CheckRepo.latestForSite(id, 1)[0];
    res.json({ ok: true, check: last });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// History series.
sitesRouter.get('/:id/history', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!SiteRepo.get(id)) return res.status(404).json({ error: 'site not found' });
  const range = String(req.query.range || '24h');
  const now = Date.now();
  const ranges = { '1h': 3600_000, '24h': 86_400_000, '7d': 7 * 86_400_000, '30d': 30 * 86_400_000 };
  const since = now - (ranges[range] || ranges['24h']);
  res.json(CheckRepo.history(id, since));
});

sitesRouter.get('/:id/incidents', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!SiteRepo.get(id)) return res.status(404).json({ error: 'site not found' });
  res.json(IncidentRepo.recent(id, 100));
});

// --- Global stats & incidents ---

export const statsRouter = Router();
statsRouter.get('/global', (_req, res) => res.json(globalStats()));
statsRouter.get('/incidents', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '50', 10), 200);
  res.json(IncidentRepo.recent(null, limit));
});
