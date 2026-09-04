import { auth } from '@clerk/nextjs/server';
import { db, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { getEntitlement } from '@/lib/entitlement';
import Link from 'next/link';
import CheckoutButtons from './checkout-buttons';
import UpgradeButton from './upgrade-button';

const UPGRADE_WINDOW_DAYS = 5;
const PRO_PRICE = 39;
const SOLO_PRICE = 19;

export default async function BillingPage() {
  const { userId } = await auth();
  const entitlement = await getEntitlement();
  const sub = userId
    ? await db.query.subscriptions.findFirst({ where: eq(subscriptions.clerkUserId, userId) })
    : null;

  // ── Already Pro ──
  if (entitlement.plan === 'pro') {
    return (
      <Shell title="You’re on Pro" subtitle="You have access to everything, including unlimited workspaces.">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center">
          <p className="text-sm text-gray-600 mb-4">Manage your payment method, invoices, or cancel anytime.</p>
          <Link
            href="/api/portal"
            className="inline-block text-sm bg-gray-100 text-gray-700 px-5 py-2.5 rounded-lg hover:bg-gray-200 transition"
          >
            Manage billing
          </Link>
        </div>
      </Shell>
    );
  }

  // ── Solo → upgrade to Pro (only option shown) ──
  if (entitlement.plan === 'solo') {
    const startedAt = sub?.startedAt ?? sub?.updatedAt ?? null;
    const daysSince = startedAt ? (Date.now() - new Date(startedAt).getTime()) / 86_400_000 : 999;
    const withinWindow = daysSince <= UPGRADE_WINDOW_DAYS;
    const price = withinWindow ? PRO_PRICE - SOLO_PRICE : PRO_PRICE;
    const daysLeft = Math.max(0, Math.ceil(UPGRADE_WINDOW_DAYS - daysSince));

    return (
      <Shell title="Upgrade to Pro" subtitle="You’re on Solo. Here’s the only thing left to unlock.">
        <div className="bg-white rounded-2xl border border-gray-900 shadow-md p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Pro</h2>
            <span className="text-gray-900 font-medium">$39/mo</span>
          </div>
          <ul className="space-y-2 mb-5">
            {['Unlimited workspaces', 'Custom sending domain', 'Update archive link', 'Priority support'].map((f) => (
              <li key={f} className="text-sm text-gray-600 flex items-center gap-2">
                <span className="text-green-500">✓</span> {f}
              </li>
            ))}
          </ul>

          <div
            className={`rounded-lg p-3 mb-4 text-sm ${
              withinWindow ? 'bg-green-50 text-green-800' : 'bg-gray-50 text-gray-600'
            }`}
          >
            {withinWindow ? (
              <>
                <strong>Early-upgrade offer:</strong> because you’re within the first {UPGRADE_WINDOW_DAYS} days of
                Solo, you only pay the <strong>${PRO_PRICE - SOLO_PRICE} difference</strong> now (${SOLO_PRICE} +
                ${PRO_PRICE - SOLO_PRICE} = ${PRO_PRICE}). {daysLeft} day{daysLeft === 1 ? '' : 's'} left at this
                price — after that it’s the full ${PRO_PRICE}.
              </>
            ) : (
              <>The {UPGRADE_WINDOW_DAYS}-day early-upgrade window has passed, so upgrading now is the full ${PRO_PRICE}.</>
            )}
          </div>

          <UpgradeButton price={price} />
        </div>
      </Shell>
    );
  }

  // ── Free / no plan → show both plans ──
  return (
    <Shell title="Choose a plan" subtitle="Your first draft is ready. Upgrade to send it to your investors.">
      <CheckoutButtons />
      <p className="text-center text-xs text-gray-400 mt-6">
        Billed by Dodo Payments. Cancel anytime. No refunds on partial months.
      </p>
    </Shell>
  );
}

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
          <p className="text-gray-500 text-sm mt-2">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
