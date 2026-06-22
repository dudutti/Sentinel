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
