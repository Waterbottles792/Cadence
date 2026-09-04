'use client';

import { useState } from 'react';

type Metric = { name: string; value: string; unit: string };
type MetricMap = Record<string, { value: number; unit?: string }>;

const DEFAULT_ROWS: Metric[] = [
  { name: 'MRR', value: '', unit: 'USD' },
  { name: 'Active users', value: '', unit: '' },
  { name: 'Runway (months)', value: '', unit: 'months' },
];

function buildInitialRows(saved: MetricMap | null, previous: MetricMap | null): Metric[] {
  const savedMap = saved ?? {};
  const prevMap = previous ?? {};
  // Keep row order stable: saved metrics first, then any extra ones from last month.
  const names = Array.from(new Set([...Object.keys(savedMap), ...Object.keys(prevMap)]));
  if (names.length === 0) return DEFAULT_ROWS;
  return names.map((name) => ({
    name,
    value: savedMap[name] ? String(savedMap[name].value) : '',
    unit: savedMap[name]?.unit ?? prevMap[name]?.unit ?? '',
  }));
}

export default function ManualMetricForm({
  workspaceId,
  savedMetrics = null,
  previousMetrics = null,
  previousLabel = null,
}: {
  workspaceId: string;
  savedMetrics?: MetricMap | null;
  previousMetrics?: MetricMap | null;
  previousLabel?: string | null;
}) {
  const [metrics, setMetrics] = useState<Metric[]>(() =>
    buildInitialRows(savedMetrics, previousMetrics),
  );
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
      if (m.name && m.value !== '') {
        payload[m.name] = { value: parseFloat(m.value), unit: m.unit };
      }
    }

    // Use local date parts (not toISOString, which shifts to UTC and can roll
    // back a day/month in +offset timezones) so the period is always YYYY-MM-01.
    const now = new Date();
    const periodStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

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
        {metrics.map((m, i) => {
          const prev = previousMetrics?.[m.name];
          return (
            <div key={i}>
              <div className="flex gap-2 items-center">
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
                  aria-label="Remove metric"
                >
                  ×
                </button>
              </div>
              {prev !== undefined && (
                <p className="text-xs text-gray-400 mt-1 ml-1">
                  {previousLabel ?? 'Last month'}: {prev.value.toLocaleString()}
                  {prev.unit ? ` ${prev.unit}` : ''}
                </p>
              )}
            </div>
          );
        })}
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
