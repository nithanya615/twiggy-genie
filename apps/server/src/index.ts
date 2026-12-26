import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app.js';
import { disconnectPrisma } from './db.js';
import { startLocalSimulatorLoop, stopLocalSimulatorLoop } from './services/simulator.js';

// Load root .env if running from monorepo root or apps/server
const rootEnv = resolve(import.meta.dirname, '..', '..', '..', '.env');
if (existsSync(rootEnv)) {
  const raw = readFileSync(rootEnv, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[k]) process.env[k] = v;
  }
}

const port = Number(process.env.PORT || 4000);
const app = createApp();

const server = app.listen(port, () => {
  console.log(`[twiggy-server] Listening on http://localhost:${port}`);
  startLocalSimulatorLoop();
});

async function shutdown(signal: string) {
  console.log(`[twiggy-server] Received ${signal}, shutting down...`);
  stopLocalSimulatorLoop();
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
