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

  const res = await fetch(
    `https://api.dodopayments.com/customers/${sub.dodoCustomerId}/portal`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}` },
    },
  );

  if (!res.ok) return redirect('/billing');

  const { url } = await res.json();
  return redirect(url);
}
