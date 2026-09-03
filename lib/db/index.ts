import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL!;

// Reuse a single client across hot-reloads in dev. Without this, Next.js HMR
// re-instantiates this module on every change/request, opening a fresh (cold,
// ~2s) connection each time and making every navigation feel frozen.
const globalForDb = globalThis as unknown as {
  __pg?: ReturnType<typeof postgres>;
};

// For Supabase with connection pooling (transaction mode on port 6543).
// `prepare: false` is required by the transaction pooler; keep-alive + a small
// idle timeout keep the connection warm between requests.
const client =
  globalForDb.__pg ??
  postgres(connectionString, {
    prepare: false,
    idle_timeout: 20,
    max_lifetime: 60 * 30,
  });

if (process.env.NODE_ENV !== 'production') globalForDb.__pg = client;

export const db = drizzle(client, { schema });

export * from './schema';
