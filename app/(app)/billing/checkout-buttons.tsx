'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BILLING_ENABLED } from '@/lib/flags';

const PLANS = [
  {
    id: 'solo',
    name: 'Solo',
    price: '$19/mo',
    features: ['1 workspace', 'All metric integrations', 'Unlimited recipients', 'Open rate tracking'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$39/mo',
    features: ['Unlimited workspaces', 'Custom sending domain', 'Update archive link', 'Priority support'],
  },
];

export default function CheckoutButtons() {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Paid checkout is off while Dodo isn't live — show plans as "coming soon" and
  // point people to sponsorship instead. Flip via NEXT_PUBLIC_BILLING_ENABLED.
  if (!BILLING_ENABLED) {
    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PLANS.map((plan) => (
            <div key={plan.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 opacity-75">
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">{plan.name}</h2>
                <span className="text-gray-900 font-medium">{plan.price}</span>
              </div>
              <ul className="space-y-2 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="text-sm text-gray-600 flex items-center gap-2">
                    <span className="text-green-500">✓</span> {f}
                  </li>
                ))}
              </ul>
              <button
                disabled
                className="w-full border border-gray-200 text-gray-400 py-2.5 rounded-lg text-sm font-medium cursor-not-allowed"
              >
                Not available yet
              </button>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-2xl border border-gray-900 bg-gray-50 p-6 text-center">
          <h3 className="text-base font-semibold text-gray-900">Paid plans are launching soon</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
            Want to support Cadence in the meantime? Sponsor any amount — it directly funds
            development.
          </p>
          <Link
            href="/sponsor"
            className="inline-block mt-4 text-sm bg-gray-900 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-gray-700 transition"
          >
            ♥ Sponsor Cadence
          </Link>
        </div>
      </>
    );
  }

  async function handleCheckout(planId: string) {
    setLoading(planId);
    setError('');
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: planId }),
    });
    if (!res.ok) {
      setLoading(null);
      const msg = await res.text().catch(() => '');
      setError(
        res.status === 503
          ? 'Billing isn’t set up yet. Add your Dodo Payments keys to enable checkout.'
          : msg || 'Something went wrong. Please try again.',
      );
      return;
    }
    const { checkoutUrl } = await res.json();
    window.location.href = checkoutUrl;
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PLANS.map((plan) => (
          <div key={plan.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">{plan.name}</h2>
              <span className="text-gray-900 font-medium">{plan.price}</span>
            </div>
            <ul className="space-y-2 mb-6">
              {plan.features.map((f) => (
                <li key={f} className="text-sm text-gray-600 flex items-center gap-2">
                  <span className="text-green-500">✓</span> {f}
                </li>
              ))}
            </ul>
            <button
              onClick={() => handleCheckout(plan.id)}
              disabled={loading === plan.id}
              className="w-full bg-gray-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
            >
              {loading === plan.id ? 'Loading…' : `Get ${plan.name}`}
            </button>
          </div>
        ))}
      </div>
      {error && <p className="text-center text-sm text-red-600 mt-6">{error}</p>}
    </>
  );
}
