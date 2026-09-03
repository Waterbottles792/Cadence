'use client';

import { useState } from 'react';

type Metric = { name: string; value: string; unit: string };

export default function ManualMetricForm({ workspaceId }: { workspaceId: string }) {
  const [metrics, setMetrics] = useState<Metric[]>([
    { name: 'MRR', value: '', unit: 'USD' },
    { name: 'Active users', value: '', unit: '' },
    { name: 'Runway (months)', value: '', unit: 'months' },
  ]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function updateMetric(i: number, field: keyof Metric, val: string) {
    setMetrics((prev) => prev.map((m, idx) => (idx === i ? { ...m, [field]: val } : m)));
  }

  function addRow() {
    setMetrics((prev) => [...prev, { name: '', value: '', unit: '' }]);
  }

  function removeRow(i: number) {
    setMetrics((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function handleSave() {
    setSaving(true);
    setSaved(false);

    const payload: Record<string, unknown> = {};
    for (const m of metrics) {
      if (m.name && m.value) {
        payload[m.name] = { value: parseFloat(m.value), unit: m.unit };
      }
    }

    const period = new Date();
    period.setDate(1);
    const periodStr = period.toISOString().split('T')[0];

    await fetch('/api/metrics/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, period: periodStr, metrics: payload }),
    });

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div>
      <div className="space-y-3 mb-4">
        {metrics.map((m, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input
              type="text"
              placeholder="Metric name"
              value={m.name}
              onChange={(e) => updateMetric(i, 'name', e.target.value)}
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
            />
            <input
              type="number"
              placeholder="Value"
              value={m.value}
              onChange={(e) => updateMetric(i, 'value', e.target.value)}
              className="w-32 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
            />
            <input
              type="text"
              placeholder="Unit"
              value={m.unit}
              onChange={(e) => updateMetric(i, 'unit', e.target.value)}
              className="w-24 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
            />
            <button
              onClick={() => removeRow(i)}
              className="text-gray-300 hover:text-red-400 transition text-lg leading-none"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={addRow}
          className="text-sm text-gray-500 hover:text-gray-900 transition"
        >
          + Add metric
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="ml-auto bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-gray-700 transition disabled:opacity-50"
        >
          {saving ? 'Saving…' : saved ? 'Saved!' : 'Save metrics'}
        </button>
      </div>
    </div>
  );
}
