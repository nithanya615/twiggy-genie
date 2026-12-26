import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

// Load .env if present
const envPath = resolve(root, '.env');
if (existsSync(envPath)) {
  const raw = readFileSync(envPath, 'utf8');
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

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

console.log('[dev] Starting Twiggy Genie API (port 4000) and Web (port 3000)...');

const apiProc = spawn(npmCmd, ['run', 'dev', '-w', '@twiggy/server'], {
  cwd: root,
  stdio: 'inherit',
  shell: isWin,
  env: { ...process.env, PORT: process.env.PORT || '4000' },
});

const webProc = spawn(npmCmd, ['run', 'dev', '-w', '@twiggy/web'], {
  cwd: root,
  stdio: 'inherit',
  shell: isWin,
  env: { ...process.env, NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000' },
});

function shutdown() {
  apiProc.kill('SIGTERM');
  webProc.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

apiProc.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[dev] API exited with code ${code}`);
    webProc.kill('SIGTERM');
    process.exit(code);
  }
});
webProc.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[dev] Web exited with code ${code}`);
    apiProc.kill('SIGTERM');
    process.exit(code);
  }
});
