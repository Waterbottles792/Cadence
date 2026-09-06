import { auth } from '@clerk/nextjs/server';
import { db, workspaces, updates } from '@/lib/db';
import { eq, and, desc } from 'drizzle-orm';
import { requirePaid } from '@/lib/entitlement';
import { generateDraft } from '@/lib/generation';
import { getLatestPeriodMetrics } from '@/lib/metrics';
import { generationCooldownRemaining } from '@/lib/rate-limit';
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

  // Throttle AI generations per user so nobody can burn LLM credits by spamming.
  const wait = await generationCooldownRemaining(userId);
  if (wait > 0) {
    return new Response(`Please wait ${Math.ceil(wait / 1000)}s before generating again.`, {
      status: 429,
      headers: { 'Retry-After': String(Math.ceil(wait / 1000)) },
    });
  }

  const periodsMetrics = await getLatestPeriodMetrics(workspaceId, 2);
  const currentMetrics = periodsMetrics[0]?.metrics ?? {};
  const previousMetrics = periodsMetrics[1]?.metrics ?? {};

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
