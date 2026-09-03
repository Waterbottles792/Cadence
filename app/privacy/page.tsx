export default function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-16">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Privacy Policy</h1>
      <div className="prose prose-sm text-gray-600 space-y-4">
        <p>
          <strong>Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</strong>
        </p>
        <p>
          Cadence ("we", "us") is operated by [Your Name / Company Name], Chennai, India. This
          policy describes how we collect, use, and protect your data.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">What we collect</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Account information (email, name) via Clerk authentication</li>
          <li>Metric data you enter or connect (Stripe MRR, GA4 sessions)</li>
          <li>Investor email addresses you add as recipients</li>
          <li>Email open/bounce events from Resend</li>
          <li>Payment metadata via Dodo Payments (we do not store card numbers)</li>
        </ul>
        <h2 className="text-base font-semibold text-gray-800 mt-6">How we use it</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>To generate and send your investor updates</li>
          <li>To compute month-over-month metric deltas</li>
          <li>To track email open rates on your behalf</li>
          <li>To manage your subscription</li>
        </ul>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Third-party processors</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Clerk</strong> — authentication and user management</li>
          <li><strong>Dodo Payments</strong> — payment processing (merchant of record)</li>
          <li><strong>Supabase</strong> — database hosting (EU/US region)</li>
          <li><strong>Resend</strong> — transactional email delivery</li>
          <li><strong>Anthropic</strong> — AI draft generation (prompts are not used to train models)</li>
        </ul>
        <h2 className="text-base font-semibold text-gray-800 mt-6">OAuth tokens</h2>
        <p>
          If you connect Stripe or Google Analytics, we store the OAuth access token encrypted at rest
          (AES-256-GCM). We use read-only scopes and never initiate charges on your behalf.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Data deletion</h2>
        <p>
          You can delete your account at any time from Settings. This permanently deletes your
          workspace, metrics, updates, and recipient list. We will also revoke any connected OAuth
          tokens.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Contact</h2>
        <p>
          Questions? Email us at{' '}
          <a href="mailto:hello@yourdomain.com" className="text-gray-900 underline">
            hello@yourdomain.com
          </a>
          .
        </p>
      </div>
    </div>
  );
}
