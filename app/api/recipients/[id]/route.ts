import { auth } from '@clerk/nextjs/server';
import { db, recipients, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;

  // Verify the recipient belongs to a workspace owned by this user
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, id),
  });
  if (!recipient) return new Response('Not found', { status: 404 });

  const ws = await db.query.workspaces.findFirst({
    where: and(
      eq(workspaces.id, recipient.workspaceId),
      eq(workspaces.clerkUserId, userId),
    ),
  });
  if (!ws) return new Response('Forbidden', { status: 403 });

  await db.delete(recipients).where(eq(recipients.id, id));
  return new Response(null, { status: 204 });
}
