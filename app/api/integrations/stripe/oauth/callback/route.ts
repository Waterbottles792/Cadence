import { auth } from '@clerk/nextjs/server';
import { db, integrations, workspaces } from '@/lib/db';
import { eq, and } from 'drizzle-orm';
import { encrypt } from '@/lib/crypto';
import { NextResponse } from 'next/server';

function settingsRedirect(origin: string, status: string) {
  return NextResponse.redirect(`${origin}/settings?stripe=${status}`);
}

// Stripe redirects here after consent. Exchange the code for the connected
// account's access token and store it (same encrypted-key path as Option A).
export async function GET(req: Request) {
  const origin =
    process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const { userId } = await auth();
  if (!userId) return NextResponse.redirect(`${origin}/sign-in`);

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');
  if (error || !code || !state) return settingsRedirect(origin, 'error');

  // Validate CSRF state cookie and recover the workspace it was started for.
  const cookie = req.headers.get('cookie') ?? '';
  const match = cookie.match(/(?:^|;\s*)stripe_oauth=([^;]+)/);
  const [nonce, workspaceId] = decodeURIComponent(match?.[1] ?? '').split(':');
  if (!nonce || nonce !== state || !workspaceId) return settingsRedirect(origin, 'error');

  const ws = await db.query.workspaces.findFirst({
    where: and(eq(workspaces.id, workspaceId), eq(workspaces.clerkUserId, userId)),
  });
  if (!ws) return settingsRedirect(origin, 'error');

  // Exchange the authorization code for a connected-account access token.
  const tokenRes = await fetch('https://connect.stripe.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_secret: process.env.STRIPE_SECRET_KEY ?? '',
      code,
      grant_type: 'authorization_code',
    }),
  });
  const token = await tokenRes.json();
  if (!tokenRes.ok || !token.access_token) {
    return settingsRedirect(origin, 'error');
  }

  const accessTokenEnc = await encrypt(token.access_token);
  const refreshTokenEnc = token.refresh_token ? await encrypt(token.refresh_token) : null;

  const existing = await db.query.integrations.findFirst({
    where: and(eq(integrations.workspaceId, workspaceId), eq(integrations.provider, 'stripe')),
  });
  if (existing) {
    await db
      .update(integrations)
      .set({
        accessTokenEnc,
        refreshTokenEnc,
        externalAccount: token.stripe_user_id ?? null,
        status: 'active',
      })
      .where(eq(integrations.id, existing.id));
  } else {
    await db.insert(integrations).values({
      workspaceId,
      provider: 'stripe',
      accessTokenEnc,
      refreshTokenEnc,
      externalAccount: token.stripe_user_id ?? null,
      status: 'active',
    });
  }

  const res = settingsRedirect(origin, 'connected');
  res.cookies.set('stripe_oauth', '', { maxAge: 0, path: '/' });
  return res;
}
