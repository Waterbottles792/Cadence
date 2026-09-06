import { auth } from '@clerk/nextjs/server';
import { db, workspaces, updates } from '@/lib/db';
import { eq, and, desc } from 'drizzle-orm';
import { requirePaid } from '@/lib/entitlement';
import { generateDraft } from '@/lib/generation';
import { getLatestPeriodMetrics } from '@/lib/metrics';
import { generationCooldownRemaining } from '@/lib/rate-limit';
import { NextResponse } from 'next/server';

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

  // Throttle AI generations per user so nobody can burn LLM credits by spamming.
  const wait = await generationCooldownRemaining(userId);
  if (wait > 0) {
    return new Response(`Please wait ${Math.ceil(wait / 1000)}s before regenerating.`, {
      status: 429,
      headers: { 'Retry-After': String(Math.ceil(wait / 1000)) },
    });
  }

  const periodsMetrics = await getLatestPeriodMetrics(ws.id, 2);
  const currentMetrics = periodsMetrics[0]?.metrics ?? {};
  const previousMetrics = periodsMetrics[1]?.metrics ?? {};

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
