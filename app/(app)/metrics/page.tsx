import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getUserWorkspaces } from '@/lib/workspace';
import ManualMetricForm from './manual-metric-form';

export default async function MetricsPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const workspaces = await getUserWorkspaces(userId);
  if (workspaces.length === 0) redirect('/onboarding');

  const ws = workspaces[0];

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <h1 className="text-2xl font-semibold text-gray-900 mb-2">Metrics</h1>
      <p className="text-sm text-gray-500 mb-8">
        Log this month's key numbers. These flow directly into your update draft.
      </p>

      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Manual entry</h2>
        <ManualMetricForm workspaceId={ws.id} />
      </div>
    </div>
  );
}
