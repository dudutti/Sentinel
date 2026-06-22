#!/usr/bin/env bash
# One-shot creator for all remaining Sentinel React components.
# Run from anywhere; uses absolute paths.
set -euo pipefail

ROOT="/c/Users/dudut/sentinel"
COMP="$ROOT/client/src/components"
mkdir -p "$COMP"

# ------------------------------------------------------------------ StatusGrid
cat > "$COMP/StatusGrid.jsx" <<'JSX'
import React from 'react';
import { SiteCard } from './SiteCard.jsx';
import { PowerOff } from 'lucide-react';

export function StatusGrid({ rows, onSelect, onCheckNow, onDelete, onToggle }) {
  if (rows.length === 0) {
    return (
      <div className="panel relative overflow-hidden p-10 text-center">
        <div className="pointer-events-none absolute inset-0 opacity-30 [background:radial-gradient(60%_60%_at_50%_30%,rgba(34,211,238,0.18),transparent_60%)]" />
        <div className="relative">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full border border-line-strong">
            <PowerOff className="h-5 w-5 text-ink-300" />
          </div>
          <h3 className="font-mono text-sm uppercase tracking-widest text-ink-200">No sites to display</h3>
          <p className="mt-1 text-sm text-ink-300">
            Add your first site to start monitoring. Sentinel will run its first check immediately.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((row) => (
        <SiteCard
          key={row.site.id}
          row={row}
          onSelect={onSelect}
          onCheckNow={onCheckNow}
          onDelete={onDelete}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
}
JSX

# ------------------------------------------------------------------ SiteCard
cat > "$COMP/SiteCard.jsx" <<'JSX'
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ExternalLink, RefreshCw, Trash2, Power, Bell, BellOff,
  Globe, ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle2, Clock,
} from 'lucide-react';
import { formatRelative, formatMs, statusHex } from '../lib/format.js';

function StatusRing({ status, children }) {
  const color = statusHex(status);
  const glow = status === 'down' ? 'shadow-glowRed'
    : status === 'degraded' ? 'shadow-[0_0_0_1px_rgba(251,191,36,0.3),0_0_24px_-4px_rgba(251,191,36,0.35)]'
    : status === 'up' ? 'shadow-glowGreen' : '';
  return (
    <div className={`relative rounded-xl ${glow}`}>
      {children}
    </div>
  );
}

function StatusPill({ status }) {
  if (status === 'up') return <span className="pill border-accent-green/30 text-accent-green"><CheckCircle2 className="h-3 w-3" />UP</span>;
  if (status === 'down') return <span className="pill border-accent-red/40 text-accent-red"><AlertTriangle className="h-3 w-3" />DOWN</span>;
  if (status === 'degraded') return <span className="pill border-accent-amber/40 text-accent-amber"><AlertTriangle className="h-3 w-3" />DEGRADED</span>;
  return <span className="pill border-line text-ink-300"><Clock className="h-3 w-3" />PENDING</span>;
}

export function SiteCard({ row, onSelect, onCheckNow, onDelete, onToggle }) {
  const { site, last_check, ongoing_incident } = row;
  const status = last_check?.status;
  const ssl = last_check?.ssl_days_remaining;
  const sslWarn = ssl != null && ssl <= 7;
  const [confirming, setConfirming] = useState(false);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="panel relative overflow-hidden p-4 transition hover:border-line-strong"
    >
      {/* scanline decoration */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-cyan/40 to-transparent" />
      {status === 'down' && (
        <div className="pointer-events-none absolute inset-0 [background:linear-gradient(180deg,rgba(248,113,113,0.06),transparent_40%)]" />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div
              className="h-2 w-2 rounded-full"
              style={{ background: statusHex(status), boxShadow: `0 0 12px ${statusHex(status)}` }}
            />
            <h3 className="truncate font-mono text-sm font-semibold text-ink-100" title={site.name}>
              {site.name}
            </h3>
            <span className="rounded border border-line px-1.5 py-px text-[10px] font-mono uppercase text-ink-300">
              {site.category}
            </span>
          </div>
          <a
            href={site.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs text-ink-300 hover:text-accent-cyan"
            onClick={(e) => e.stopPropagation()}
          >
            <Globe className="h-3 w-3 shrink-0" />
            <span className="truncate">{site.url}</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-50" />
          </a>
        </div>
        <StatusPill status={status} />
      </div>

      {/* metrics grid */}
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Metric label="Response" value={formatMs(last_check?.response_time)} />
        <Metric label="HTTP" value={last_check?.http_code ?? '—'} />
        <Metric label="Checked" value={formatRelative(last_check?.checked_at)} subtle />
      </div>

      {/* SSL / incident row */}
      <div className="mt-3 flex items-center gap-2 text-xs">
        {ssl != null && (
          <span className={`pill ${sslWarn ? 'border-accent-red/40 text-accent-red' : 'border-line text-ink-300'}`}>
            {sslWarn ? <ShieldAlert className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
            SSL {ssl}d
          </span>
        )}
        {ongoing_incident && (
          <span className="pill border-accent-red/40 text-accent-red">
            <AlertTriangle className="h-3 w-3" />
            incident #{ongoing_incident.id}
          </span>
        )}
        {!site.enabled && (
          <span className="pill border-line text-ink-400">paused</span>
        )}
        {last_check?.reason && status !== 'up' && (
          <span className="truncate font-mono text-[11px] text-ink-300" title={last_check.reason}>
            · {last_check.reason}
          </span>
        )}
      </div>

      {/* actions */}
      <div className="mt-4 flex items-center gap-1.5">
        <button onClick={() => onSelect(site.id)} className="btn flex-1 justify-center">
          Inspect
        </button>
        <button onClick={() => onCheckNow(site.id)} className="btn" title="Check now">
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => onToggle(row)}
          className="btn"
          title={site.enabled ? 'Pause monitoring' : 'Resume monitoring'}
        >
          <Power className="h-3.5 w-3.5" />
        </button>
        {confirming ? (
          <button
            onClick={() => { setConfirming(false); onDelete(site.id); }}
            className="btn-danger"
            title="Confirm delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button onClick={() => setConfirming(true)} className="btn" title="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </motion.div>
  );
}

function Metric({ label, value, subtle }) {
  return (
    <div className="rounded-md border border-line bg-bg-800/50 px-2 py-1.5">
      <div className="text-[9px] font-mono uppercase tracking-widest text-ink-400">{label}</div>
      <div className={`mt-0.5 font-mono text-sm ${subtle ? 'text-ink-200' : 'text-ink-100'}`}>{value}</div>
    </div>
  );
}
JSX

echo "Created: $(ls "$COMP" | wc -l) files so far"
ls "$COMP"
