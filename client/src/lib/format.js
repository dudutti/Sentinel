// Lightweight formatting helpers. Keep them dependency-free.
export function formatRelative(ts) {
  if (!ts) return '—';
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function formatExact(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString();
}

export function statusColor(status) {
  if (status === 'up') return 'green';
  if (status === 'down') return 'red';
  if (status === 'degraded') return 'amber';
  return 'gray';
}

export function statusHex(status) {
  return {
    up: '#34d399',
    down: '#f87171',
    degraded: '#fbbf24',
    gray: '#525d6b',
  }[status] || '#525d6b';
}

export function formatMs(ms) {
  if (ms == null) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function durationMs(start, end) {
  if (!start) return null;
  const e = end || Date.now();
  return e - start;
}

export function formatDuration(ms) {
  if (ms == null) return '—';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
