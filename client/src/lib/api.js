// Tiny REST client. All paths are relative so Vite's dev proxy handles them.
const BASE = '';

async function request(path, opts = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  listSites: () => request('/api/sites'),
  createSite: (body) => request('/api/sites', { method: 'POST', body }),
  updateSite: (id, patch) => request(`/api/sites/${id}`, { method: 'PATCH', body: patch }),
  deleteSite: (id) => request(`/api/sites/${id}`, { method: 'DELETE' }),
  checkNow: (id) => request(`/api/sites/${id}/check`, { method: 'POST' }),
  history: (id, range = '24h') => request(`/api/sites/${id}/history?range=${range}`),
  incidents: (id) => request(`/api/sites/${id}/incidents`),
  globalStats: () => request('/api/stats/global'),
  recentIncidents: (limit = 30) => request(`/api/stats/incidents?limit=${limit}`),
  testTelegram: () => request('/api/notify/test', { method: 'POST' }),
};
