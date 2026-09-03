import { db, workspaces, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';

export const runtime = 'nodejs';
export const maxDuration = 300;

function isAuthorized(req: Request) {
  return req.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
}

function getLocalDay(timezone: string) {
  return parseInt(
    new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: timezone }).format(new Date()),
    10,
  );
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) return new Response('Unauthorized', { status: 401 });

  // Find workspaces whose send_day matches today in their timezone AND have an active subscription
  const allWorkspaces = await db.query.workspaces.findMany();

  const due = await Promise.all(
    allWorkspaces.map(async (ws) => {
      const localDay = getLocalDay(ws.timezone ?? 'UTC');
      if (localDay !== (ws.sendDay ?? 5)) return null;

      const sub = await db.query.subscriptions.findFirst({
        where: eq(subscriptions.clerkUserId, ws.clerkUserId),
      });
      if (!sub || sub.status !== 'active') return null;

      return ws;
    }),
  );

  const toGenerate = due.filter(Boolean);

  // TODO Phase 2: fan out to Trigger.dev jobs per workspace
  // For now just log which workspaces need generation
  console.log(`[cron/generate] ${toGenerate.length} workspace(s) due today`);

  return Response.json({ queued: toGenerate.length });
}
