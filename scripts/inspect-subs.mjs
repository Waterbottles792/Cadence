import fs from 'node:fs';
import postgres from 'postgres';

// Load DATABASE_URL from .env.local (simple parser, no deps)
const env = fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
const url = env.split('\n').find((l) => l.startsWith('DATABASE_URL='))?.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '');
if (!url) throw new Error('DATABASE_URL not found in .env.local');

const sql = postgres(url, { prepare: false });
const rows = await sql`
  select clerk_user_id, plan, status, cancel_at_period_end,
         current_period_end, started_at, updated_at,
         dodo_subscription_id
  from subscriptions
  order by updated_at desc
`;
console.log(JSON.stringify(rows, null, 2));
console.log('now =', new Date().toISOString());
await sql.end();
