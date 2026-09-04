# Cadence — Project Summary & Handoff

Handoff doc for a fresh Claude session. Read this + `ROADMAP.md` first.

## What Cadence is
An **investor-update generator SaaS** for seed/Series-A founders. Connect your
metrics once → every month it drafts a polished investor-update email (AI) → you
edit and send. Built by an Indian solo founder; billing via **Dodo Payments**
(merchant-of-record, handles global tax/VAT/GST).

- **Live site:** https://cadence-hazel-delta.vercel.app
- **Repo:** github.com/Waterbottles792/Cadence (branch `master`, auto-deploys on push)
- **Local dir:** `C:\Users\P VIKRAM KISHORE\Desktop\Cadence`

## Stack
Next.js 16 (App Router, **webpack** — Turbopack unavailable on the user's Windows),
TypeScript, Tailwind 4, Clerk (auth), **Supabase Postgres** (Mumbai `ap-south-1`,
transaction pooler port 6543) + Drizzle ORM, **Groq** LLM (`openai/gpt-oss-120b`,
Gemini as backup), Resend (email), Dodo Payments (billing), Stripe (read-only
metric import). Deployed on Vercel.

## Environment / operational facts (IMPORTANT)
- **Secrets live in `.env.local`** (gitignored) and in **Vercel env vars**
  (Production scope). They must match where shared (e.g. `TOKEN_ENCRYPTION_KEY`).
- **Dev vs prod:** local `.env.local` has `DEV_BYPASS_PAYWALL=true`, which unlocks
  paid features **and makes every account "Pro"** — so plan limits can't be tested
  locally. Test limits on the **live site** (bypass is hard-guarded to non-prod).
- **Dev + prod share the same Supabase DB and Clerk instance.** A DB change from
  local affects prod.
- **`drizzle-kit push` is flaky** (throws on `serial`/introspection). When adding
  columns/tables, run raw SQL against the DB instead (see how `members` and
  `subscriptions.started_at` were added) AND update `lib/db/schema.ts` to match.
- **Vercel env changes require a redeploy** (Deployments → ⋯ → Redeploy).
- **`APP_URL`** (non-public) pins OAuth/return URLs to the stable domain — needed
  because Vercel gives each deploy a random URL.
- **Dodo API host is `test.dodopayments.com` / `live.dodopayments.com`** (NOT
  `api.dodopayments.com`). Env `DODO_PAYMENTS_ENVIRONMENT=test_mode`.
- **Dodo/Stripe are in TEST mode.** UPI QR / real methods only work in live mode
  after KYC. Test card everywhere: `4242 4242 4242 4242`.
- **Verify tests:** run `npx tsc --noEmit` and `npm run build` before pushing
  (Vercel build fails on TS/lint errors). Build must stay green.
- Owner's account clerk id: `user_3IpqRvlOuqpirkvlGh12iXTCCsa` (has a manual
  active/pro subscriptions row for owner access).

## Key files
- `lib/db/schema.ts` — Drizzle schema (workspaces, subscriptions, integrations,
  metric_snapshots, updates, recipients, deliveries, processed_webhooks, members)
- `lib/db/index.ts` — lazy DB proxy (never parses DATABASE_URL at import — needed
  so `next build` doesn't crash)
- `lib/entitlement.ts` — plan/limit logic (early-adopter tier, workspaceLimit)
- `lib/generation.ts` — LLM draft generation (Groq/Gemini switch, markdown→HTML)
- `lib/stripe-sync.ts` / `lib/metrics.ts` — Stripe MRR sync + per-period merge
- `lib/workspace.ts` — active-workspace (cookie) + helpers
- `app/api/webhooks/dodo/route.ts` — billing webhook (Standard Webhooks sig, uses
  `webhook-id` header for idempotency)
- `app/api/checkout` (create session), `app/api/upgrade` (Solo→Pro change-plan),
  `app/api/portal` (customer portal), `app/api/integrations/stripe/*`

## What's DONE and working
- ✅ Auth (Clerk), onboarding, workspaces, Supabase DB (Mumbai)
- ✅ AI generation (Groq) → markdown converted to styled email HTML
- ✅ Live-formatted WYSIWYG editor, **Regenerate**, styled send-confirm modal
- ✅ Email sending via Resend (dev sender `onboarding@resend.dev` → owner inbox)
- ✅ Stripe metric import: **Option A** (paste read-only key) + **Option B**
  (Connect OAuth "Connect with Stripe"), encrypted at rest, syncs MRR/active subs
- ✅ **Dodo billing verified end-to-end**: checkout → Cashfree payment → webhook →
  subscriptions row → entitlement (confirmed in DB)
- ✅ Plan limits: free/solo = 1 workspace, pro = unlimited; early-adopter free
  tier (first 10 users) can send 1 update
- ✅ Workspace switcher + plan badge in header; active workspace via cookie
- ✅ Plan-aware billing (Solo sees only Upgrade-to-Pro) + 5-day early-upgrade
  ($20 difference) offer + messaging on pricing page
- ✅ Checkout return page handles success/failure/pending
- ✅ Sponsor page (`/sponsor`, set `NEXT_PUBLIC_SPONSOR_URL`)
- ✅ Deployed on Vercel

## What's NEXT (see ROADMAP.md for detail)
1. **Verify the Solo→Pro upgrade charge** — built on Dodo `change-plan` with
   proration, but UNTESTED (no Solo sub existed to test). Confirm the exact
   charged amount and that `full_immediately` is a valid mode; if it must be
   exactly $20, switch to a Dodo **discount code** instead of proration.
2. **50%-off promo for users 11–50** — `entitlement.discountEligible` is already
   tracked; needs a Dodo **discount code** created + passed to checkout for those
   users.
3. **Open tracking + analytics** — Resend webhook → `deliveries.openedAt` → show
   open rates (the app already promises "check back for open rates").
4. **Autopilot (cron)** — `app/api/cron/generate` + `/remind` are stubs; make
   them auto-draft + email founders on each workspace's send-day. Add a manual
   "run now" trigger to test. (`vercel.json` has cron config; needs `CRON_SECRET`.)
5. **Go-live checklists** (in ROADMAP.md): complete Dodo KYC + Stripe Connect
   activation, switch both to live mode + live keys, brand the Stripe/Dodo
   checkout pages, make a Clerk **production** instance (remove dev-keys banner).
6. **Nice-to-haves:** dunning email on `payment.failed` (TODO in Dodo webhook),
   set `replyTo` on sent emails to the founder's address, update-archive page,
   richer plan badge (e.g. "Free — 1 send left").

## Test accounts / how to test
- Test everything on the **live site** (limits don't trigger locally).
- Free/early-adopter limits: sign up with a **fresh email**.
- Pro: use the owner account (has manual pro row) — multi-workspace works.
- Payments: test card `4242 4242 4242 4242`, any future expiry/CVC.
