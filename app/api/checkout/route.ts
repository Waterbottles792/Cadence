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

  // Create a Dodo checkout session via their REST API.
  // The clerk_user_id in metadata is THE link between payment and user — do not omit it.
  const res = await fetch('https://api.dodopayments.com/subscriptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
    },
    body: JSON.stringify({
      product_id: productId,
      payment_link: true,
      return_url: process.env.DODO_PAYMENTS_RETURN_URL,
      metadata: { clerk_user_id: userId },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error('Dodo checkout error:', err);
    return new Response('Checkout failed', { status: 500 });
  }

  const data = await res.json();
  return NextResponse.json({ checkoutUrl: data.payment_link });
}
