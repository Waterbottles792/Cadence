import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { db, workspaces } from './db';
import { eq, and, asc } from 'drizzle-orm';

export const ACTIVE_WS_COOKIE = 'cadence_ws';

type Workspace = Awaited<ReturnType<typeof getUserWorkspaces>>[number];

// The user's currently-selected workspace (from the cookie), falling back to
// their first. Every app page should scope to this so the switcher works.
export async function getActiveWorkspace(userId: string): Promise<Workspace | null> {
  const list = await getUserWorkspaces(userId);
  if (list.length === 0) return null;
  const selected = (await cookies()).get(ACTIVE_WS_COOKIE)?.value;
  return list.find((w) => w.id === selected) ?? list[0];
}

// Returns the full list plus the active one — for the header switcher.
export async function getWorkspaceContext(userId: string) {
  const list = await getUserWorkspaces(userId);
  const selected = (await cookies()).get(ACTIVE_WS_COOKIE)?.value;
  const active = list.find((w) => w.id === selected) ?? list[0] ?? null;
  return { list, active };
}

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
