import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getUserWorkspaces, primaryWorkspaceId } from '@/lib/workspace';
import { db, updates } from '@/lib/db';
import { inArray, desc } from 'drizzle-orm';
import Link from 'next/link';

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  // Fetch the workspace and its updates concurrently — the updates query keys
  // off a subquery for the user's workspace, so it doesn't wait on the first.
  const [workspaceList, recentUpdates] = await Promise.all([
    getUserWorkspaces(userId),
    db.query.updates.findMany({
      where: inArray(updates.workspaceId, primaryWorkspaceId(userId)),
      orderBy: [desc(updates.period)],
      limit: 6,
    }),
  ]);

  if (workspaceList.length === 0) redirect('/onboarding');

  const ws = workspaceList[0];

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">{ws.name}</h1>
        <p className="text-sm text-gray-500 mt-1">
          Updates go out on day {ws.sendDay} of each month &middot; {ws.timezone}
        </p>
      </div>

      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-base font-medium text-gray-700">Updates</h2>
        <Link
          href="/updates/new"
          className="text-sm bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition"
        >
          New update
        </Link>
      </div>

      {recentUpdates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 p-10 text-center">
          <p className="text-gray-500 text-sm">No updates yet.</p>
          <p className="text-gray-400 text-xs mt-1">
            Your first draft will be generated automatically on day {ws.sendDay}.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100 overflow-hidden">
          {recentUpdates.map((u) => (
            <li key={u.id}>
              <Link
                href={`/updates/${u.id}`}
                className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition"
              >
                <div>
                  <p className="text-sm font-medium text-gray-800">{u.period}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {u.status === 'sent' ? `Sent ${u.sentAt?.toLocaleDateString()}` : 'Draft'}
                  </p>
                </div>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    u.status === 'sent'
                      ? 'bg-green-50 text-green-700'
                      : 'bg-yellow-50 text-yellow-700'
                  }`}
                >
                  {u.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
