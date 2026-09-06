import { auth } from '@clerk/nextjs/server';
import { db, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

const UPGRADE_WINDOW_DAYS = 5;
// Pro $39 → pay only the ~$19 difference (net ≈ $20). A *percentage* discount is
// currency-safe (customers pay INR via the merchant-of-record, so a flat USD
// amount would mismatch): 4872 bps ≈ 48.72% off → 39 × 0.5128 ≈ $20.00.
const UPGRADE_DISCOUNT_BPS = 4872;

// Upgrade a Solo user to Pro as a FRESH Pro checkout (not Dodo change-plan —
// that path can't handle test-mode pending payments or cancelled subs, and 400s
// with PREVIOUS_PAYMENT_PENDING / INACTIVE_SUBSCRIPTION). Within the early-upgrade
// window we mint a one-shot discount so they pay the difference; the old Solo sub
// is cancelled by the webhook once Pro activates (see webhooks/dodo/route.ts).
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  if (!process.env.DODO_PAYMENTS_API_KEY || !process.env.DODO_PRODUCT_PRO) {
    return new Response('Billing not configured', { status: 503 });
  }

  const sub = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.clerkUserId, userId),
  });
  if (!sub || sub.plan !== 'solo') {
    return new Response('No Solo plan to upgrade', { status: 400 });
  }

  const startedAt = sub.startedAt ?? sub.updatedAt ?? new Date();
  const daysSince = (Date.now() - new Date(startedAt).getTime()) / 86_400_000;
  const withinWindow = daysSince <= UPGRADE_WINDOW_DAYS;

  const dodoBase =
    process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode'
      ? 'https://live.dodopayments.com'
      : 'https://test.dodopayments.com';
  const authHeader = { Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}` };

  // Within the window, mint a single-use discount that applies to the FIRST cycle
  // only (subscription_cycles: 1 — otherwise Dodo discounts every cycle forever),
  // is restricted to the Pro product, and self-expires. Outside the window the
  // user pays full Pro price (no discount).
  let discountCodes: string[] | undefined;
  if (withinWindow) {
    const dres = await fetch(`${dodoBase}/discounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader },
      body: JSON.stringify({
        type: 'percentage',
        amount: UPGRADE_DISCOUNT_BPS,
        subscription_cycles: 1,
        restricted_to: [process.env.DODO_PRODUCT_PRO],
        usage_limit: 1,
        expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
        name: 'Early upgrade to Pro',
      }),
    });
    if (!dres.ok) {
      console.error('Dodo discount error:', await dres.text());
      return new Response('Could not start the upgrade. Please try again.', { status: 502 });
    }
    const discount = await dres.json();
    if (discount.code) discountCodes = [discount.code];
  }

  const origin = process.env.APP_URL || new URL(req.url).origin;

  const res = await fetch(`${dodoBase}/checkouts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader },
    body: JSON.stringify({
      product_cart: [{ product_id: process.env.DODO_PRODUCT_PRO, quantity: 1 }],
      ...(discountCodes && { discount_codes: discountCodes }),
      return_url: `${origin}/checkout/success`,
      // upgrade_from_sub lets the webhook cancel the old Solo sub once Pro is live,
      // so the customer is never billed for both plans.
      metadata: {
        clerk_user_id: userId,
        ...(sub.dodoSubscriptionId && { upgrade_from_sub: sub.dodoSubscriptionId }),
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error('Dodo upgrade checkout error:', err);
    return new Response(`Upgrade failed: ${err.slice(0, 300)}`, { status: 500 });
  }

  const data = await res.json();
  return NextResponse.json({ checkoutUrl: data.checkout_url });
}
