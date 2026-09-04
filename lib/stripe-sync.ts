// Read-only Stripe sync via REST (no SDK). Given a secret/restricted key, it
// pulls active subscriptions and computes monthly recurring revenue (MRR,
// normalized to a month) and the active-subscription count.

type StripePrice = {
  unit_amount: number | null;
  currency: string;
  recurring: { interval: 'day' | 'week' | 'month' | 'year'; interval_count: number } | null;
};
type StripeSubItem = { quantity: number | null; price: StripePrice };
type StripeSubscription = { id: string; status: string; items: { data: StripeSubItem[] } };

function monthlyAmount(item: StripeSubItem): number {
  const price = item.price;
  const qty = item.quantity ?? 1;
  const base = (price.unit_amount ?? 0) * qty; // in cents
  const r = price.recurring;
  if (!r) return 0;
  const perInterval = base / (r.interval_count || 1);
  switch (r.interval) {
    case 'year':
      return perInterval / 12;
    case 'week':
      return (perInterval * 52) / 12;
    case 'day':
      return (perInterval * 365) / 12;
    case 'month':
    default:
      return perInterval;
  }
}

export type StripeMetrics = {
  mrr: number; // whole currency units (e.g. dollars), rounded
  activeSubscriptions: number;
  currency: string;
};

// Validates the key by making a lightweight call. Throws on auth failure.
export async function validateStripeKey(key: string): Promise<void> {
  const res = await fetch('https://api.stripe.com/v1/subscriptions?limit=1', {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Stripe rejected the key (${res.status}): ${body.slice(0, 200)}`);
  }
}

export async function fetchStripeMetrics(key: string): Promise<StripeMetrics> {
  let startingAfter: string | undefined;
  let mrrCents = 0;
  let count = 0;
  let currency = 'usd';

  // Paginate through active subscriptions.
  for (let page = 0; page < 20; page++) {
    const url = new URL('https://api.stripe.com/v1/subscriptions');
    url.searchParams.set('status', 'active');
    url.searchParams.set('limit', '100');
    url.searchParams.set('expand[]', 'data.items.data.price');
    if (startingAfter) url.searchParams.set('starting_after', startingAfter);

    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Stripe API error ${res.status}: ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as { data: StripeSubscription[]; has_more: boolean };

    for (const sub of json.data) {
      count += 1;
      for (const item of sub.items.data) {
        mrrCents += monthlyAmount(item);
        if (item.price.currency) currency = item.price.currency;
      }
    }

    if (!json.has_more || json.data.length === 0) break;
    startingAfter = json.data[json.data.length - 1].id;
  }

  return {
    mrr: Math.round(mrrCents / 100),
    activeSubscriptions: count,
    currency: currency.toUpperCase(),
  };
}
