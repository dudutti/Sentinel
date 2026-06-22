import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity, Bell, Plus, RefreshCw, Search, Settings, X, Trash2, Power,
  ExternalLink, AlertTriangle, CheckCircle2, Clock, Globe, ShieldCheck,
} from 'lucide-react';
import { api } from './lib/api.js';
import { useWebSocket } from './hooks/useWebSocket.js';
import { StatusGrid } from './components/StatusGrid.jsx';
import { GlobalStats } from './components/GlobalStats.jsx';
import { IncidentLog } from './components/IncidentLog.jsx';
import { AddSiteModal } from './components/AddSiteModal.jsx';
import { SiteDetailPanel } from './components/SiteDetailPanel.jsx';
import { Toast, ToastProvider } from './components/Toast.jsx';
import { LabMode } from './components/LabMode.jsx';
import { formatRelative, statusHex } from './lib/format.js';

export default function App() {
  const { snapshot, connected, lastEvent, liveUpdates } = useWebSocket();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | up | down | degraded
  const [showAdd, setShowAdd] = useState(false);
  const [showIncidents, setShowIncidents] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [labMode, setLabMode] = useState(false);
  const [selectedSiteId, setSelectedSiteId] = useState(null);
  const [toast, setToast] = useState(null);
  const [globalStats, setGlobalStats] = useState({ total_sites: 0, enabled_sites: 0, ongoing_incidents: 0, avg_response_time: 0 });
  const [refreshing, setRefreshing] = useState(false);

  // Bootstrap: load global stats once + after each live update.
  useEffect(() => {
    api.globalStats().then(setGlobalStats).catch(() => {});
  }, [liveUpdates]);

  // When a check event arrives, surface a subtle toast.
  useEffect(() => {
    if (!lastEvent || lastEvent.type !== 'check') return;
    const c = lastEvent.check;
    if (c.status === 'down') {
      setToast({ kind: 'error', text: `${c.reason || 'Site is down'} (${lastEvent.site_id})` });
      setTimeout(() => setToast(null), 5000);
    } else if (c.status === 'degraded') {
      setToast({ kind: 'warn', text: `Degraded response (${lastEvent.site_id})` });
      setTimeout(() => setToast(null), 4000);
    }
  }, [lastEvent]);

  const filtered = useMemo(() => {
    let rows = snapshot;
    if (filter !== 'all') rows = rows.filter((r) => r.last_check?.status === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((r) =>
        r.site.name.toLowerCase().includes(q) ||
        r.site.url.toLowerCase().includes(q) ||
        r.site.category.toLowerCase().includes(q)
      );
    }
    return rows;
  }, [snapshot, search, filter]);

  const refreshAll = async () => {
    setRefreshing(true);
    try {
      for (const r of snapshot.filter((r) => r.site.enabled)) {
        await api.checkNow(r.site.id);
      }
    } catch {}
    setRefreshing(false);
  };

  const counts = useMemo(() => {
    const c = { all: snapshot.length, up: 0, down: 0, degraded: 0, unknown: 0 };
    for (const r of snapshot) {
      const s = r.last_check?.status || 'unknown';
      c[s] = (c[s] || 0) + 1;
    }
    return c;
  }, [snapshot]);

  const selected = snapshot.find((r) => r.site.id === selectedSiteId) || null;

  return (
    <ToastProvider value={toast}>
      <div className="min-h-full flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-bg-900/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3">
            <div className="flex items-center gap-2">
              <div className="relative h-8 w-8">
                <div className="absolute inset-0 rounded-full border border-accent-cyan/40" />
                <div className="absolute inset-1 rounded-full border border-accent-cyan/30 animate-pulseDot" />
                <div className="absolute inset-3 rounded-full bg-accent-cyan" />
              </div>
              <div>
                <div className="font-mono text-sm tracking-widest text-ink-100">SENTINEL</div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-ink-400">site health monitor</div>
              </div>
            </div>

            <div className="ml-2 flex items-center gap-2">
              <span className="pill border-accent-green/30 text-accent-green">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-green" /> {counts.up} up
              </span>
              <span className={`pill ${counts.down > 0 ? 'border-accent-red/40 text-accent-red' : 'border-line text-ink-300'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${counts.down > 0 ? 'bg-accent-red animate-pulseDot' : 'bg-ink-400'}`} />
                {counts.down} down
              </span>
              {counts.degraded > 0 && (
                <span className="pill border-accent-amber/40 text-accent-amber">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent-amber" /> {counts.degraded} degraded
                </span>
              )}
            </div>

            <div className="flex-1" />

            <div className="hidden md:flex items-center gap-1 rounded-md border border-line bg-bg-800/80 p-0.5">
              {['all','up','down','degraded'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`rounded px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition ${
                    filter === f ? 'bg-bg-600 text-ink-100' : 'text-ink-300 hover:text-ink-100'
                  }`}
                >{f}</button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sites…"
                className="input pl-8 w-56"
              />
            </div>

            <button onClick={refreshAll} disabled={refreshing} className="btn">
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Check all
            </button>

            <button onClick={() => setShowIncidents(true)} className="btn">
              <AlertTriangle className="h-3.5 w-3.5" />
              Incidents
            </button>

            <button
              onClick={() => setLabMode((v) => !v)}
              className={`btn ${labMode ? 'border-accent-violet/40 text-accent-violet' : ''}`}
              title="Lab Mode"
            >
              <Activity className="h-3.5 w-3.5" />
              Lab
            </button>

            <button onClick={() => setShowSettings(true)} className="btn" title="Settings">
              <Settings className="h-3.5 w-3.5" />
            </button>

            <button onClick={() => setShowAdd(true)} className="btn-primary">
              <Plus className="h-3.5 w-3.5" />
              Add site
            </button>
          </div>

          <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 pb-2 text-xs text-ink-300">
            <span className="flex items-center gap-1.5 font-mono">
              <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-accent-green animate-pulseDot' : 'bg-ink-400'}`} />
              {connected ? 'ws connected' : 'ws offline'}
            </span>
            <span className="text-ink-500">·</span>
            <span className="font-mono">{globalStats.enabled_sites}/{globalStats.total_sites} enabled</span>
            <span className="text-ink-500">·</span>
            <span className="font-mono">avg {globalStats.avg_response_time}ms</span>
            <span className="text-ink-500">·</span>
            <span className="font-mono">live events: {liveUpdates}</span>
          </div>
        </header>

        {/* Main content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-6">
          <GlobalStats snapshot={snapshot} stats={globalStats} />

          <div className="mt-6">
            <StatusGrid
              rows={filtered}
              onSelect={(id) => setSelectedSiteId(id)}
              onCheckNow={async (id) => { try { await api.checkNow(id); } catch {} }}
              onDelete={async (id) => {
                if (!confirm('Delete this site?')) return;
                await api.deleteSite(id);
              }}
              onToggle={async (row) => {
                await api.updateSite(row.site.id, { enabled: row.site.enabled ? 0 : 1 });
              }}
            />
          </div>

          {labMode && <LabMode snapshot={snapshot} />}
        </main>

        {/* Modals & panels */}
        <AnimatePresence>
          {showAdd && (
            <AddSiteModal
              onClose={() => setShowAdd(false)}
              onCreated={() => { setShowAdd(false); }}
            />
          )}
          {showIncidents && (
            <IncidentLog onClose={() => setShowIncidents(false)} />
          )}
          {showSettings && (
            <SettingsPanel
              onClose={() => setShowSettings(false)}
              setToast={setToast}
            />
          )}
          {selected && (
            <SiteDetailPanel
              row={selected}
              onClose={() => setSelectedSiteId(null)}
            />
          )}
        </AnimatePresence>

        <Toast toast={toast} onClose={() => setToast(null)} />

        <footer className="border-t border-line bg-bg-900/60 py-3 text-center font-mono text-[10px] uppercase tracking-widest text-ink-400">
          sentinel · built with the fungia stack
        </footer>
      </div>
    </ToastProvider>
  );
}


function SettingsPanel({ onClose, setToast }) {
  const [testing, setTesting] = useState(false);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.96, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 8 }}
        className="panel relative w-full max-w-md p-5 corner-bracket" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-3 top-3 text-ink-300 hover:text-ink-100">
          <X className="h-4 w-4" />
        </button>
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-accent-violet/30 bg-accent-violet/10">
            <Settings className="h-4 w-4 text-accent-violet" />
          </div>
          <div>
            <h2 className="font-mono text-sm uppercase tracking-widest text-ink-100">Settings</h2>
            <p className="text-xs text-ink-300">Notification channel & diagnostics</p>
          </div>
        </div>
        <div className="space-y-3 text-sm">
          <div className="rounded-md border border-line bg-bg-800/60 p-3">
            <div className="text-xs text-ink-300">Telegram webhook</div>
            <div className="mt-1 text-ink-100">Configured via <code className="rounded bg-bg-700 px-1 py-0.5 font-mono text-xs">.env</code> file on the server.</div>
          </div>
          <button disabled={testing} onClick={async () => {
            setTesting(true);
            try {
              const r = await api.testTelegram();
              setToast({ kind: r.ok ? "success" : "error", text: r.ok ? "Telegram test sent" : "Test failed: " + (r.reason || "unknown") });
            } catch (e) { setToast({ kind: "error", text: e.message }); }
            finally { setTesting(false); setTimeout(() => setToast(null), 4000); }
          }} className="btn-primary w-full justify-center">
            {testing ? "Sending…" : "Send test notification"}
          </button>
          <div className="rounded-md border border-line bg-bg-800/60 p-3 text-xs text-ink-300">
            <p className="font-mono text-ink-200">POST /api/notify/test</p>
            <p>Triggers a synthetic Telegram message so you can verify the webhook.</p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
