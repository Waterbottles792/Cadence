import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isPublic = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/pricing',
  '/sponsor',
  '/privacy',
  '/terms',
  '/api/webhooks(.*)',
]);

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

  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next|.*\\..*).*)', '/(api|trpc)(.*)', '/__clerk/:path*'],
};
