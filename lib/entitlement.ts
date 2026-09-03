import { auth } from '@clerk/nextjs/server';
import { db, subscriptions } from './db';
import { eq } from 'drizzle-orm';

export type Entitlement = {
  active: boolean;
  plan: string | null;
  reason?: string;
};

export async function getEntitlement(): Promise<Entitlement> {
  const { userId } = await auth();
  if (!userId) return { active: false, plan: null, reason: 'unauthenticated' };

  // Local-dev bypass: set DEV_BYPASS_PAYWALL=true in .env.local to test paid
  // features without a real subscription. Hard-guarded to non-production so it
  // can never accidentally unlock a deployed app.
  if (process.env.NODE_ENV !== 'production' && process.env.DEV_BYPASS_PAYWALL === 'true') {
    return { active: true, plan: 'pro' };
  }

  const sub = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.clerkUserId, userId),
  });

  if (!sub) return { active: false, plan: null, reason: 'no_subscription' };

  const withinPeriod = sub.currentPeriodEnd && sub.currentPeriodEnd > new Date();

  const active =
    sub.status === 'active' ||
    sub.status === 'trialing' ||
    (sub.status === 'cancelled' && !!withinPeriod) ||
    (sub.status === 'past_due' && !!withinPeriod); // grace on failed payment

  return { active, plan: sub.plan, reason: active ? undefined : sub.status ?? 'unknown' };
}

export async function requirePaid(): Promise<Entitlement> {
  const e = await getEntitlement();
  if (!e.active) throw new Error('PAYWALL');
  return e;
}
