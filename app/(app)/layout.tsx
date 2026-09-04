import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AppShell from '@/components/app-shell';
import { getWorkspaceContext } from '@/lib/workspace';
import { getEntitlement, workspaceLimit } from '@/lib/entitlement';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const [{ list, active }, entitlement] = await Promise.all([
    getWorkspaceContext(userId),
    getEntitlement(),
  ]);

  const plan =
    entitlement.plan === 'pro' ? 'Pro' : entitlement.plan === 'solo' ? 'Solo' : 'Free';
  const canAdd = list.length < workspaceLimit(entitlement);

  return (
    <AppShell
      workspaces={list.map((w) => ({ id: w.id, name: w.name }))}
      activeId={active?.id ?? null}
      canAdd={canAdd}
      plan={plan}
    >
      {children}
    </AppShell>
  );
}
