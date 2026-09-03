import Link from 'next/link';

export default function CheckoutSuccessPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center max-w-sm">
        <div className="text-4xl mb-4">🎉</div>
        <h1 className="text-xl font-semibold text-gray-900 mb-2">You're in.</h1>
        <p className="text-gray-500 text-sm mb-6">
          Your subscription is active. Your first update will be drafted on your send day.
        </p>
        <Link
          href="/dashboard"
          className="bg-gray-900 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-700 transition"
        >
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
