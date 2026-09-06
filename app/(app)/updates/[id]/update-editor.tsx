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
  const [showSource, setShowSource] = useState(false);
  // What the rich editor renders. Only changes on (re)mount so typing in it
  // doesn't reset the cursor. Bump editorKey to reload it with new HTML.
  const [editorInitial, setEditorInitial] = useState(update.bodyHtml ?? '');
  const [editorKey, setEditorKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(update.status === 'sent');
  const [sendError, setSendError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  async function handleRegenerate() {
    setRegenerating(true);
    setSendError('');
    const res = await fetch(`/api/updates/${update.id}/regenerate`, { method: 'POST' });
    setRegenerating(false);
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      setSendError(
        msg === 'PAYWALL'
          ? 'Upgrade to regenerate.'
          : res.status === 429
            ? msg || 'Please wait a few seconds before regenerating.'
            : 'Regeneration failed. Try again.',
      );
      return;
    }
    const { bodyHtml } = await res.json();
    setBody(bodyHtml);
    setEditorInitial(bodyHtml);
    setEditorKey((k) => k + 1);
  }

  async function handleSave() {
    setSaving(true);
    await fetch(`/api/updates/${update.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bodyHtml: body, subject }),
    });
    setSaving(false);
  }

  function toggleView() {
    // Leaving source view → reload the rich editor with the edited HTML.
    if (showSource) {
      setEditorInitial(body);
      setEditorKey((k) => k + 1);
    }
    setShowSource((s) => !s);
  }

  async function handleSend() {
    setConfirming(false);
    setSending(true);
    setSendError('');

    // Persist any edits before sending.
    await fetch(`/api/updates/${update.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bodyHtml: body, subject }),
    });

    const res = await fetch(`/api/updates/${update.id}/send`, { method: 'POST' });
    if (!res.ok) {
      const text = await res.clone().text().catch(() => '');
      if (res.status === 402 && text === 'FREE_SEND_LIMIT') {
        setSendError('You’ve used your 1 free send. Upgrade to send more updates.');
        setSending(false);
        return;
      }
      if (res.status === 402) {
        setSendError('Upgrade to send updates to your investors.');
        setSending(false);
        return;
      }
      const info = await res.json().catch(() => null);
      const detail = info?.details?.join('; ') || info?.error || 'Send failed. Try again.';
      setSendError(detail);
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
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide">
            Email body
          </label>
          <button
            type="button"
            onClick={toggleView}
            className="text-xs text-gray-400 hover:text-gray-700 transition"
          >
            {showSource ? '← Back to formatted view' : 'Edit HTML source'}
          </button>
        </div>

        {showSource ? (
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={20}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gray-900 resize-y"
          />
        ) : (
          <div
            key={editorKey}
            contentEditable
            suppressContentEditableWarning
            onInput={(e) => setBody((e.currentTarget as HTMLDivElement).innerHTML)}
            dangerouslySetInnerHTML={{ __html: editorInitial }}
            className="min-h-[420px] w-full border border-gray-200 rounded-lg px-5 py-4 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 overflow-y-auto"
          />
        )}
        <p className="text-xs text-gray-400 mt-1">
          This is exactly how the email will look. Click anywhere to edit the text.
        </p>
      </div>

      {sendError && (
        <p className="text-sm text-red-600 mb-3">{sendError}</p>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save draft'}
        </button>
        <button
          onClick={handleRegenerate}
          disabled={regenerating}
          title="Rewrite this draft from your metrics and inputs"
          className="px-5 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
        >
          {regenerating ? 'Regenerating…' : '↻ Regenerate'}
        </button>
        <button
          onClick={() => setConfirming(true)}
          disabled={sending}
          className="ml-auto bg-gray-900 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
        >
          {sending ? 'Sending…' : 'Send to investors'}
        </button>
      </div>

      {confirming && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm px-4"
          onClick={() => setConfirming(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-gray-100 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-gray-900">Send this update?</h3>
            <p className="text-sm text-gray-500 mt-2">
              This will email the update to everyone on your investor list. You can&apos;t unsend it.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setConfirming(false)}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSend}
                disabled={sending}
                className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
              >
                {sending ? 'Sending…' : 'Send now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
