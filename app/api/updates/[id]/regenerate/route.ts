import { auth } from '@clerk/nextjs/server';
import { db, workspaces, updates, metricSnapshots } from '@/lib/db';
import { eq, and, desc } from 'drizzle-orm';
import { requirePaid } from '@/lib/entitlement';
import { generateDraft } from '@/lib/generation';
import { NextResponse } from 'next/server';

type Metrics = Record<string, { value: number; unit?: string }>;

// Re-runs generation for an existing draft using its saved founder inputs and
// the latest metrics, overwriting the body. Unsent drafts only.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  try {
    await requirePaid();
  } catch {
    return new Response('PAYWALL', { status: 402 });
  }

  const { id } = await params;

  const update = await db.query.updates.findFirst({ where: eq(updates.id, id) });
  if (!update) return new Response('Not found', { status: 404 });

  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, update.workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return new Response('Forbidden', { status: 403 });
  if (update.status === 'sent') return new Response('Already sent', { status: 409 });

  const snapshots = await db.query.metricSnapshots.findMany({
    where: eq(metricSnapshots.workspaceId, ws.id),
    orderBy: [desc(metricSnapshots.period)],
    limit: 2,
  });
  const [currentSnap, previousSnap] = snapshots;
  const currentMetrics = (currentSnap?.metrics as Metrics) ?? {};
  const previousMetrics = (previousSnap?.metrics as Metrics) ?? {};

  const prevUpdate = await db.query.updates.findFirst({
    where: and(eq(updates.workspaceId, ws.id), eq(updates.status, 'sent')),
    orderBy: [desc(updates.period)],
  });

  const periodLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const founderInputs =
    (update.founderInputs as { wins: string; challenges: string; asks: string }) ?? {
      wins: '',
      challenges: '',
      asks: '',
    };

  const draft = await generateDraft({
    company: { name: ws.name, stage: ws.stage },
    period: periodLabel,
    currentMetrics,
    previousMetrics,
    previousUpdateBody: prevUpdate?.bodyHtml ?? null,
    voiceSample: ws.voiceSample,
    founderInputs,
  });

  const [updated] = await db
    .update(updates)
    .set({ bodyHtml: draft, generatedAt: new Date() })
    .where(eq(updates.id, id))
    .returning();

  return NextResponse.json({ bodyHtml: updated.bodyHtml });
}
