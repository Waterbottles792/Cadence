'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UpgradeButton({ price }: { price: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function upgrade() {
    setLoading(true);
    setError('');
    const res = await fetch('/api/upgrade', { method: 'POST' });
    if (!res.ok) {
      setLoading(false);
      setError((await res.text().catch(() => '')) || 'Upgrade failed. Please try again.');
      return;
    }
    const { checkoutUrl } = await res.json();
    if (checkoutUrl) {
      window.location.href = checkoutUrl; // extra payment needed
    } else {
      // Charged on the existing card; webhook flips the plan.
      router.push('/checkout/success');
    }
  }

  return (
    <div>
      <button
        onClick={upgrade}
        disabled={loading}
        className="w-full bg-gray-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
      >
        {loading ? 'Upgrading…' : `Upgrade to Pro — $${price}`}
      </button>
      {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
    </div>
  );
}
