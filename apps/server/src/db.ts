import { createRequire } from 'node:module';
import type { PrismaClient as PostgresPrismaClient } from '../generated/client/index.js';

const require = createRequire(import.meta.url);

export type TwiggyPrismaClient = PostgresPrismaClient;

let cachedClient: TwiggyPrismaClient | null = null;
let cachedUrl: string | null = null;

function createPrismaInstance(): TwiggyPrismaClient {
  const url = process.env.DATABASE_URL ?? 'file:./dev.db';
  if (url.startsWith('file:')) {
    const sqliteModule = require('../generated/sqlite-client/index.js') as {
      PrismaClient: new (opts?: { datasources?: { db?: { url?: string } } }) => TwiggyPrismaClient;
    };
    return new sqliteModule.PrismaClient({
      datasources: { db: { url } },
    });
  }

  const pgModule = require('../generated/client/index.js') as {
    PrismaClient: new (opts?: { datasources?: { db?: { url?: string } } }) => TwiggyPrismaClient;
  };
  return new pgModule.PrismaClient({
    datasources: { db: { url } },
  });
}

export function getPrisma(): TwiggyPrismaClient {
  const currentUrl = process.env.DATABASE_URL ?? 'file:./dev.db';
  if (!cachedClient || cachedUrl !== currentUrl) {
    if (cachedClient) {
      void cachedClient.$disconnect().catch(() => undefined);
    }
    cachedClient = createPrismaInstance();
    cachedUrl = currentUrl;
  }
  return cachedClient;
}

export async function disconnectPrisma(): Promise<void> {
  if (cachedClient) {
    await cachedClient.$disconnect();
    cachedClient = null;
    cachedUrl = null;
  }
}

export function resetPrismaForTests(): void {
  cachedClient = null;
  cachedUrl = null;
}

export const prisma: TwiggyPrismaClient = new Proxy({} as TwiggyPrismaClient, {
  get(_target, prop) {
    const client = getPrisma();
    const value = Reflect.get(client as object, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
