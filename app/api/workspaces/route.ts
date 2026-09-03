import { auth } from '@clerk/nextjs/server';
import { db, workspaces } from '@/lib/db';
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

  return NextResponse.json(ws, { status: 201 });
}
