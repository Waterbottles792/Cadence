import { auth } from '@clerk/nextjs/server';
import { redirect, notFound } from 'next/navigation';
import { db, updates, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { getUserWorkspaces } from '@/lib/workspace';
import UpdateEditor from './update-editor';

export default async function UpdatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const workspaceList = await getUserWorkspaces();
  if (workspaceList.length === 0) redirect('/onboarding');

  const wsIds = workspaceList.map((w) => w.id);

  const update = await db.query.updates.findFirst({
    where: eq(updates.id, id),
  });

  if (!update || !wsIds.includes(update.workspaceId)) notFound();

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {update.period} update
          </h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {update.status === 'sent'
              ? `Sent ${update.sentAt?.toLocaleDateString()}`
              : 'Draft'}
          </p>
        </div>
      </div>
      <UpdateEditor update={update} />
    </div>
  );
}
