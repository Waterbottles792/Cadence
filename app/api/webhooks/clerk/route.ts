import { verifyWebhook } from '@clerk/nextjs/webhooks';
import { db, subscriptions, workspaces } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { type NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  let evt: Awaited<ReturnType<typeof verifyWebhook>>;
  try {
    evt = await verifyWebhook(req);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  switch (evt.type) {
    case 'user.created':
      await db.insert(subscriptions).values({
        clerkUserId: evt.data.id,
        status: 'none',
      }).onConflictDoNothing();
      break;

    case 'user.deleted': {
      const userId = evt.data.id!;
      // Cascade: workspaces ON DELETE CASCADE handles integrations, snapshots, updates, recipients, deliveries
      await db.delete(workspaces).where(eq(workspaces.clerkUserId, userId));
      await db.delete(subscriptions).where(eq(subscriptions.clerkUserId, userId));
      break;
    }
  }

  return new Response('ok', { status: 200 });
}
