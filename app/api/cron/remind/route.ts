import { db, workspaces, updates, subscriptions } from '@/lib/db';
import { eq, and, gte } from 'drizzle-orm';

export const runtime = 'nodejs';

function isAuthorized(req: Request) {
  return req.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) return new Response('Unauthorized', { status: 401 });

  // Find active workspaces with a draft ready that hasn't been sent
  const draftUpdates = await db.query.updates.findMany({
    where: eq(updates.status, 'draft'),
  });

  // TODO Phase 2: send reminder emails via Resend for each pending draft
  console.log(`[cron/remind] ${draftUpdates.length} draft(s) awaiting send`);

  return Response.json({ reminded: draftUpdates.length });
}
