// SQLite layer for Sentinel. Single-file DB, sync API (better-sqlite3).
// Schema is created on first boot. All queries are prepared.
import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'sentinel.db');

// Ensure parent dir exists (only when DB_PATH is custom).
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// --- Schema ---
db.exec(`
  CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL UNIQUE,
    category TEXT DEFAULT 'general',
    enabled INTEGER NOT NULL DEFAULT 1,
    notify INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id INTEGER NOT NULL,
    checked_at INTEGER NOT NULL,
    status TEXT NOT NULL,            -- up | down | degraded
    http_code INTEGER,
    response_time INTEGER,            -- ms
    content_length INTEGER,
    ssl_days_remaining INTEGER,
    reason TEXT,                      -- short label, e.g. "WordPress critical error"
    raw_error TEXT,                   -- optional detailed error
    FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_checks_site_time ON checks(site_id, checked_at DESC);

  CREATE TABLE IF NOT EXISTS incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,                 -- NULL while ongoing
    reason TEXT,
    peak_response_time INTEGER,
    sample_count INTEGER DEFAULT 0,
    notified_at INTEGER,
    FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_incidents_site_time ON incidents(site_id, started_at DESC);
  CREATE INDEX IF NOT EXISTS idx_incidents_ongoing ON incidents(site_id) WHERE ended_at IS NULL;
`);

// --- Helpers ---
const now = () => Date.now();

export const SiteRepo = {
  list() {
    return db.prepare('SELECT * FROM sites ORDER BY name ASC').all();
  },
  get(id) {
    return db.prepare('SELECT * FROM sites WHERE id = ?').get(id);
  },
  create({ name, url, category = 'general', notify = 1 }) {
    const stmt = db.prepare(`
      INSERT INTO sites (name, url, category, notify, enabled, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `);
    const info = stmt.run(name, url, category, notify ? 1 : 0, now(), now());
    return this.get(info.lastInsertRowid);
  },
  update(id, patch) {
    const current = this.get(id);
    if (!current) return null;
    const merged = { ...current, ...patch, updated_at: now() };
    db.prepare(`
      UPDATE sites SET name=?, url=?, category=?, enabled=?, notify=?, updated_at=?
      WHERE id=?
    `).run(merged.name, merged.url, merged.category, merged.enabled ? 1 : 0, merged.notify ? 1 : 0, merged.updated_at, id);
    return this.get(id);
  },
  remove(id) {
    db.prepare('DELETE FROM sites WHERE id = ?').run(id);
  },
  enabled() {
    return db.prepare('SELECT * FROM sites WHERE enabled = 1 ORDER BY name ASC').all();
  },
};

export const CheckRepo = {
  insert(check) {
    const stmt = db.prepare(`
      INSERT INTO checks (site_id, checked_at, status, http_code, response_time, content_length, ssl_days_remaining, reason, raw_error)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      check.site_id,
      check.checked_at ?? now(),
      check.status,
      check.http_code ?? null,
      check.response_time ?? null,
      check.content_length ?? null,
      check.ssl_days_remaining ?? null,
      check.reason ?? null,
      check.raw_error ?? null,
    );
  },
  latestForSite(siteId, limit = 1) {
    return db.prepare(`
      SELECT * FROM checks WHERE site_id = ? ORDER BY checked_at DESC LIMIT ?
    `).all(siteId, limit);
  },
  latestPerSite() {
    // For dashboard: most recent check per site.
    return db.prepare(`
      SELECT c.* FROM checks c
      INNER JOIN (
        SELECT site_id, MAX(checked_at) AS max_at FROM checks GROUP BY site_id
      ) latest ON c.site_id = latest.site_id AND c.checked_at = latest.max_at
    `).all();
  },
  history(siteId, sinceMs) {
    return db.prepare(`
      SELECT checked_at, status, response_time, http_code
      FROM checks WHERE site_id = ? AND checked_at >= ?
      ORDER BY checked_at ASC
    `).all(siteId, sinceMs);
  },
  pruneOlderThan(ms) {
    // Keep DB lean. Default: drop raw check rows older than 30 days.
    return db.prepare('DELETE FROM checks WHERE checked_at < ?').run(ms);
  },
};

export const IncidentRepo = {
  openOngoing(siteId) {
    return db.prepare('SELECT * FROM incidents WHERE site_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1').get(siteId);
  },
  open(siteId, reason) {
    const stmt = db.prepare('INSERT INTO incidents (site_id, started_at, reason, sample_count) VALUES (?, ?, ?, 1)');
    return stmt.run(siteId, now(), reason ?? null);
  },
  incrementSample(id) {
    db.prepare('UPDATE incidents SET sample_count = sample_count + 1 WHERE id = ?').run(id);
  },
  updatePeak(id, responseTime) {
    if (responseTime == null) return;
    db.prepare('UPDATE incidents SET peak_response_time = MAX(IFNULL(peak_response_time, 0), ?) WHERE id = ?').run(responseTime, id);
  },
  close(id) {
    db.prepare('UPDATE incidents SET ended_at = ? WHERE id = ?').run(now(), id);
  },
  markNotified(id) {
    db.prepare('UPDATE incidents SET notified_at = ? WHERE id = ?').run(now(), id);
  },
  recent(siteId = null, limit = 50) {
    if (siteId) {
      return db.prepare(`
        SELECT i.*, s.name AS site_name, s.url AS site_url
        FROM incidents i JOIN sites s ON s.id = i.site_id
        WHERE i.site_id = ? ORDER BY i.started_at DESC LIMIT ?
      `).all(siteId, limit);
    }
    return db.prepare(`
      SELECT i.*, s.name AS site_name, s.url AS site_url
      FROM incidents i JOIN sites s ON s.id = i.site_id
      ORDER BY i.started_at DESC LIMIT ?
    `).all(limit);
  },
};

export function globalStats() {
  const totals = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM sites) AS total_sites,
      (SELECT COUNT(*) FROM sites WHERE enabled = 1) AS enabled_sites,
      (SELECT COUNT(DISTINCT site_id) FROM incidents WHERE ended_at IS NULL) AS ongoing_incidents
  `).get();

  // Average response time of last check per site, only for "up" sites.
  const avg = db.prepare(`
    SELECT AVG(c.response_time) AS avg_ms
    FROM checks c
    INNER JOIN (
      SELECT site_id, MAX(checked_at) AS max_at FROM checks GROUP BY site_id
    ) latest ON c.site_id = latest.site_id AND c.checked_at = latest.max_at
    WHERE c.status = 'up'
  `).get();

  return {
    ...totals,
    avg_response_time: Math.round(avg.avg_ms ?? 0),
  };
}
