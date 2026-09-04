import { db, metricSnapshots } from './db';
import { eq, desc } from 'drizzle-orm';

export type MetricMap = Record<string, { value: number; unit?: string }>;

// A period can hold snapshots from multiple sources (manual + stripe). This
// merges them into one metric map per period and returns the latest N distinct
// periods, newest first. Within a period, the most recently written snapshot
// wins on same-named metrics.
export async function getLatestPeriodMetrics(
  workspaceId: string,
  periods = 2,
): Promise<Array<{ period: string; metrics: MetricMap }>> {
  const rows = await db.query.metricSnapshots.findMany({
    where: eq(metricSnapshots.workspaceId, workspaceId),
    orderBy: [desc(metricSnapshots.period), desc(metricSnapshots.createdAt)],
  });

  const byPeriod = new Map<string, MetricMap>();
  const order: string[] = [];

  for (const r of rows) {
    const p = String(r.period);
    if (!byPeriod.has(p)) {
      byPeriod.set(p, {});
      order.push(p);
    }
    const merged = byPeriod.get(p)!;
    const m = (r.metrics as MetricMap) ?? {};
    // Rows are newest-first within a period, so keep the first value we see.
    for (const [k, v] of Object.entries(m)) {
      if (!(k in merged)) merged[k] = v;
    }
  }

  return order.slice(0, periods).map((p) => ({ period: p, metrics: byPeriod.get(p)! }));
}
