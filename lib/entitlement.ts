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
// Look up first and only INSERT for genuinely-new users: `serial` advances on
// every `ON CONFLICT DO NOTHING` even when the row already exists, so an
// unconditional insert here would burn a seq on every entitlement check and
// inflate the launch-promo counter far past the real signup count.
async function ensureRank(userId: string): Promise<number> {
  const existing = await db.query.members.findFirst({ where: eq(members.clerkUserId, userId) });
  if (existing) return existing.seq;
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

  // Local-dev plan simulation (non-prod only). Lets you preview any plan's UI
  // without a real subscription. DEV_PLAN takes precedence; DEV_BYPASS_PAYWALL=true
  // is the legacy "everything is Pro" shortcut. Set DEV_PLAN=solo to see the
  // Solo→Pro upgrade card, =free for the early-adopter tier, or unset both (or
  // DEV_PLAN=none) to fall through to the real subscription in the DB.
  if (process.env.NODE_ENV !== 'production') {
    const devPlan = process.env.DEV_PLAN ?? (process.env.DEV_BYPASS_PAYWALL === 'true' ? 'pro' : null);
    if (devPlan === 'pro' || devPlan === 'solo') {
      return { active: true, plan: devPlan, earlyAdopter: false, discountEligible, rank };
    }
    if (devPlan === 'free' || devPlan === 'early') {
      return { active: true, plan: 'early', earlyAdopter: true, discountEligible: false, rank };
    }
    // devPlan null / 'none' → fall through to the real subscription lookup below.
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
