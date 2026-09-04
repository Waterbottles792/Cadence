'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function StripeConnect({
  workspaceId,
  connected,
  lastSyncedAt,
  notice = null,
}: {
  workspaceId: string;
  connected: boolean;
  lastSyncedAt: string | null;
  notice?: 'connected' | 'error' | null;
}) {
  const router = useRouter();
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState<'connect' | 'sync' | 'disconnect' | null>(null);
  const [error, setError] = useState('');
  const [syncResult, setSyncResult] = useState<Record<string, { value: number; unit?: string }> | null>(null);

  async function connect() {
    setBusy('connect');
    setError('');
    const res = await fetch('/api/integrations/stripe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, apiKey }),
    });
    setBusy(null);
    if (!res.ok) {
      setError((await res.text().catch(() => '')) || 'Could not connect Stripe.');
      return;
    }
    setApiKey('');
    router.refresh();
  }

  async function sync() {
    setBusy('sync');
    setError('');
    setSyncResult(null);
    const res = await fetch('/api/integrations/stripe/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
    setBusy(null);
    if (!res.ok) {
      setError((await res.text().catch(() => '')) || 'Sync failed.');
      return;
    }
    const { metrics } = await res.json();
    setSyncResult(metrics);
    router.refresh();
  }

  async function disconnect() {
    setBusy('disconnect');
    setError('');
    await fetch(`/api/integrations/stripe?workspaceId=${workspaceId}`, { method: 'DELETE' });
    setBusy(null);
    router.refresh();
  }

  if (connected) {
    return (
      <div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-sm text-gray-700">Connected</span>
            {lastSyncedAt && (
              <span className="text-xs text-gray-400">
                · last synced {new Date(lastSyncedAt).toLocaleString()}
              </span>
            )}
          </div>
          <button
            onClick={disconnect}
            disabled={busy !== null}
            className="text-xs text-gray-400 hover:text-red-500 transition disabled:opacity-50"
          >
            Disconnect
          </button>
        </div>

        <button
          onClick={sync}
          disabled={busy !== null}
          className="mt-4 bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
        >
          {busy === 'sync' ? 'Syncing…' : 'Sync now'}
        </button>

        {syncResult && (
          <div className="mt-4 text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
            Pulled from Stripe into this month:
            <ul className="mt-1 space-y-0.5">
              {Object.entries(syncResult).map(([k, v]) => (
                <li key={k} className="text-gray-800">
                  {k}: <span className="font-medium">{v.value.toLocaleString()}{v.unit ? ` ${v.unit}` : ''}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      {notice === 'error' && (
        <p className="text-sm text-red-600 mb-3">Couldn&apos;t connect Stripe. Please try again.</p>
      )}

      <a
        href={`/api/integrations/stripe/oauth?workspaceId=${workspaceId}`}
        className="inline-flex items-center justify-center w-full bg-[#635bff] text-white py-2.5 rounded-lg text-sm font-medium hover:bg-[#5249e0] transition"
      >
        Connect with Stripe
      </a>

      <p className="text-xs text-gray-400 mt-2 leading-relaxed">
        🔒 Cadence only ever <strong>reads</strong> your MRR and subscription counts — it never
        creates charges or changes anything in your account. Your data stays yours, and you can
        disconnect anytime.
      </p>

      <div className="flex items-center gap-3 my-4">
        <div className="flex-1 h-px bg-gray-100" />
        <span className="text-xs text-gray-400">or paste a key</span>
        <div className="flex-1 h-px bg-gray-100" />
      </div>

      <p className="text-sm text-gray-500 mb-3">
        Paste a <strong>read-only restricted key</strong> from Stripe. Cadence will pull your MRR
        and active subscription count into your metrics.
      </p>
      <div className="flex gap-2">
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="rk_live_… or rk_test_…"
          className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gray-900"
        />
        <button
          onClick={connect}
          disabled={busy !== null || !apiKey}
          className="bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
        >
          {busy === 'connect' ? 'Connecting…' : 'Connect'}
        </button>
      </div>
      {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
      <p className="text-xs text-gray-400 mt-2">
        Create one in Stripe → Developers → API keys → Create restricted key (read-only on
        Subscriptions & Customers). Your key is encrypted before storage.
      </p>
    </div>
  );
}
