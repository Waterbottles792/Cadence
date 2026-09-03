import { auth } from '@clerk/nextjs/server';
import { db, workspaces } from './db';
import { eq, and } from 'drizzle-orm';

// Always scope workspace lookups to the authed user — never by ID alone.
export async function getWorkspaceOrThrow(workspaceId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error('UNAUTHENTICATED');

  const ws = await db.query.workspaces.findFirst({
    where: and(
      eq(workspaces.id, workspaceId),
      eq(workspaces.clerkUserId, userId),
    ),
  });

  if (!ws) throw new Error('NOT_FOUND');
  return ws;
}

export async function getUserWorkspaces() {
  const { userId } = await auth();
  if (!userId) throw new Error('UNAUTHENTICATED');

  return db.query.workspaces.findMany({
    where: eq(workspaces.clerkUserId, userId),
    orderBy: (w, { asc }) => [asc(w.createdAt)],
  });
}
