import { auth } from '@clerk/nextjs/server';
import { db, workspaces } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { getEntitlement, workspaceLimit } from '@/lib/entitlement';
import { ACTIVE_WS_COOKIE } from '@/lib/workspace';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const body = await req.json();
  const { name, stage, sendDay, timezone } = body;

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return new Response('Name required', { status: 400 });
  }

  const sendDayNum = parseInt(sendDay, 10);
  if (isNaN(sendDayNum) || sendDayNum < 1 || sendDayNum > 28) {
    return new Response('sendDay must be 1–28', { status: 400 });
  }

  // Enforce per-plan workspace limit (free/solo = 1, pro = unlimited).
  const entitlement = await getEntitlement();
  const existing = await db.query.workspaces.findMany({
    where: eq(workspaces.clerkUserId, userId),
    columns: { id: true },
  });
  if (existing.length >= workspaceLimit(entitlement)) {
    return new Response('WORKSPACE_LIMIT', { status: 403 });
  }

  const [ws] = await db
    .insert(workspaces)
    .values({
      clerkUserId: userId,
      name: name.trim(),
      stage: stage ?? 'seed',
      sendDay: sendDayNum,
      timezone: timezone ?? 'UTC',
    })
    .returning();

  // Make the new workspace active so the app switches to it immediately.
  const res = NextResponse.json(ws, { status: 201 });
  res.cookies.set(ACTIVE_WS_COOKIE, ws.id, { httpOnly: true, sameSite: 'lax', path: '/' });
  return res;
}
