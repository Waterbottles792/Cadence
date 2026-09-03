'use client';

import { Component, type ReactNode } from 'react';
import { UserButton, useClerk } from '@clerk/nextjs';

// Clerk's <UserButton /> loads its UI as a remote chunk from clerk.accounts.dev.
// If that chunk fails to load (ad-blocker, network, CDN hiccup), rendering it
// throws — and without isolation that error breaks hydration for the whole
// page, killing every button/form on it. This boundary contains the failure
// so the rest of the page stays interactive, and shows a plain sign-out link.
class ErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function SignOutFallback() {
  const { signOut } = useClerk();
  return (
    <button
      onClick={() => signOut({ redirectUrl: '/' })}
      className="text-sm text-gray-500 hover:text-gray-900 transition"
    >
      Sign out
    </button>
  );
}

export default function UserMenu() {
  return (
    <ErrorBoundary fallback={<SignOutFallback />}>
      <UserButton />
    </ErrorBoundary>
  );
}
