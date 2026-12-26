import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const serverDir = resolve(root, 'apps', 'server');
const tmpDir = resolve(root, 'tmp');
mkdirSync(tmpDir, { recursive: true });

const mode = process.argv.find((a) => a.startsWith('--mode='))?.split('=')[1] ?? 'all';
const dbFile = resolve(tmpDir, `eval_${Date.now()}_${process.pid}.db`);
const sqliteUrl = `file:${dbFile.replace(/\\/g, '/')}`;

const env = {
  ...process.env,
  DATABASE_URL: sqliteUrl,
  NODE_ENV: 'test',
  TWIGGY_ENABLE_EVAL_TOKEN: 'true',
  TWIGGY_ENABLE_DEMO_SEED: 'true',
};

const isWin = process.platform === 'win32';
const prismaBin = resolve(root, 'node_modules', '.bin', isWin ? 'prisma.cmd' : 'prisma');
const tsxBin = resolve(root, 'node_modules', '.bin', isWin ? 'tsx.cmd' : 'tsx');
const vitestBin = resolve(root, 'node_modules', '.bin', isWin ? 'vitest.cmd' : 'vitest');

function run(cmd, args, cwd = root) {
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin,
    env,
  });
  return res.status ?? 1;
}

let exitCode = 0;

try {
  // 1. Ensure dataset exists
  if (!existsSync(resolve(root, 'data', 'twiggy_genie_v1', 'restaurants.json'))) {
    exitCode = run('node', ['scripts/generate-seed-data.mjs']);
    if (exitCode !== 0) process.exit(exitCode);
  }

  // 2. Ensure SQLite client is generated
  exitCode = run('node', ['scripts/generate-prisma.mjs', '--target=sqlite']);
  if (exitCode !== 0) process.exit(exitCode);

  // 3. Push SQLite schema to isolated temp DB
  console.log(`[local-eval] Using isolated SQLite DB: ${sqliteUrl}`);
  exitCode = run(
    existsSync(prismaBin) ? prismaBin : 'npx',
    existsSync(prismaBin)
      ? ['db', 'push', '--schema=prisma/schema.sqlite.prisma', '--skip-generate', '--accept-data-loss']
      : ['prisma', 'db', 'push', '--schema=prisma/schema.sqlite.prisma', '--skip-generate', '--accept-data-loss'],
    serverDir,
  );
  if (exitCode !== 0) process.exit(exitCode);

  // 4. Seed catalog
  exitCode = run(existsSync(tsxBin) ? tsxBin : 'npx', existsSync(tsxBin) ? ['prisma/seed.ts'] : ['tsx', 'prisma/seed.ts'], serverDir);
  if (exitCode !== 0) process.exit(exitCode);

  // 5. Run tests and/or evals
  if (mode === 'test' || mode === 'all') {
    console.log('[local-eval] Running Vitest + Supertest suite...');
    exitCode = run(existsSync(vitestBin) ? vitestBin : 'npx', existsSync(vitestBin) ? ['run'] : ['vitest', 'run'], serverDir);
    if (exitCode !== 0) throw new Error(`Tests failed with exit code ${exitCode}`);
  }

  if (mode === 'eval' || mode === 'all') {
    console.log('[local-eval] Running automated Genie evaluation harness...');
    exitCode = run(existsSync(tsxBin) ? tsxBin : 'npx', existsSync(tsxBin) ? ['evals/run-evals.ts'] : ['tsx', 'evals/run-evals.ts'], root);
    if (exitCode !== 0) throw new Error(`Evals failed with exit code ${exitCode}`);
  }
} catch (err) {
  console.error('[local-eval]', err instanceof Error ? err.message : err);
  exitCode = exitCode || 1;
} finally {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const f = `${dbFile}${suffix}`;
    if (existsSync(f)) {
      try {
        rmSync(f, { force: true });
      } catch {
        // Ignore Windows file lock edge cases
      }
    }
  }
  console.log('[local-eval] Temporary SQLite database cleaned up.');
}

process.exit(exitCode);
