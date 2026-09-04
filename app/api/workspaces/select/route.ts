import { auth } from '@clerk/nextjs/server';
import { db, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { ACTIVE_WS_COOKIE } from '@/lib/workspace';

// Switches the active workspace (stored in a cookie), then returns to dashboard.
export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const id = new URL(req.url).searchParams.get('id');
  const res = NextResponse.redirect(new URL('/dashboard', req.url));
  if (!id) return res;

  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, id), eq(workspaces.clerkUserId, userId)),
  });
  if (ws) {
    res.cookies.set(ACTIVE_WS_COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/' });
  }
  return res;
}
