import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  if (!process.env.DODO_PAYMENTS_API_KEY) {
    return new Response('Billing is not configured yet', { status: 503 });
  }

  // Client sends the plan; the product id is resolved server-side so the client
  // can never inject an arbitrary product.
  const { plan } = await req.json();
  const productId =
    plan === 'pro'
      ? process.env.DODO_PRODUCT_PRO
      : plan === 'solo'
        ? process.env.DODO_PRODUCT_SOLO
        : null;
  if (!productId) {
    return new Response('Invalid plan', { status: 400 });
  }

  // Return URL is derived from the app's own origin so it's correct on both
  // localhost and production without maintaining separate env values.
  const origin = process.env.APP_URL || new URL(req.url).origin;
  const returnUrl = `${origin}/checkout/success`;

  // Dodo uses separate hosts for test and live.
  const dodoBase =
    process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode'
      ? 'https://live.dodopayments.com'
      : 'https://test.dodopayments.com';

  // Hosted Checkout Session — the customer enters their billing on Dodo's page
  // (required for merchant-of-record tax). clerk_user_id in metadata is THE
  // link between the payment and the user — do not omit it.
  const res = await fetch(`${dodoBase}/checkouts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
    },
    body: JSON.stringify({
      product_cart: [{ product_id: productId, quantity: 1 }],
      return_url: returnUrl,
      metadata: { clerk_user_id: userId },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error('Dodo checkout error:', err);
    return new Response(`Checkout failed: ${err.slice(0, 400)}`, { status: 500 });
  }

  const data = await res.json();
  return NextResponse.json({ checkoutUrl: data.checkout_url });
}
