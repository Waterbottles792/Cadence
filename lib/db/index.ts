import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

// Cache across hot-reloads (dev) and reuse within a warm serverless instance
// (prod). Without this, Next.js HMR / new invocations open a fresh (cold, ~2s)
// connection every time.
const globalForDb = globalThis as unknown as {
  __pg?: ReturnType<typeof postgres>;
  __db?: DrizzleDb;
};

function getDb(): DrizzleDb {
  if (globalForDb.__db) return globalForDb.__db;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const client =
    globalForDb.__pg ??
    postgres(connectionString, {
      prepare: false, // required by the Supabase transaction pooler (port 6543)
      idle_timeout: 20,
      max_lifetime: 60 * 30,
    });
  globalForDb.__pg = client;
  globalForDb.__db = drizzle(client, { schema });
  return globalForDb.__db;
}

// Lazy proxy: importing this module never opens a connection or parses
// DATABASE_URL, so `next build` (which imports every route) can't crash when
// env vars aren't available at build time. The client is created on first use.
export const db = new Proxy({} as DrizzleDb, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real as object, prop, real);
    return typeof value === 'function' ? value.bind(real) : value;
  },
});

export * from './schema';
