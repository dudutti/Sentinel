// Sentinel backend entrypoint.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { sitesRouter, statsRouter } from './routes/index.js';
import { startMonitor, subscribe, getCurrentStatuses } from './monitor.js';
import { notifyTest } from './notifiers/telegram.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '256kb' }));

// --- Health ---
app.get('/api/health', (_req, res) => res.json({ ok: true, version: '0.1.0' }));

// --- Test endpoint for telegram webhook ---
app.post('/api/notify/test', async (_req, res) => {
  res.json(await notifyTest());
});

// --- API ---
app.use('/api/sites', sitesRouter);
app.use('/api/stats', statsRouter);

// --- Static client (if built) ---
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// --- HTTP + WS server ---
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'snapshot', data: getCurrentStatuses() }));
  const unsub = subscribe((event) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(event));
  });
  ws.on('close', unsub);
  ws.on('error', unsub);
});

const PORT = parseInt(process.env.PORT || '4000', 10);
server.listen(PORT, () => {
  console.log(`[sentinel] http://localhost:${PORT}`);
  console.log(`[sentinel] ws   ws://localhost:${PORT}/ws`);
  startMonitor();
});

// Graceful shutdown
process.on('SIGINT', () => { console.log('\n[sentinel] shutting down'); server.close(() => process.exit(0)); });
process.on('SIGTERM', () => server.close(() => process.exit(0)));
