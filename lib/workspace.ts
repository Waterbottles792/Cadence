import { auth } from '@clerk/nextjs/server';
import { db, workspaces } from './db';
import { eq, and, asc } from 'drizzle-orm';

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

// Pass userId when the caller already has it, to skip a redundant auth() call.
export async function getUserWorkspaces(userId?: string) {
  if (!userId) {
    const a = await auth();
    userId = a.userId ?? undefined;
  }
  if (!userId) throw new Error('UNAUTHENTICATED');

  return db.query.workspaces.findMany({
    where: eq(workspaces.clerkUserId, userId),
    orderBy: (w, { asc }) => [asc(w.createdAt)],
  });
}

// A subquery that resolves to the user's primary (oldest) workspace id.
// Lets a dependent query run concurrently with getUserWorkspaces() instead of
// waiting for it — one round-trip to the DB instead of two.
export function primaryWorkspaceId(userId: string) {
  return db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.clerkUserId, userId))
    .orderBy(asc(workspaces.createdAt))
    .limit(1);
}
