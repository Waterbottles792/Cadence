'use client';

import { useState } from 'react';

type Recipient = { id: string; email: string; name: string | null; unsubscribed: boolean | null };

export default function RecipientManager({
  workspaceId,
  initialRecipients,
}: {
  workspaceId: string;
  initialRecipients: Recipient[];
}) {
  const [recipients, setRecipients] = useState<Recipient[]>(initialRecipients);
  const [raw, setRaw] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleAdd() {
    setLoading(true);
    setError('');

    const emails = raw
      .split(/[\n,]+/)
      .map((e) => e.trim())
      .filter((e) => e.includes('@'));

    if (emails.length === 0) {
      setError('No valid emails found.');
      setLoading(false);
      return;
    }

    const res = await fetch('/api/recipients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, emails }),
    });

    if (!res.ok) {
      setError('Failed to add recipients. Try again.');
      setLoading(false);
      return;
    }

    const added: Recipient[] = await res.json();
    setRecipients((prev) => {
      const existing = new Set(prev.map((r) => r.email));
      return [...prev, ...added.filter((r) => !existing.has(r.email))];
    });
    setRaw('');
    setLoading(false);
  }

  async function handleRemove(id: string) {
    await fetch(`/api/recipients/${id}`, { method: 'DELETE' });
    setRecipients((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div>
      {/* Add form */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Add recipients
        </label>
        <textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          rows={3}
          placeholder="investor@vc.com, another@fund.io&#10;Or paste a comma/newline separated list"
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
        />
        {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
        <div className="mt-3 flex justify-end">
          <button
            onClick={handleAdd}
            disabled={loading || !raw.trim()}
            className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
          >
            {loading ? 'Adding…' : 'Add'}
          </button>
        </div>
      </div>

      {/* List */}
      {recipients.length === 0 ? (
        <p className="text-sm text-gray-400">No recipients yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100 overflow-hidden">
          {recipients.map((r) => (
            <li key={r.id} className="flex items-center justify-between px-5 py-3">
              <div>
                <p className="text-sm text-gray-800">{r.email}</p>
                {r.unsubscribed && (
                  <p className="text-xs text-gray-400">Unsubscribed</p>
                )}
              </div>
              <button
                onClick={() => handleRemove(r.id)}
                className="text-xs text-gray-300 hover:text-red-400 transition"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
