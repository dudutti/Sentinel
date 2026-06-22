import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Activity, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { formatMs } from '../lib/format.js';

function Bar({ value, max, color }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-800">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: pct + '%' }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="h-full rounded-full"
        style={{ background: color, boxShadow: '0 0 12px ' + color }}
      />
    </div>
  );
}

export function GlobalStats({ snapshot, stats }) {
  const counts = useMemo(() => {
    const c = { up: 0, down: 0, degraded: 0, unknown: 0 };
    for (const r of snapshot) {
      const s = (r.last_check && r.last_check.status) || 'unknown';
      c[s] = (c[s] || 0) + 1;
    }
    return c;
  }, [snapshot]);

  const total = snapshot.length || 1;
  const max = Math.max(counts.up, counts.down, counts.degraded, 1);

  const tiles = [
    { label: 'Sites online', value: counts.up, total, color: '#34d399', icon: CheckCircle2 },
    { label: 'Down', value: counts.down, total, color: '#f87171', icon: AlertTriangle },
    { label: 'Degraded', value: counts.degraded, total, color: '#fbbf24', icon: Activity },
    { label: 'Avg latency', value: formatMs(stats.avg_response_time), total: null, color: '#22d3ee', icon: Clock },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {tiles.map((t) => {
        const Icon = t.icon;
        return (
          <div key={t.label} className="panel relative overflow-hidden p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-widest text-ink-300">{t.label}</span>
              <Icon className="h-3.5 w-3.5" style={{ color: t.color }} />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-ink-100">
              {t.value}
              {t.total != null && (<span className="ml-1 text-sm text-ink-400">/ {t.total}</span>)}
            </div>
            {t.total != null && t.value !== t.total && (
              <div className="mt-2"><Bar value={t.value} max={max} color={t.color} /></div>
            )}
            {stats.ongoing_incidents > 0 && t.label === 'Down' && (
              <div className="absolute right-2 top-2">
                <span className="h-2 w-2 rounded-full bg-accent-red animate-pulseDot" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
