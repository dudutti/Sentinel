import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, AlertTriangle, Clock, CheckCircle2, RefreshCw } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatRelative, formatDuration, durationMs } from '../lib/format.js';

export function IncidentLog({ onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setLoading(true);
    api.recentIncidents(100).then(setItems).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }}
        className="panel relative flex h-[80vh] w-full max-w-3xl flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-accent-amber" />
            <h2 className="font-mono text-sm uppercase tracking-widest">Incident log</h2>
            <span className="text-xs text-ink-300">{items.length} entries</span>
          </div>
          <button onClick={onClose} className="text-ink-300 hover:text-ink-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex h-full items-center justify-center text-ink-300">
              <RefreshCw className="h-4 w-4 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-ink-300">
              <CheckCircle2 className="mb-2 h-8 w-8 text-accent-green" />
              <p className="font-mono text-sm">No incidents recorded yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((inc) => {
                const ongoing = inc.ended_at == null;
                const dur = formatDuration(durationMs(inc.started_at, inc.ended_at));
                return (
                  <li key={inc.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={'h-1.5 w-1.5 rounded-full ' + (ongoing ? 'bg-accent-red animate-pulseDot' : 'bg-ink-400')} />
                          <span className="truncate font-mono text-sm text-ink-100">{inc.site_name}</span>
                          <span className="truncate text-xs text-ink-300">{inc.site_url}</span>
                        </div>
                        <div className="mt-1 text-xs text-ink-300">
                          {inc.reason || 'No reason given'} · peak {inc.peak_response_time ?? '—'} ms · {inc.sample_count} samples
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-xs text-ink-200">
                          {ongoing ? 'ONGOING' : 'closed'}
                        </div>
                        <div className="text-[10px] font-mono text-ink-400">
                          {ongoing ? dur + ' so far' : dur + ' · ' + formatRelative(inc.ended_at)}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
