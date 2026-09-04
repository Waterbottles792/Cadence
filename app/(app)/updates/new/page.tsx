import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getUserWorkspaces } from '@/lib/workspace';
import { getLatestPeriodMetrics } from '@/lib/metrics';
import NewUpdateForm from './new-update-form';

export default async function NewUpdatePage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const workspaceList = await getUserWorkspaces(userId);
  if (workspaceList.length === 0) redirect('/onboarding');
  const ws = workspaceList[0];

  // Merge all metric sources (manual + stripe) per period; newest two periods.
  const periodsMetrics = await getLatestPeriodMetrics(ws.id, 2);
  const current = periodsMetrics[0]?.metrics ?? {};
  const hasPreviousMetrics = periodsMetrics.length > 1;

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <h1 className="text-2xl font-semibold text-gray-900 mb-2">New update</h1>
      <p className="text-sm text-gray-500 mb-8">
        Fill in the context, then generate your draft. Edit freely before sending.
      </p>
      <NewUpdateForm
        workspaceId={ws.id}
        currentMetrics={current}
        hasPreviousMetrics={hasPreviousMetrics}
      />
    </div>
  );
}
