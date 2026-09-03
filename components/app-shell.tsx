import { UserButton } from '@clerk/nextjs';
import Link from 'next/link';

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/dashboard" className="text-sm font-semibold text-gray-900 tracking-tight">
            Cadence
          </Link>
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
            <UserButton />
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
