import { auth } from '@clerk/nextjs/server';
import { db, integrations, workspaces, metricSnapshots } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { decrypt } from '@/lib/crypto';
import { fetchStripeMetrics } from '@/lib/stripe-sync';
import { NextResponse } from 'next/server';

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { workspaceId } = await req.json();
  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return new Response('Not found', { status: 404 });

  const integration = await db.query.integrations.findFirst({
    where: and(eq(integrations.workspaceId, workspaceId), eq(integrations.provider, 'stripe')),
  });
  if (!integration?.accessTokenEnc) {
    return new Response('Stripe not connected', { status: 400 });
  }

  let metrics;
  try {
    const key = await decrypt(integration.accessTokenEnc);
    metrics = await fetchStripeMetrics(key);
  } catch (e) {
    // Key may have been revoked — flag it so the UI can prompt a reconnect.
    await db
      .update(integrations)
      .set({ status: 'needs_reauth' })
      .where(eq(integrations.id, integration.id));
    return new Response(e instanceof Error ? e.message : 'Stripe sync failed', { status: 502 });
  }

  const metricsPayload = {
    MRR: { value: metrics.mrr, unit: metrics.currency },
    'Active subscriptions': { value: metrics.activeSubscriptions, unit: '' },
  };
  const period = currentPeriod();

  await db
    .insert(metricSnapshots)
    .values({ workspaceId, period, metrics: metricsPayload, source: 'stripe' })
    .onConflictDoUpdate({
      target: [metricSnapshots.workspaceId, metricSnapshots.period, metricSnapshots.source],
      set: { metrics: metricsPayload, createdAt: new Date() },
    });

  await db
    .update(integrations)
    .set({ status: 'active', lastSyncedAt: new Date() })
    .where(eq(integrations.id, integration.id));

  return NextResponse.json({ metrics: metricsPayload });
}
