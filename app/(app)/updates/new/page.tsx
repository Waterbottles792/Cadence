import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getUserWorkspaces } from '@/lib/workspace';
import { db, metricSnapshots } from '@/lib/db';
import { eq, desc } from 'drizzle-orm';
import NewUpdateForm from './new-update-form';

export default async function NewUpdatePage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const workspaceList = await getUserWorkspaces();
  if (workspaceList.length === 0) redirect('/onboarding');

  const ws = workspaceList[0];

  // Get latest two snapshots for delta computation
  const snapshots = await db.query.metricSnapshots.findMany({
    where: eq(metricSnapshots.workspaceId, ws.id),
    orderBy: [desc(metricSnapshots.period)],
    limit: 2,
  });

  const [current, previous] = snapshots;

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <h1 className="text-2xl font-semibold text-gray-900 mb-2">New update</h1>
      <p className="text-sm text-gray-500 mb-8">
        Fill in the context, then generate your draft. Edit freely before sending.
      </p>
      <NewUpdateForm
        workspaceId={ws.id}
        currentMetrics={(current?.metrics as Record<string, { value: number; unit?: string }>) ?? {}}
        hasPreviousMetrics={!!previous}
      />
    </div>
  );
}
