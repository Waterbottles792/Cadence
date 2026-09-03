import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getUserWorkspaces } from '@/lib/workspace';
import UserMenu from '@/components/user-menu';
import Link from 'next/link';

export default async function SettingsPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const workspaceList = await getUserWorkspaces();
  if (workspaceList.length === 0) redirect('/onboarding');

  const ws = workspaceList[0];

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <h1 className="text-2xl font-semibold text-gray-900 mb-8">Settings</h1>

      <div className="space-y-6">
        <section className="bg-white rounded-xl border border-gray-100 p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Workspace</h2>
          <dl className="space-y-3">
            <div className="flex justify-between text-sm">
              <dt className="text-gray-500">Company</dt>
              <dd className="text-gray-900 font-medium">{ws.name}</dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-gray-500">Stage</dt>
              <dd className="text-gray-900">{ws.stage}</dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-gray-500">Send day</dt>
              <dd className="text-gray-900">Day {ws.sendDay} of each month</dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-gray-500">Timezone</dt>
              <dd className="text-gray-900">{ws.timezone}</dd>
            </div>
          </dl>
        </section>

        <section className="bg-white rounded-xl border border-gray-100 p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Account</h2>
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Manage your Clerk profile, email, and password.</p>
            <UserMenu />
          </div>
        </section>

        <section className="bg-white rounded-xl border border-gray-100 p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-1">Subscription</h2>
          <p className="text-sm text-gray-500 mb-4">Manage or cancel your Dodo Payments subscription.</p>
          <Link
            href="/api/portal"
            className="inline-block text-sm bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition"
          >
            Manage billing
          </Link>
        </section>
      </div>
    </div>
  );
}
