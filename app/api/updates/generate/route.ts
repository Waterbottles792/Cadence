import { auth } from '@clerk/nextjs/server';
import { db, workspaces, updates, metricSnapshots } from '@/lib/db';
import { eq, and, desc } from 'drizzle-orm';
import { requirePaid } from '@/lib/entitlement';
import { generateDraft } from '@/lib/generation';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  try {
    await requirePaid();
  } catch {
    return new Response('PAYWALL', { status: 402 });
  }

  const { workspaceId, period, founderInputs } = await req.json();

  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return new Response('Not found', { status: 404 });

  const snapshots = await db.query.metricSnapshots.findMany({
    where: eq(metricSnapshots.workspaceId, workspaceId),
    orderBy: [desc(metricSnapshots.period)],
    limit: 2,
  });

  const [currentSnap, previousSnap] = snapshots;
  const currentMetrics = (currentSnap?.metrics as Record<string, { value: number; unit?: string }>) ?? {};
  const previousMetrics = (previousSnap?.metrics as Record<string, { value: number; unit?: string }>) ?? {};

  // Get previous update body for narrative continuity
  const prevUpdate = await db.query.updates.findFirst({
    where: and(eq(updates.workspaceId, workspaceId), eq(updates.status, 'sent')),
    orderBy: [desc(updates.period)],
  });

  const now = new Date();
  const periodLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const draft = await generateDraft({
    company: { name: ws.name, stage: ws.stage },
    period: periodLabel,
    currentMetrics,
    previousMetrics,
    previousUpdateBody: prevUpdate?.bodyHtml ?? null,
    voiceSample: ws.voiceSample,
    founderInputs,
  });

  const [update] = await db
    .insert(updates)
    .values({
      workspaceId,
      period,
      status: 'draft',
      bodyHtml: draft,
      founderInputs,
      generatedAt: now,
    })
    .returning();

  return NextResponse.json({ updateId: update.id });
}
