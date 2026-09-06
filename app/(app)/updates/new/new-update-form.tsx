'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NewUpdateForm({
  workspaceId,
  currentMetrics,
  hasPreviousMetrics,
}: {
  workspaceId: string;
  currentMetrics: Record<string, { value: number; unit?: string }>;
  hasPreviousMetrics: boolean;
}) {
  const router = useRouter();
  const [inputs, setInputs] = useState({ wins: '', challenges: '', asks: '' });
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const hasMetrics = Object.keys(currentMetrics).length > 0;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError('');

    // Local date parts (avoid toISOString UTC shift in +offset timezones).
    const now = new Date();
    const periodStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

    const res = await fetch('/api/updates/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, period: periodStr, founderInputs: inputs }),
    });

    if (!res.ok) {
      const msg = await res.text();
      setError(
        msg === 'PAYWALL'
          ? 'Upgrade to generate updates.'
          : res.status === 429
            ? msg || 'Please wait a few seconds before generating again.'
            : 'Generation failed. Try again.',
      );
      setGenerating(false);
      return;
    }

    const { updateId } = await res.json();
    router.push(`/updates/${updateId}`);
  }

  return (
    <form onSubmit={handleGenerate} className="space-y-5">
      {!hasMetrics && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-sm text-yellow-800">
          No metrics logged for this month yet.{' '}
          <a href="/metrics" className="underline font-medium">Add them now</a> for a better draft.
        </div>
      )}

      {!hasPreviousMetrics && hasMetrics && (
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-700">
          First update — no month-over-month deltas yet. They'll appear next month.
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Wins this month
        </label>
        <textarea
          value={inputs.wins}
          onChange={(e) => setInputs({ ...inputs, wins: e.target.value })}
          rows={3}
          placeholder="Closed 3 enterprise pilots. Hired VP of Sales."
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Challenges / lowlights
        </label>
        <textarea
          value={inputs.challenges}
          onChange={(e) => setInputs({ ...inputs, challenges: e.target.value })}
          rows={3}
          placeholder="Churn ticked up 2%. Onboarding flow still too slow."
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Asks
        </label>
        <textarea
          value={inputs.asks}
          onChange={(e) => setInputs({ ...inputs, asks: e.target.value })}
          rows={2}
          placeholder="Intros to enterprise fintech buyers. Know any good B2B growth leads?"
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={generating}
        className="w-full bg-gray-900 text-white py-3 rounded-xl text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
      >
        {generating ? 'Generating draft…' : 'Generate draft'}
      </button>
    </form>
  );
}
