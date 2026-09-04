import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getUserWorkspaces, primaryWorkspaceId } from '@/lib/workspace';
import { db, metricSnapshots } from '@/lib/db';
import { inArray, desc } from 'drizzle-orm';
import ManualMetricForm from './manual-metric-form';

type MetricMap = Record<string, { value: number; unit?: string }>;

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export default async function MetricsPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const [workspaces, snapshots] = await Promise.all([
    getUserWorkspaces(userId),
    db.query.metricSnapshots.findMany({
      where: inArray(metricSnapshots.workspaceId, primaryWorkspaceId(userId)),
      orderBy: [desc(metricSnapshots.period)],
      limit: 6,
    }),
  ]);

  if (workspaces.length === 0) redirect('/onboarding');
  const ws = workspaces[0];

  const period = currentPeriod();
  const savedThisPeriod = snapshots.find((s) => String(s.period) === period);
  const previous = snapshots.find((s) => String(s.period) !== period);

  const periodLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <h1 className="text-2xl font-semibold text-gray-900 mb-2">Metrics</h1>
      <p className="text-sm text-gray-500 mb-8">
        Log this month&apos;s key numbers. These flow directly into your update draft.
      </p>

      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700">
            {periodLabel}
          </h2>
          {savedThisPeriod && (
            <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full font-medium">
              Saved
            </span>
          )}
        </div>
        <ManualMetricForm
          workspaceId={ws.id}
          savedMetrics={(savedThisPeriod?.metrics as MetricMap) ?? null}
          previousMetrics={(previous?.metrics as MetricMap) ?? null}
          previousLabel={
            previous
              ? new Date(String(previous.period)).toLocaleDateString('en-US', { month: 'short' })
              : null
          }
        />
      </div>
    </div>
  );
}
