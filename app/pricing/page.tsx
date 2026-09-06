import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { BILLING_ENABLED } from '@/lib/flags';

const PLANS = [
  {
    name: 'Free',
    price: '$0',
    note: 'No card required',
    features: ['1 update', 'Manual metrics only', 'Cadence watermark in footer'],
    cta: 'Get started free',
    href: '/sign-up',
    highlight: false,
  },
  {
    name: 'Solo',
    price: '$19/mo',
    note: 'or $190/yr — 2 months free',
    features: [
      '1 workspace',
      'Stripe + GA4 integrations',
      'Unlimited recipients',
      'Open rate tracking',
      'Update archive',
    ],
    cta: 'Start Solo',
    href: '/sign-up?plan=solo',
    highlight: true,
  },
  {
    name: 'Pro',
    price: '$39/mo',
    note: 'or $390/yr — 2 months free',
    features: [
      '3 workspaces',
      'Custom sending domain',
      'Shareable archive link',
      'Priority support',
      'Everything in Solo',
    ],
    cta: 'Start Pro',
    href: '/sign-up?plan=pro',
    highlight: false,
  },
];

export default async function PricingPage() {
  const { userId } = await auth();
  const isSignedIn = !!userId;
  // Signed-in users go straight to billing/checkout; signed-out to sign-up.
  const hrefFor = (plan: { name: string; href: string }) =>
    plan.name === 'Free' ? (isSignedIn ? '/dashboard' : '/sign-up') : isSignedIn ? '/billing' : plan.href;

  return (
    <div className="min-h-screen bg-white px-4 py-20">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-semibold text-gray-900">Simple pricing</h1>
          <p className="text-gray-500 mt-2 text-sm">
            {BILLING_ENABLED
              ? 'Charged in USD. Cancel any time. Powered by Dodo Payments.'
              : 'Paid plans are launching soon. For now, support Cadence via sponsorship 💛'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl border p-6 flex flex-col ${
                plan.highlight
                  ? 'border-gray-900 shadow-md'
                  : 'border-gray-100'
              }`}
            >
              {plan.highlight && (
                <span className="text-xs bg-gray-900 text-white px-2 py-0.5 rounded-full self-start mb-3 font-medium">
                  Most popular
                </span>
              )}
              <h2 className="text-lg font-semibold text-gray-900">{plan.name}</h2>
              <p className="text-2xl font-bold text-gray-900 mt-1">{plan.price}</p>
              <p className="text-xs text-gray-400 mb-5">{plan.note}</p>
              <ul className="space-y-2 flex-1 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="text-sm text-gray-600 flex gap-2">
                    <span className="text-green-500 flex-shrink-0">✓</span> {f}
                  </li>
                ))}
              </ul>
              {!BILLING_ENABLED && plan.name !== 'Free' ? (
                <span className="text-center py-2.5 rounded-lg text-sm font-medium border border-gray-200 text-gray-400 cursor-not-allowed">
                  Not available yet
                </span>
              ) : (
                <Link
                  href={hrefFor(plan)}
                  className={`text-center py-2.5 rounded-lg text-sm font-medium transition ${
                    plan.highlight
                      ? 'bg-gray-900 text-white hover:bg-gray-700'
                      : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {plan.cta}
                </Link>
              )}
            </div>
          ))}
        </div>

        {BILLING_ENABLED && (
          <>
            <p className="text-center text-xs text-gray-400 mt-8">
              Prices are in USD. The 4% Dodo fee is included in the prices above — no hidden charges.
            </p>
            <p className="text-center text-sm text-gray-500 mt-3">
              <strong className="text-gray-700">On Solo?</strong> Upgrade to Pro within your first 5 days for just the
              $20 difference. After 5 days, upgrading is the full $39/mo.
            </p>
          </>
        )}

        <div className={`mt-12 rounded-2xl border p-6 text-center ${
          BILLING_ENABLED ? 'border-gray-100 bg-gray-50' : 'border-gray-900 bg-gray-50 shadow-md'
        }`}>
          <h2 className="text-base font-semibold text-gray-900">
            {BILLING_ENABLED ? 'Just want to support the project?' : 'Support Cadence today'}
          </h2>
          <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
            Cadence is built and maintained by one indie developer. Sponsor any amount to help
            keep it running and improving.
          </p>
          <Link
            href="/sponsor"
            className="inline-block mt-4 text-sm bg-gray-900 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-gray-700 transition"
          >
            ♥ Sponsor Cadence
          </Link>
        </div>
      </div>
    </div>
  );
}
