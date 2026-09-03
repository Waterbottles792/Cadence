import { db, subscriptions, processedWebhooks } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { clerkClient } from '@clerk/nextjs/server';

// Dodo doesn't yet have an official Node SDK with verifyWebhookSignature;
// we verify using the raw HMAC-SHA256 approach from their docs.
async function verifySignature(payload: string, signature: string | null, secret: string) {
  if (!signature) throw new Error('Missing signature');
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'],
  );
  const sigBytes = Uint8Array.from(atob(signature), (c) => c.charCodeAt(0));
  const valid = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(payload));
  if (!valid) throw new Error('Invalid signature');
}

async function setSubscription(clerkUserId: string, data: {
  status: string;
  dodoSubscriptionId?: string;
  dodoCustomerId?: string;
  currentPeriodEnd?: Date;
  plan?: string;
  cancelAtPeriodEnd?: boolean;
}) {
  const { status, dodoSubscriptionId, dodoCustomerId, currentPeriodEnd, plan, cancelAtPeriodEnd } = data;
  await db
    .insert(subscriptions)
    .values({ clerkUserId, status, dodoSubscriptionId, dodoCustomerId, currentPeriodEnd, plan, cancelAtPeriodEnd })
    .onConflictDoUpdate({
      target: subscriptions.clerkUserId,
      set: {
        status: data.status,
        ...(data.dodoSubscriptionId && { dodoSubscriptionId: data.dodoSubscriptionId }),
        ...(data.dodoCustomerId && { dodoCustomerId: data.dodoCustomerId }),
        ...(data.currentPeriodEnd && { currentPeriodEnd: data.currentPeriodEnd }),
        ...(data.plan && { plan: data.plan }),
        ...(data.cancelAtPeriodEnd !== undefined && { cancelAtPeriodEnd: data.cancelAtPeriodEnd }),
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
  const signature = req.headers.get('webhook-signature');

  try {
    await verifySignature(raw, signature, process.env.DODO_PAYMENTS_WEBHOOK_KEY!);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  const event = JSON.parse(raw);

  // Idempotency: insert event id; skip if already processed
  const inserted = await db
    .insert(processedWebhooks)
    .values({ eventId: event.event_id ?? event.id, provider: 'dodo' })
    .onConflictDoNothing()
    .returning();

  if (inserted.length === 0) return new Response('Already processed', { status: 200 });

  const clerkUserId = event.data?.metadata?.clerk_user_id as string | undefined;
  if (!clerkUserId) return new Response('No clerk_user_id in metadata', { status: 200 });

  switch (event.type) {
    case 'subscription.active':
    case 'subscription.renewed':
      await setSubscription(clerkUserId, {
        status: 'active',
        dodoSubscriptionId: event.data.subscription_id,
        dodoCustomerId: event.data.customer?.customer_id,
        currentPeriodEnd: new Date(event.data.next_billing_date),
        plan: event.data.product_id === process.env.DODO_PRODUCT_PRO ? 'pro' : 'solo',
      });
      await syncToClerkMetadata(clerkUserId, event.data.product_id === process.env.DODO_PRODUCT_PRO ? 'pro' : 'solo');
      break;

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
