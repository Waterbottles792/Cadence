import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { productId } = await req.json();
  const validProducts = [process.env.DODO_PRODUCT_SOLO, process.env.DODO_PRODUCT_PRO];
  if (!validProducts.includes(productId)) {
    return new Response('Invalid product', { status: 400 });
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
