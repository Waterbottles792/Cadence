import { auth } from '@clerk/nextjs/server';
import { db, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import crypto from 'crypto';

// Kicks off Stripe Connect OAuth: sets a CSRF state cookie and redirects the
// user to Stripe's consent screen.
export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return new Response('Unauthorized', { status: 401 });

  const origin =
    process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const clientId = process.env.STRIPE_CONNECT_CLIENT_ID;
  if (!clientId) return new Response('Stripe Connect not configured', { status: 503 });

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get('workspaceId');
  if (!workspaceId) return new Response('workspaceId required', { status: 400 });

  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return new Response('Not found', { status: 404 });

  const nonce = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${origin}/api/integrations/stripe/oauth/callback`;

  const authorizeUrl = new URL('https://connect.stripe.com/oauth/authorize');
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('client_id', clientId);
  // Stripe requires read_write for standard OAuth (read_only needs their
  // approval). We only ever read data — see fetchStripeMetrics.
  authorizeUrl.searchParams.set('scope', 'read_write');
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('state', nonce);

  const res = NextResponse.redirect(authorizeUrl.toString());
  // Bind the OAuth flow to this user's workspace; verified on callback.
  res.cookies.set('stripe_oauth', `${nonce}:${workspaceId}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });
  return res;
}
