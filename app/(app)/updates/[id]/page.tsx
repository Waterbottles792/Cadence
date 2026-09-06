import { auth } from '@clerk/nextjs/server';
import { redirect, notFound } from 'next/navigation';
import { db, updates, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { getUserWorkspaces } from '@/lib/workspace';
import { getUpdateStats, getDeliveryDetails, formatOpenRate } from '@/lib/deliveries';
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

  const isSent = update.status === 'sent';
  const stats = isSent ? (await getUpdateStats([update.id])).get(update.id)! : null;
  const deliveryRows = isSent ? await getDeliveryDetails(update.id) : [];

  const statusStyles: Record<string, string> = {
    opened: 'bg-green-50 text-green-700',
    delivered: 'bg-gray-100 text-gray-500',
    bounced: 'bg-red-50 text-red-700',
    failed: 'bg-red-50 text-red-700',
  };

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {update.period} update
          </h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {isSent ? `Sent ${update.sentAt?.toLocaleDateString()}` : 'Draft'}
          </p>
        </div>
      </div>

      {isSent && stats && (
        <div className="mb-8">
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="rounded-xl border border-gray-100 p-4">
              <p className="text-2xl font-semibold text-gray-900">{formatOpenRate(stats)}</p>
              <p className="text-xs text-gray-400 mt-0.5">Open rate</p>
            </div>
            <div className="rounded-xl border border-gray-100 p-4">
              <p className="text-2xl font-semibold text-gray-900">{stats.opened}<span className="text-base text-gray-400">/{stats.delivered}</span></p>
              <p className="text-xs text-gray-400 mt-0.5">Opened</p>
            </div>
            <div className="rounded-xl border border-gray-100 p-4">
              <p className="text-2xl font-semibold text-gray-900">{stats.bounced}</p>
              <p className="text-xs text-gray-400 mt-0.5">Bounced</p>
            </div>
          </div>

          {deliveryRows.length > 0 && (
            <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100 overflow-hidden">
              {deliveryRows.map((r, i) => (
                <li key={i} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm text-gray-800 truncate">{r.name || r.email}</p>
                    {r.name && <p className="text-xs text-gray-400 truncate">{r.email}</p>}
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyles[r.status]}`}>
                    {r.status}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="text-xs text-gray-400 mt-3">
            Opens are tracked via Resend and can take a few hours to register.
          </p>
        </div>
      )}

      <UpdateEditor update={update} />
    </div>
  );
}
