import { auth } from '@clerk/nextjs/server';
import { db, recipients, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { workspaceId, emails } = await req.json();

  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return new Response('Not found', { status: 404 });

  if (!Array.isArray(emails) || emails.length === 0) {
    return new Response('emails required', { status: 400 });
  }

  const values = (emails as string[])
    .filter((e) => typeof e === 'string' && e.includes('@'))
    .slice(0, 500) // hard cap per request
    .map((email) => ({ workspaceId, email: email.toLowerCase().trim() }));

  const inserted = await db
    .insert(recipients)
    .values(values)
    .onConflictDoNothing()
    .returning();

  return NextResponse.json(inserted);
}
