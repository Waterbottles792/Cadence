export default function TermsPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-16">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Terms of Service</h1>
      <div className="prose prose-sm text-gray-600 space-y-4">
        <p>
          <strong>Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</strong>
        </p>
        <p>
          By using Cadence you agree to these terms. If you don't agree, don't use the service.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">The service</h2>
        <p>
          Cadence generates draft investor updates based on metric data you provide. We do not
          guarantee the accuracy of generated content — you are responsible for reviewing drafts
          before sending them to investors.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Your data</h2>
        <p>
          You own your data. By connecting metric sources or pasting content, you grant us a
          limited license to process that data to provide the service.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Acceptable use</h2>
        <p>
          You may not use Cadence to send spam, misleading information, or content that violates
          applicable law. You are responsible for the content you send to your investors.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Payments and refunds</h2>
        <p>
          Subscriptions are billed monthly or annually by Dodo Payments. No refunds on partial
          months. Cancel any time; you retain access until the end of your paid period.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Limitation of liability</h2>
        <p>
          Cadence is provided "as is." We are not liable for any damages arising from the use of
          the service, including but not limited to damages resulting from content sent to
          investors.
        </p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Governing law</h2>
        <p>These terms are governed by the laws of India. Disputes are subject to the jurisdiction of courts in Chennai, Tamil Nadu.</p>
        <h2 className="text-base font-semibold text-gray-800 mt-6">Contact</h2>
        <p>
          <a href="mailto:hello@yourdomain.com" className="text-gray-900 underline">
            hello@yourdomain.com
          </a>
        </p>
      </div>
    </div>
  );
}
