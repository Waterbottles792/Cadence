import { auth } from '@clerk/nextjs/server';
import { db, integrations, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { encrypt } from '@/lib/crypto';
import { validateStripeKey } from '@/lib/stripe-sync';

async function ownWorkspace(userId: string, workspaceId: string) {
  return db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, workspaceId), eq(workspaces.clerkUserId, userId)),
  });
}

// Connect (or update) a Stripe restricted key for a workspace.
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { workspaceId, apiKey } = await req.json();
  if (!workspaceId || !apiKey || typeof apiKey !== 'string') {
    return new Response('workspaceId and apiKey required', { status: 400 });
  }
  if (!(await ownWorkspace(userId, workspaceId))) {
    return new Response('Not found', { status: 404 });
  }

  // Verify the key actually works before storing it.
  try {
    await validateStripeKey(apiKey.trim());
  } catch (e) {
    return new Response(e instanceof Error ? e.message : 'Invalid Stripe key', { status: 400 });
  }

  const accessTokenEnc = await encrypt(apiKey.trim());

  const existing = await db.query.integrations.findFirst({
    where: and(eq(integrations.workspaceId, workspaceId), eq(integrations.provider, 'stripe')),
  });

  if (existing) {
    await db
      .update(integrations)
      .set({ accessTokenEnc, status: 'active' })
      .where(eq(integrations.id, existing.id));
  } else {
    await db.insert(integrations).values({
      workspaceId,
      provider: 'stripe',
      accessTokenEnc,
      status: 'active',
    });
  }

  return new Response('ok', { status: 200 });
}

// Disconnect Stripe for a workspace.
export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get('workspaceId');
  if (!workspaceId) return new Response('workspaceId required', { status: 400 });
  if (!(await ownWorkspace(userId, workspaceId))) {
    return new Response('Not found', { status: 404 });
  }

  await db
    .delete(integrations)
    .where(and(eq(integrations.workspaceId, workspaceId), eq(integrations.provider, 'stripe')));

  return new Response('ok', { status: 200 });
}
