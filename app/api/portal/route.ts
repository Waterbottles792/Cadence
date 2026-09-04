import { auth } from '@clerk/nextjs/server';
import { db, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

export async function GET() {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const sub = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.clerkUserId, userId),
  });

  if (!sub?.dodoCustomerId) {
    return redirect('/billing');
  }

  const dodoBase =
    process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode'
      ? 'https://live.dodopayments.com'
      : 'https://test.dodopayments.com';

  const res = await fetch(
    `${dodoBase}/customers/${sub.dodoCustomerId}/customer-portal/session`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
      },
    },
  );

  if (!res.ok) return redirect('/billing');

  const { link } = await res.json();
  return redirect(link);
}
