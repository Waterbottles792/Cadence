import { auth } from '@clerk/nextjs/server';
import { db, updates, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { NextResponse } from 'next/server';

async function getAuthedUpdate(userId: string, updateId: string) {
  const update = await db.query.updates.findFirst({ where: eq(updates.id, updateId) });
  if (!update) return null;
  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, update.workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  return ws ? update : null;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;
  const update = await getAuthedUpdate(userId, id);
  if (!update) return new Response('Not found', { status: 404 });

  const { bodyHtml, subject } = await req.json();

  const [updated] = await db
    .update(updates)
    .set({ bodyHtml, subject })
    .where(eq(updates.id, id))
    .returning();

  return NextResponse.json(updated);
}
