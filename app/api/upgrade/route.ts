import { auth } from '@clerk/nextjs/server';
import { db, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

const UPGRADE_WINDOW_DAYS = 5;

// Upgrade an active Solo subscription to Pro via Dodo's change-plan API.
// Within the first UPGRADE_WINDOW_DAYS, Dodo prorates (≈ the $20 difference);
// after that we bill the full new plan.
export async function POST() {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const sub = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.clerkUserId, userId),
  });
  if (!sub || sub.plan !== 'solo' || sub.status !== 'active' || !sub.dodoSubscriptionId) {
    return new Response('No active Solo subscription to upgrade', { status: 400 });
  }
  if (!process.env.DODO_PRODUCT_PRO) {
    return new Response('Billing not configured', { status: 503 });
  }

  const startedAt = sub.startedAt ?? sub.updatedAt ?? new Date();
  const daysSince = (Date.now() - new Date(startedAt).getTime()) / 86_400_000;
  const withinWindow = daysSince <= UPGRADE_WINDOW_DAYS;

  const dodoBase =
    process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode'
      ? 'https://live.dodopayments.com'
      : 'https://test.dodopayments.com';

  const res = await fetch(`${dodoBase}/subscriptions/${sub.dodoSubscriptionId}/change-plan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
    },
    body: JSON.stringify({
      product_id: process.env.DODO_PRODUCT_PRO,
      quantity: 1,
      // Prorate within the window (charges the difference); else full price.
      proration_billing_mode: withinWindow ? 'prorated_immediately' : 'full_immediately',
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error('Dodo change-plan error:', err);
    return new Response(`Upgrade failed: ${err.slice(0, 300)}`, { status: 500 });
  }

  const data = await res.json();
  // If Dodo needs an extra payment step it returns a link; otherwise the change
  // is immediate and the webhook will flip the plan to pro.
  return NextResponse.json({ checkoutUrl: data.payment_link ?? null });
}
