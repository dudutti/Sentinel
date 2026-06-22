# Sentinel

> Multi-site health monitor with a Fungia-style HUD dashboard. Built for webmasters who need to spot a crashed site, a busted WordPress update, or an expiring SSL certificate before their visitors do.

## Stack

- **Backend**: Node.js (Express + WebSocket), SQLite (better-sqlite3), node-cron
- **Frontend**: React 18 + Vite, Tailwind CSS, Framer Motion, Recharts, Lucide icons
- **Notifications**: Telegram bot (raw `fetch` to `sendMessage`, no extra deps)
- **Checks**: HTTP status, response time, content length, WordPress failure detection, SSL cert expiry

## Features

- **Live grid** of all monitored sites with status pills, latency, HTTP code, last check age
- **WebSocket push** — every check appears on the dashboard within milliseconds
- **WordPress-aware** — detects maintenance mode, critical errors, PHP fatal/parse errors, WSOD, 404 on `load-styles.php`
- **SSL expiry** — flags certificates within 7 days of expiration
- **Incident lifecycle** — auto-opens on first failure, auto-closes on recovery, tracks peak latency and duration
- **Telegram alerts** — first failure notifies immediately, recovery always notifies, anti-flap cooldown (default 30 min)
- **Search + filters** — filter by status (all/up/down/degraded) or free-text search
- **History chart** — Recharts area chart of response time over 1h / 24h / 7d / 30d, with average line
- **Lab Mode** — toggle a raw telemetry table at the bottom of the dashboard (HUD overlay, Fungia-style)
- **Site detail panel** — slides in from the right, full incident history, controls to pause/resume/delete

## Quick start

### 1. Install

```bash
cd sentinel
npm run install:all
```

### 2. Configure Telegram (optional but recommended)

Copy `.env.example` to `.env` and fill in:

```env
TELEGRAM_BOT_TOKEN=...   # from @BotFather
TELEGRAM_CHAT_ID=...     # from @userinfobot
```

Then in the dashboard, click the gear icon and hit **"Send test notification"** to verify the webhook.

### 3. Run in dev mode

```bash
npm run dev
```

- Backend: http://localhost:4000
- Frontend: http://localhost:5173

The Vite dev server proxies `/api` and `/ws` to the backend automatically.

### 4. Production build

```bash
cd client && npm run build && cd ..
npm start
```

Open http://localhost:4000 — Express serves the built React app from `client/dist`.

## How checks work

Sentinel runs a check on every enabled site at the cadence defined by `CHECK_CRON` (default: every 5 minutes). Each check:

1. Issues an HTTP GET with a 10s timeout (`CHECK_TIMEOUT`)
2. Classifies the response:
   - 5xx → `down` (reason: `HTTP 5xx`)
   - 4xx → `degraded` (reason: `HTTP 4xx`)
   - 200 with < 500 bytes of body → `down` (empty page / WSOD)
   - 200 matching a WordPress failure pattern → `down` (with specific reason)
   - otherwise → `up`
3. For HTTPS sites, reads the TLS certificate and stores `ssl_days_remaining`
4. Persists the check to SQLite
5. Compares to the previous check:
   - `up → down/degraded` → opens an incident, fires Telegram
   - `down/degraded → up` → closes the incident, fires Telegram recovery
   - same status → updates incident sample count + peak latency

The anti-flap cooldown prevents a flapping site from spamming your chat (configurable via `TELEGRAM_COOLDOWN_MIN`).

## API surface

```
GET    /api/health
GET    /api/sites
POST   /api/sites
PATCH  /api/sites/:id
DELETE /api/sites/:id
POST   /api/sites/:id/check       # trigger a check now
GET    /api/sites/:id/history     # ?range=1h|24h|7d|30d
GET    /api/sites/:id/incidents
GET    /api/stats/global
GET    /api/stats/incidents       # ?limit=50
POST   /api/notify/test           # test Telegram webhook
WS     /ws                        # live check events
```

## File layout

```
sentinel/
├── server/
│   ├── index.js                # Express + WebSocket entrypoint
│   ├── db.js                   # SQLite + repos (sites, checks, incidents)
│   ├── monitor.js              # cron + per-site check orchestration
│   ├── checkers/http.js        # HTTP + SSL + WordPress detection
│   ├── notifiers/telegram.js   # Telegram webhook (with anti-flap)
│   └── routes/index.js         # REST routes
├── client/src/
│   ├── App.jsx                 # main shell + SettingsPanel inline
│   ├── components/
│   │   ├── StatusGrid.jsx
│   │   ├── SiteCard.jsx
│   │   ├── GlobalStats.jsx
│   │   ├── AddSiteModal.jsx
│   │   ├── SiteDetailPanel.jsx
│   │   ├── ResponseChart.jsx
│   │   ├── IncidentLog.jsx
│   │   ├── LabMode.jsx         # Fungia-style HUD overlay
│   │   └── Toast.jsx
│   ├── hooks/useWebSocket.js
│   └── lib/{api,format}.js
├── data/sentinel.db            # auto-created on first boot
├── scripts/dev.js              # concurrent dev launcher
└── .env.example
```

## License

MIT

