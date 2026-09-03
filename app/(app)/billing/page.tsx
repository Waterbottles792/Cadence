'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const PLANS = [
  {
    id: 'solo',
    name: 'Solo',
    price: '$19/mo',
    features: [
      '1 workspace',
      'All metric integrations',
      'Unlimited recipients',
      'Open rate tracking',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$39/mo',
    features: [
      '3 workspaces',
      'Custom sending domain',
      'Update archive link',
      'Priority support',
    ],
  },
];

export default function BillingPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState('');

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
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Choose a plan</h1>
          <p className="text-gray-500 text-sm mt-2">
            Your first draft is ready. Upgrade to send it to your investors.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6"
            >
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

        {error && (
          <p className="text-center text-sm text-red-600 mt-6">{error}</p>
        )}

        <p className="text-center text-xs text-gray-400 mt-6">
          Billed by Dodo Payments. Cancel anytime. No refunds on partial months.
        </p>
      </div>
    </div>
  );
}
