'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SPONSOR_URL } from '@/lib/flags';

const PRESETS = [5, 10, 25, 50];

export default function SponsorPage() {
  const [amount, setAmount] = useState<number | ''>(10);
  const sponsorBase = SPONSOR_URL;

  function handleSponsor() {
    if (!sponsorBase) return;
    const amt = typeof amount === 'number' && amount > 0 ? amount : '';
    const url = amt
      ? `${sponsorBase}${sponsorBase.includes('?') ? '&' : '?'}amount=${amt}`
      : sponsorBase;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="min-h-screen bg-white px-4 py-20">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-semibold text-gray-900">Sponsor Cadence</h1>
          <p className="text-gray-500 mt-3 text-sm leading-relaxed">
            Cadence is built and maintained by one person. If it saves you time on your
            investor updates, you can chip in any amount to help cover servers, email costs,
            and continued development. Every bit genuinely helps. 🙏
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 shadow-sm p-6">
          <p className="text-sm font-medium text-gray-700 mb-3">Choose an amount (USD)</p>

          <div className="grid grid-cols-4 gap-2 mb-4">
            {PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => setAmount(p)}
                className={`py-2 rounded-lg text-sm font-medium border transition ${
                  amount === p
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                ${p}
              </button>
            ))}
          </div>

          <div className="mb-5">
            <label className="block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wide">
              Or enter a custom amount
            </label>
            <div className="flex items-center border border-gray-200 rounded-lg px-3 focus-within:ring-2 focus-within:ring-gray-900">
              <span className="text-gray-400 text-sm">$</span>
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)))}
                className="w-full px-2 py-2 text-sm focus:outline-none"
                placeholder="Any amount"
              />
            </div>
          </div>

          {sponsorBase ? (
            <button
              onClick={handleSponsor}
              className="w-full bg-gray-900 text-white py-3 rounded-xl text-sm font-medium hover:bg-gray-700 transition"
            >
              Sponsor{typeof amount === 'number' && amount > 0 ? ` $${amount}` : ''}
            </button>
          ) : (
            <div className="text-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-xl py-3">
              Sponsorship link coming soon.
            </div>
          )}

          <p className="text-center text-xs text-gray-400 mt-4">
            One-time contribution · Not a subscription · Thank you for your support
          </p>
        </div>

        <div className="text-center mt-8">
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-900">
            ← Back to Cadence
          </Link>
        </div>
      </div>
    </div>
  );
}
