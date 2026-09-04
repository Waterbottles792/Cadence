import { auth } from '@clerk/nextjs/server';
import { db, subscriptions, members } from './db';
import { eq } from 'drizzle-orm';

// Launch promo tiers (by signup order):
export const FREE_SEATS = 10;      // first 10 users: free (send 1 update)
export const DISCOUNT_SEATS = 50;  // users 11–50: eligible for 50% off
export const FREE_SEND_LIMIT = 1;  // sends allowed on the free early-adopter tier

export type Entitlement = {
  active: boolean;          // may use paid features (generate)
  plan: string | null;      // 'solo' | 'pro' | 'early' | null
  earlyAdopter: boolean;    // free launch tier (send-capped)
  discountEligible: boolean; // in the 50%-off window
  rank: number | null;      // signup order
  reason?: string;
};

// Assigns/returns the user's signup rank. First caller gets the lowest seq.
async function ensureRank(userId: string): Promise<number> {
  await db.insert(members).values({ clerkUserId: userId }).onConflictDoNothing();
  const m = await db.query.members.findFirst({ where: eq(members.clerkUserId, userId) });
  return m?.seq ?? Number.MAX_SAFE_INTEGER;
}

export async function getEntitlement(): Promise<Entitlement> {
  const { userId } = await auth();
  if (!userId) {
    return { active: false, plan: null, earlyAdopter: false, discountEligible: false, rank: null, reason: 'unauthenticated' };
  }

  const rank = await ensureRank(userId);
  const discountEligible = rank > FREE_SEATS && rank <= DISCOUNT_SEATS;

  // Local-dev bypass: unlock paid features without a subscription. Non-prod only.
  if (process.env.NODE_ENV !== 'production' && process.env.DEV_BYPASS_PAYWALL === 'true') {
    return { active: true, plan: 'pro', earlyAdopter: false, discountEligible, rank };
  }

  const sub = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.clerkUserId, userId),
  });

  const withinPeriod = sub?.currentPeriodEnd && sub.currentPeriodEnd > new Date();
  const paidActive =
    !!sub &&
    (sub.status === 'active' ||
      sub.status === 'trialing' ||
      (sub.status === 'cancelled' && !!withinPeriod) ||
      (sub.status === 'past_due' && !!withinPeriod));

  if (paidActive) {
    return { active: true, plan: sub!.plan, earlyAdopter: false, discountEligible, rank };
  }

  // Not paid — first FREE_SEATS users get the free early-adopter tier.
  if (rank <= FREE_SEATS) {
    return { active: true, plan: 'early', earlyAdopter: true, discountEligible: false, rank };
  }

  return { active: false, plan: null, earlyAdopter: false, discountEligible, rank, reason: sub?.status ?? 'no_subscription' };
}

// Max workspaces by plan. Free/early/solo = 1; pro = unlimited.
export function workspaceLimit(e: Entitlement): number {
  return e.plan === 'pro' ? Infinity : 1;
}

export async function requirePaid(): Promise<Entitlement> {
  const e = await getEntitlement();
  if (!e.active) throw new Error('PAYWALL');
  return e;
}
