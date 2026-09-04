import { db, subscriptions, processedWebhooks } from '@/lib/db';
import { eq, sql } from 'drizzle-orm';
import { clerkClient } from '@clerk/nextjs/server';
import crypto from 'crypto';

// Dodo signs webhooks using the Standard Webhooks spec: HMAC-SHA256 over
// "{id}.{timestamp}.{payload}" with the base64-decoded secret (minus whsec_).
function verifySignature(headers: Headers, payload: string, secret: string) {
  const id = headers.get('webhook-id');
  const timestamp = headers.get('webhook-timestamp');
  const signatureHeader = headers.get('webhook-signature');
  if (!id || !timestamp || !signatureHeader) throw new Error('Missing webhook headers');

  const signedContent = `${id}.${timestamp}.${payload}`;
  const secretBytes = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = crypto.createHmac('sha256', secretBytes).update(signedContent).digest('base64');

  // Header is a space-separated list of "v1,<base64sig>".
  const provided = signatureHeader.split(' ').map((s) => s.split(',')[1] ?? s);
  const ok = provided.some((sig) => {
    try {
      return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    } catch {
      return false;
    }
  });
  if (!ok) throw new Error('Invalid signature');
}

async function setSubscription(clerkUserId: string, data: {
  status: string;
  dodoSubscriptionId?: string;
  dodoCustomerId?: string;
  currentPeriodEnd?: Date;
  plan?: string;
  cancelAtPeriodEnd?: boolean;
  markStarted?: boolean; // stamp started_at once, on first activation
}) {
  const { status, dodoSubscriptionId, dodoCustomerId, currentPeriodEnd, plan, cancelAtPeriodEnd } = data;
  await db
    .insert(subscriptions)
    .values({
      clerkUserId, status, dodoSubscriptionId, dodoCustomerId, currentPeriodEnd, plan, cancelAtPeriodEnd,
      startedAt: data.markStarted ? new Date() : undefined,
    })
    .onConflictDoUpdate({
      target: subscriptions.clerkUserId,
      set: {
        status: data.status,
        ...(data.dodoSubscriptionId && { dodoSubscriptionId: data.dodoSubscriptionId }),
        ...(data.dodoCustomerId && { dodoCustomerId: data.dodoCustomerId }),
        ...(data.currentPeriodEnd && { currentPeriodEnd: data.currentPeriodEnd }),
        ...(data.plan && { plan: data.plan }),
        ...(data.cancelAtPeriodEnd !== undefined && { cancelAtPeriodEnd: data.cancelAtPeriodEnd }),
        // Only stamp started_at the first time it activates.
        ...(data.markStarted && { startedAt: sql`coalesce(${subscriptions.startedAt}, now())` }),
        updatedAt: new Date(),
      },
    });
}

async function syncToClerkMetadata(clerkUserId: string, plan: string | null) {
  const client = await clerkClient();
  await client.users.updateUserMetadata(clerkUserId, {
    publicMetadata: { plan },
  });
}

export async function POST(req: Request) {
  const raw = await req.text();

  try {
    verifySignature(req.headers, raw, process.env.DODO_PAYMENTS_WEBHOOK_KEY!);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  const event = JSON.parse(raw);

  // Idempotency: Dodo puts the unique message id in the webhook-id header
  // (Standard Webhooks), not the body.
  const eventId = req.headers.get('webhook-id') ?? event.event_id ?? event.id;
  const inserted = await db
    .insert(processedWebhooks)
    .values({ eventId, provider: 'dodo' })
    .onConflictDoNothing()
    .returning();

  if (inserted.length === 0) return new Response('Already processed', { status: 200 });

  const clerkUserId = event.data?.metadata?.clerk_user_id as string | undefined;
  if (!clerkUserId) return new Response('No clerk_user_id in metadata', { status: 200 });

  switch (event.type) {
    case 'subscription.active':
    case 'subscription.renewed': {
      const nextBilling = event.data.next_billing_date ? new Date(event.data.next_billing_date) : undefined;
      await setSubscription(clerkUserId, {
        status: 'active',
        dodoSubscriptionId: event.data.subscription_id,
        dodoCustomerId: event.data.customer?.customer_id,
        currentPeriodEnd: nextBilling && !isNaN(nextBilling.getTime()) ? nextBilling : undefined,
        plan: event.data.product_id === process.env.DODO_PRODUCT_PRO ? 'pro' : 'solo',
        markStarted: true,
      });
      await syncToClerkMetadata(clerkUserId, event.data.product_id === process.env.DODO_PRODUCT_PRO ? 'pro' : 'solo');
      break;
    }

    case 'subscription.on_hold':
    case 'payment.failed':
      await setSubscription(clerkUserId, { status: 'past_due' });
      // TODO Phase 3: send dunning email via Resend
      break;

    case 'subscription.cancelled':
      await setSubscription(clerkUserId, { status: 'cancelled', cancelAtPeriodEnd: true });
      break;

    case 'subscription.expired':
      await setSubscription(clerkUserId, { status: 'expired' });
      await syncToClerkMetadata(clerkUserId, null);
      break;
  }

  return new Response('ok', { status: 200 });
}
