import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const serverDir = resolve(root, 'apps', 'server');
const prismaBin = existsSync(resolve(root, 'node_modules', '.bin', process.platform === 'win32' ? 'prisma.cmd' : 'prisma'))
  ? resolve(root, 'node_modules', '.bin', process.platform === 'win32' ? 'prisma.cmd' : 'prisma')
  : 'npx';

function runPrisma(args, envOverrides = {}) {
  const fullArgs = prismaBin === 'npx' ? ['prisma', ...args] : args;
  const result = spawnSync(prismaBin, fullArgs, {
    cwd: serverDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...envOverrides },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const target = process.argv.find((a) => a.startsWith('--target='))?.split('=')[1] ?? 'all';

if (target === 'all' || target === 'postgres') {
  console.log('[prisma] Generating PostgreSQL client -> apps/server/generated/client');
  runPrisma(['generate', '--schema=prisma/schema.prisma'], {
    DATABASE_URL: process.env.DATABASE_URL || 'postgresql://placeholder:placeholder@localhost:5432/postgres',
    DIRECT_URL: process.env.DIRECT_URL || 'postgresql://placeholder:placeholder@localhost:5432/postgres',
  });
}

if (target === 'all' || target === 'sqlite') {
  console.log('[prisma] Generating SQLite client -> apps/server/generated/sqlite-client');
  runPrisma(['generate', '--schema=prisma/schema.sqlite.prisma'], {
    DATABASE_URL: process.env.DATABASE_URL?.startsWith('file:') ? process.env.DATABASE_URL : 'file:./dev.db',
  });
}

console.log('[prisma] Client generation complete.');
