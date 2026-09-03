import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isPublic = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/pricing',
  '/api/webhooks(.*)',  // webhooks must never require a session
]);

// Routes that need auth but NOT a paid plan
const isFreeAuthed = createRouteMatcher([
  '/onboarding(.*)',
  '/billing(.*)',
  '/api/checkout(.*)',
  '/api/portal(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  if (isPublic(req)) return;

  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();

  if (isFreeAuthed(req)) return NextResponse.next();

  // For /app/* routes: entitlement is checked in the layout server component,
  // not here — keep the edge middleware fast by avoiding a DB round-trip.
  // The layout reads subscriptions.status from Postgres and redirects to /billing if inactive.
  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next|.*\\..*).*)', '/(api|trpc)(.*)'],
};
