import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getUserWorkspaces, primaryWorkspaceId } from '@/lib/workspace';
import { db, recipients } from '@/lib/db';
import { inArray } from 'drizzle-orm';
import RecipientManager from './recipient-manager';

export default async function RecipientsPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const [workspaceList, list] = await Promise.all([
    getUserWorkspaces(userId),
    db.query.recipients.findMany({
      where: inArray(recipients.workspaceId, primaryWorkspaceId(userId)),
      orderBy: (r, { asc }) => [asc(r.email)],
    }),
  ]);

  if (workspaceList.length === 0) redirect('/onboarding');

  const ws = workspaceList[0];

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <h1 className="text-2xl font-semibold text-gray-900 mb-2">Recipients</h1>
      <p className="text-sm text-gray-500 mb-8">
        Your investor list. Everyone here receives your monthly update.
      </p>
      <RecipientManager workspaceId={ws.id} initialRecipients={list} />
    </div>
  );
}
