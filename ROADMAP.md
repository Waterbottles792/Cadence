# Cadence — Next Features Roadmap

Temporary planning doc. Delete once these are shipped.

Status of the four candidate features (picked 2026-09):

## 1. Better metrics + Stripe import  ← **IN PROGRESS**
Improve metric entry (named metrics, units, history, prefill from last month)
and auto-pull MRR / active users from Stripe so founders don't type numbers by
hand. Foundational for the "connect once" promise.
- [x] Nicer manual metric entry (prefill last month, show previous value)
- [x] Show saved metrics for the current period ("Saved" badge)
- [x] Option A: paste read-only Stripe key → sync MRR + active subscriptions
- [ ] Option B: Stripe Connect OAuth (customers connect their own Stripe)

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

## 4. Real Dodo billing
Turn the paywall into real payments (checkout → subscription → unlock).
Needs a Dodo account (products + API keys); KYC can delay onboarding.
- [ ] Dodo account + Solo/Pro products + keys
- [ ] Live checkout + webhook test (tunnel for local)
- [ ] Turn off DEV_BYPASS_PAYWALL; enforce for real
