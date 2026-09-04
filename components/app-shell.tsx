import Link from 'next/link';
import UserMenu from './user-menu';
import WorkspaceSwitcher from './workspace-switcher';

type Ws = { id: string; name: string };

export default function AppShell({
  children,
  workspaces = [],
  activeId = null,
  canAdd = false,
  plan = 'Free',
}: {
  children: React.ReactNode;
  workspaces?: Ws[];
  activeId?: string | null;
  canAdd?: boolean;
  plan?: string;
}) {
  const planStyle =
    plan === 'Pro'
      ? 'bg-gray-900 text-white'
      : plan === 'Solo'
        ? 'bg-blue-50 text-blue-700'
        : 'bg-gray-100 text-gray-600';

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-sm font-semibold text-gray-900 tracking-tight">
              Cadence
            </Link>
            <span className="text-gray-200">/</span>
            <WorkspaceSwitcher workspaces={workspaces} activeId={activeId} canAdd={canAdd} />
          </div>
          <nav className="flex items-center gap-6">
            <Link href="/dashboard" className="text-sm text-gray-500 hover:text-gray-900 transition">
              Updates
            </Link>
            <Link href="/metrics" className="text-sm text-gray-500 hover:text-gray-900 transition">
              Metrics
            </Link>
            <Link href="/recipients" className="text-sm text-gray-500 hover:text-gray-900 transition">
              Recipients
            </Link>
            <Link href="/settings" className="text-sm text-gray-500 hover:text-gray-900 transition">
              Settings
            </Link>
            <Link
              href="/billing"
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${planStyle}`}
              title="Your plan"
            >
              {plan}
            </Link>
            <UserMenu />
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
