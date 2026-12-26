import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const serverDir = resolve(root, 'apps', 'server');

// Load root .env if present
const envPath = resolve(root, '.env');
if (existsSync(envPath)) {
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const databaseUrl = process.env.DATABASE_URL || 'file:./dev.db';
const isSqlite = databaseUrl.startsWith('file:');
const schemaPath = isSqlite ? 'prisma/schema.sqlite.prisma' : 'prisma/schema.prisma';

console.log(`[db:setup] Provider detected: ${isSqlite ? 'SQLite' : 'PostgreSQL'} (${databaseUrl.split('@')[0] === databaseUrl ? databaseUrl : databaseUrl.replace(/\/\/.*@/, '//***@')})`);

function run(cmd, args, cwd = serverDir, extraEnv = {}) {
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, DATABASE_URL: databaseUrl, ...extraEnv },
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

// 1. Ensure dataset exists
const datasetPath = resolve(root, 'data', 'twiggy_genie_v1', 'restaurants.json');
if (!existsSync(datasetPath)) {
  console.log('[db:setup] Generating deterministic dataset data/twiggy_genie_v1/...');
  run('node', ['scripts/generate-seed-data.mjs'], root);
}

// 2. Generate Prisma clients
run('node', ['scripts/generate-prisma.mjs', `--target=${isSqlite ? 'sqlite' : 'postgres'}`], root);

// 3. Push schema
const prismaCmd = resolve(root, 'node_modules', '.bin', process.platform === 'win32' ? 'prisma.cmd' : 'prisma');
const bin = existsSync(prismaCmd) ? prismaCmd : 'npx';
const prismaArgs = bin === 'npx' ? ['prisma', 'db', 'push', `--schema=${schemaPath}`, '--skip-generate'] : ['db', 'push', `--schema=${schemaPath}`, '--skip-generate'];
run(bin, prismaArgs, serverDir);

// 4. Seed restaurants & dishes (idempotent)
const tsxCmd = resolve(root, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');
run(existsSync(tsxCmd) ? tsxCmd : 'npx', existsSync(tsxCmd) ? ['prisma/seed.ts'] : ['tsx', 'prisma/seed.ts'], serverDir);

// 5. Seed local demo user & admin if explicitly allowed (default true for SQLite local dev)
const shouldSeedDemo = process.env.TWIGGY_ENABLE_DEMO_SEED === 'true' || (isSqlite && process.env.TWIGGY_ENABLE_DEMO_SEED !== 'false');
if (shouldSeedDemo) {
  run(existsSync(tsxCmd) ? tsxCmd : 'npx', existsSync(tsxCmd) ? ['prisma/seed-demo-user.ts'] : ['tsx', 'prisma/seed-demo-user.ts'], serverDir);
  run(existsSync(tsxCmd) ? tsxCmd : 'npx', existsSync(tsxCmd) ? ['prisma/backfill-support.ts'] : ['tsx', 'prisma/backfill-support.ts'], serverDir);
} else {
  console.log('[db:setup] Skipping demo user seed (TWIGGY_ENABLE_DEMO_SEED is not true).');
}

console.log('[db:setup] Done!');
