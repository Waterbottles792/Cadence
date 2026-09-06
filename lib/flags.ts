// Master switch for paid checkout.
//
// While Dodo is not live yet (KYC / sponsorship stage), keep this OFF: the
// pricing page shows "Not available yet" on the paid plans and points people to
// the sponsor page, and the in-app billing buttons are disabled. The free plan
// (sign-up, no payment) stays open.
//
// To turn paid plans back on once Dodo live mode is verified, set
// NEXT_PUBLIC_BILLING_ENABLED=true in Vercel (Production) + .env.local and
// redeploy. NEXT_PUBLIC_ is required so both server and client components see it.
export const BILLING_ENABLED = process.env.NEXT_PUBLIC_BILLING_ENABLED === 'true';

// Where the "Sponsor Cadence" flow sends people. Defaults to the project's Buy
// Me a Coffee page so it works without any env setup; override with
// NEXT_PUBLIC_SPONSOR_URL (Vercel + .env.local) to point elsewhere.
export const SPONSOR_URL =
  process.env.NEXT_PUBLIC_SPONSOR_URL || 'https://buymeacoffee.com/yourm7920p';
