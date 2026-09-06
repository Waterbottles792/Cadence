import { db, deliveries, recipients } from '@/lib/db';
import { inArray, eq } from 'drizzle-orm';

export type UpdateStats = {
  sent: number;      // sends Resend accepted (have a resendId)
  delivered: number; // sent minus bounced — the open-rate denominator
  opened: number;    // recipients who opened at least once
  bounced: number;
  openRate: number;  // opened / delivered, 0..1 (0 when nothing delivered)
};

const emptyStats = (): UpdateStats => ({ sent: 0, delivered: 0, opened: 0, bounced: 0, openRate: 0 });

// Aggregate delivery outcomes per update. Returns a map keyed by update id so a
// list view can look up each row's stats in one query.
export async function getUpdateStats(updateIds: string[]): Promise<Map<string, UpdateStats>> {
  const map = new Map<string, UpdateStats>();
  if (updateIds.length === 0) return map;
  for (const id of updateIds) map.set(id, emptyStats());

  const rows = await db.query.deliveries.findMany({
    where: inArray(deliveries.updateId, updateIds),
    columns: { updateId: true, resendId: true, openedAt: true, bounced: true },
  });

  for (const d of rows) {
    const s = map.get(d.updateId);
    if (!s) continue;
    if (d.resendId) s.sent++;
    if (d.bounced) s.bounced++;
    else if (d.openedAt) s.opened++;
  }
  for (const s of map.values()) {
    s.delivered = Math.max(s.sent - s.bounced, 0);
    s.openRate = s.delivered > 0 ? s.opened / s.delivered : 0;
  }
  return map;
}

export type RecipientDelivery = {
  email: string;
  name: string | null;
  status: 'opened' | 'bounced' | 'delivered' | 'failed';
  openedAt: Date | null;
};

// Per-recipient breakdown for a single update's detail view.
export async function getDeliveryDetails(updateId: string): Promise<RecipientDelivery[]> {
  const rows = await db
    .select({
      email: recipients.email,
      name: recipients.name,
      resendId: deliveries.resendId,
      openedAt: deliveries.openedAt,
      bounced: deliveries.bounced,
    })
    .from(deliveries)
    .leftJoin(recipients, eq(deliveries.recipientId, recipients.id))
    .where(eq(deliveries.updateId, updateId));

  return rows.map((r) => ({
    email: r.email ?? '(unknown)',
    name: r.name,
    status: r.bounced ? 'bounced' : r.openedAt ? 'opened' : r.resendId ? 'delivered' : 'failed',
    openedAt: r.openedAt,
  }));
}

export function formatOpenRate(s: UpdateStats): string {
  if (s.delivered === 0) return '—';
  return `${Math.round(s.openRate * 100)}%`;
}
