# Cadence — Next Features Roadmap

Temporary planning doc. Delete once these are shipped.

Status of the four candidate features (picked 2026-09):

## 1. Better metrics + Stripe import  ← **DONE (test mode)**
Improve metric entry (named metrics, units, history, prefill from last month)
and auto-pull MRR / active users from Stripe so founders don't type numbers by
hand. Foundational for the "connect once" promise.
- [x] Nicer manual metric entry (prefill last month, show previous value)
- [x] Show saved metrics for the current period ("Saved" badge)
- [x] Option A: paste read-only Stripe key → sync MRR + active subscriptions
- [x] Option B: Stripe Connect OAuth ("Connect with Stripe" button)

### Stripe go-live checklist (before real customers)
- [ ] Activate the Stripe platform account (business verification)
- [ ] Enable Standard OAuth in LIVE mode (separate from sandbox)
- [ ] Get live `sk_live_…` + live `ca_…`; register live redirect URL
- [ ] Swap Vercel env vars to live keys
- [ ] Brand the Connect consent screen (Connect → Settings → Branding:
      business name, logo, color) so "Connect to Cadence" looks trustworthy

## 2. Open tracking + analytics
Track which investors open updates; show real open rates on the dashboard.
The app already says "check back for open rates" but doesn't deliver it yet.
- [ ] Resend webhook → mark `deliveries.openedAt`
- [ ] Open-rate summary on the update + dashboard

## 3. Autopilot (cron automation)
On each workspace's send-day, auto-draft the update and email "your draft is
ready." Wires up the daily Vercel cron (currently a stub).
- [ ] cron/generate: actually create drafts for due workspaces
- [ ] cron/remind: email founder that a draft is ready
- [ ] Manual "run now" trigger for testing

## 4. Real Dodo billing  ← **DONE (test mode)**
Turn the paywall into real payments (checkout → subscription → unlock).
- [x] Dodo account + Solo/Pro products + keys (test mode)
- [x] Checkout button → Dodo hosted checkout (/checkouts session)
- [x] Webhook: subscription.active/renewed → subscriptions table (verified in DB)
- [x] Verified Dodo API/webhook field names against real responses
- [x] Paywall enforced in prod (DEV_BYPASS_PAYWALL is non-prod only)

### Dodo go-live checklist (before real customers)
- [ ] Complete Dodo KYC / business verification (the "Verification" tab)
- [ ] Switch DODO_PAYMENTS_ENVIRONMENT=live_mode + live API/webhook keys
- [ ] Recreate Solo/Pro products in live mode; update product id env vars
- [ ] Point the live webhook at the production URL
