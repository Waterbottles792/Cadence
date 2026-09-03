'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Update = {
  id: string;
  status: string | null;
  bodyHtml: string | null;
  subject: string | null;
};

export default function UpdateEditor({ update }: { update: Update }) {
  const router = useRouter();
  const [body, setBody] = useState(update.bodyHtml ?? '');
  const [subject, setSubject] = useState(update.subject ?? '');
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(update.status === 'sent');

  async function handleSave() {
    setSaving(true);
    await fetch(`/api/updates/${update.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bodyHtml: body, subject }),
    });
    setSaving(false);
  }

  async function handleSend() {
    if (!confirm('Send this update to your investor list?')) return;
    setSending(true);

    const res = await fetch(`/api/updates/${update.id}/send`, { method: 'POST' });
    if (!res.ok) {
      alert('Send failed. Try again.');
      setSending(false);
      return;
    }

    setSent(true);
    setSending(false);
    router.refresh();
  }

  if (sent) {
    return (
      <div className="bg-green-50 border border-green-100 rounded-xl p-8 text-center">
        <p className="text-green-700 font-medium">Update sent!</p>
        <p className="text-sm text-gray-500 mt-1">
          Check back in a few hours to see open rates.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <label className="block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wide">
          Subject line
        </label>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Acme — October 2026 Update"
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
        />
      </div>

      <div className="mb-4">
        <label className="block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wide">
          Email body
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={20}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gray-900 resize-y"
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save draft'}
        </button>
        <button
          onClick={handleSend}
          disabled={sending}
          className="ml-auto bg-gray-900 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
        >
          {sending ? 'Sending…' : 'Send to investors'}
        </button>
      </div>
    </div>
  );
}
