import Link from 'next/link';
import { getEntitlement } from '@/lib/entitlement';

// Dodo redirects here after checkout (success, cancel, or failure). We don't
// trust the URL — the webhook is the source of truth — so we check the actual
// subscription state and show the right message.
export default async function CheckoutReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const ent = await getEntitlement();
  const isPaid = ent.plan === 'solo' || ent.plan === 'pro';
  const failed = status === 'failed' || status === 'cancelled' || status === 'error';

  let title: string;
  let body: string;
  let tone: 'good' | 'bad' | 'pending';

  if (isPaid) {
    title = "You're in.";
    body = 'Your subscription is active. Your first update will be drafted on your send day.';
    tone = 'good';
  } else if (failed) {
    title = 'Payment didn’t go through.';
    body = 'No charge was made. You can try again with a different method whenever you’re ready.';
    tone = 'bad';
  } else {
    title = 'Finishing up…';
    body =
      'If your payment went through, your plan will activate within a few seconds — refresh this page. If you weren’t charged, you can try again.';
    tone = 'pending';
  }

  const emoji = tone === 'good' ? '🎉' : tone === 'bad' ? '⚠️' : '⏳';

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center max-w-sm">
        <div className="text-4xl mb-4">{emoji}</div>
        <h1 className="text-xl font-semibold text-gray-900 mb-2">{title}</h1>
        <p className="text-gray-500 text-sm mb-6">{body}</p>
        <div className="flex items-center justify-center gap-3">
          {tone === 'good' ? (
            <Link
              href="/dashboard"
              className="bg-gray-900 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-700 transition"
            >
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/billing"
                className="bg-gray-900 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-700 transition"
              >
                {tone === 'bad' ? 'Try again' : 'Back to plans'}
              </Link>
              <Link href="/dashboard" className="text-sm text-gray-500 hover:text-gray-900">
                Dashboard
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
