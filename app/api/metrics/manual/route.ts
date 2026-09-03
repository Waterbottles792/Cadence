import { auth } from '@clerk/nextjs/server';
import { db, metricSnapshots, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { workspaceId, period, metrics } = await req.json();

  // Verify workspace belongs to this user
  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return new Response('Not found', { status: 404 });

  const [snap] = await db
    .insert(metricSnapshots)
    .values({ workspaceId, period, metrics, source: 'manual' })
    .onConflictDoUpdate({
      target: [metricSnapshots.workspaceId, metricSnapshots.period, metricSnapshots.source],
      set: { metrics, createdAt: new Date() },
    })
    .returning();

  return NextResponse.json(snap, { status: 200 });
}
