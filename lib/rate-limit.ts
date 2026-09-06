import { db, updates, workspaces } from '@/lib/db';
import { and, eq, inArray, isNotNull, desc } from 'drizzle-orm';

// Minimum gap between AI generations per user. A cheap cost-abuse guard: stops a
// logged-in user from button-mashing generate/regenerate and burning LLM
// credits. DB-backed (keyed on the most recent updates.generatedAt across the
// user's workspaces) so it holds across serverless instances without any extra
// infra — no in-memory state, no Redis.
export const GENERATION_COOLDOWN_MS = 15_000;

// Returns how many ms the caller must still wait before generating again, or 0
// if they may generate now.
export async function generationCooldownRemaining(userId: string): Promise<number> {
  const ws = await db.query.workspaces.findMany({
    where: eq(workspaces.clerkUserId, userId),
    columns: { id: true },
  });
  const ids = ws.map((w) => w.id);
  if (ids.length === 0) return 0;

  const recent = await db.query.updates.findFirst({
    where: and(inArray(updates.workspaceId, ids), isNotNull(updates.generatedAt)),
    orderBy: [desc(updates.generatedAt)],
    columns: { generatedAt: true },
  });
  if (!recent?.generatedAt) return 0;

  const elapsed = Date.now() - new Date(recent.generatedAt).getTime();
  return Math.max(0, GENERATION_COOLDOWN_MS - elapsed);
}
