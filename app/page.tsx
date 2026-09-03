import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';

export default async function LandingPage() {
  const { userId } = await auth();
  const isSignedIn = !!userId;

  // Signed-in users go straight into the app; signed-out users go to auth.
  const primaryCtaHref = isSignedIn ? '/dashboard' : '/sign-up';

  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="text-sm font-semibold text-gray-900 tracking-tight">Cadence</span>
          <div className="flex items-center gap-4">
            <Link href="/pricing" className="text-sm text-gray-500 hover:text-gray-900">
              Pricing
            </Link>
            {isSignedIn ? (
              <Link
                href="/dashboard"
                className="text-sm bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="text-sm text-gray-500 hover:text-gray-900"
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-up"
                  className="text-sm bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-3xl mx-auto px-4 pt-24 pb-20 text-center">
        <h1 className="text-4xl font-semibold text-gray-900 leading-tight tracking-tight">
          Your monthly investor update,<br />drafted and ready to send.
        </h1>
        <p className="mt-4 text-gray-500 text-lg max-w-xl mx-auto">
          Connect your metrics once. Every month, Cadence pulls the numbers, writes the narrative,
          and drops a polished draft in your inbox. You edit, you send.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href={primaryCtaHref}
            className="bg-gray-900 text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-gray-700 transition"
          >
            {isSignedIn ? 'Go to your dashboard' : 'Generate your first draft free'}
          </Link>
          <Link
            href="/pricing"
            className="text-sm text-gray-500 hover:text-gray-900"
          >
            See pricing →
          </Link>
        </div>
        <p className="mt-4 text-xs text-gray-400">
          {isSignedIn ? "You're signed in." : 'No card required to see your first draft.'}
        </p>
      </section>

      {/* Social proof / problem */}
      <section className="border-t border-gray-100 bg-gray-50 py-16 px-4">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-xl font-semibold text-gray-900 text-center mb-10">
            Why founders skip investor updates
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { stat: '45 min', label: 'to compile metrics before you write a word' },
              { stat: '1 in 3', label: 'funded startups send no updates at all' },
              { stat: '3×', label: 'more follow-on checks for founders who send regularly' },
            ].map(({ stat, label }) => (
              <div key={stat} className="bg-white rounded-xl border border-gray-100 p-6 text-center">
                <p className="text-3xl font-bold text-gray-900">{stat}</p>
                <p className="text-sm text-gray-500 mt-2">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 px-4">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-xl font-semibold text-gray-900 text-center mb-10">How it works</h2>
          <ol className="space-y-6">
            {[
              { n: '1', title: 'Connect your metrics', body: 'Link Stripe and Google Analytics, or enter numbers manually. Takes under 5 minutes.' },
              { n: '2', title: 'Add your investor list', body: 'Paste emails or upload a CSV. Cadence handles sending and tracks opens.' },
              { n: '3', title: 'Review and send', body: 'On your send day, a polished draft lands in your inbox. Fill in wins, challenges, asks — then send.' },
            ].map(({ n, title, body }) => (
              <li key={n} className="flex gap-4">
                <span className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-900 text-white flex items-center justify-center text-sm font-medium">
                  {n}
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
                  <p className="text-sm text-gray-500 mt-1">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-8 px-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between text-xs text-gray-400">
          <span>© {new Date().getFullYear()} Cadence</span>
          <div className="flex gap-4">
            <Link href="/privacy" className="hover:text-gray-600">Privacy</Link>
            <Link href="/terms" className="hover:text-gray-600">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
