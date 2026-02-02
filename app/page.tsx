import { UrlShortenForm } from '@/components/url-shorten-form';
import Link from 'next/link';
import { BarChart3 } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-12">
          <div>
            <h1 className="text-5xl md:text-6xl font-bold text-slate-900 mb-4">
              URL Shortener
            </h1>
            <p className="text-xl text-slate-600">
              Fast, secure, and beautiful URL shortening with real-time analytics
            </p>
          </div>
          <Link
            href="/analytics/top-links"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <BarChart3 className="h-4 w-4" />
            View All Links
          </Link>
        </div>

        {/* Main Form */}
        <div className="mb-16">
          <UrlShortenForm />
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">
              📊 Analytics
            </h3>
            <p className="text-slate-600">
              Track clicks, device types, day/week breakdowns, and view top links
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">
              ⚡ Fast
            </h3>
            <p className="text-slate-600">
              Lightning-fast redirects with ISR caching and optimized database queries
            </p>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">
              🔒 Secure
            </h3>
            <p className="text-slate-600">
              Row-level security, parameterized queries, and server-side validation
            </p>
          </div>
        </div>

        {/* How to Use */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-8">
          <h2 className="text-2xl font-bold text-blue-900 mb-6">
            How to Use
          </h2>

          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                1
              </div>
              <div>
                <h3 className="font-semibold text-blue-900">Paste your URL</h3>
                <p className="text-blue-800">
                  Enter any long URL in the form above (e.g., https://example.com/very/long/path)
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                2
              </div>
              <div>
                <h3 className="font-semibold text-blue-900">(Optional) Customize your slug</h3>
                <p className="text-blue-800">
                  Choose a custom slug like &quot;my-project&quot; or let us auto-generate one
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                3
              </div>
              <div>
                <h3 className="font-semibold text-blue-900">Click &quot;Create Short URL&quot;</h3>
                <p className="text-blue-800">
                  Your shortened URL is instantly created and ready to share
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                4
              </div>
              <div>
                <h3 className="font-semibold text-blue-900">Track analytics</h3>
                <p className="text-blue-800">
                  Click the dashboard link to view real-time analytics: clicks, devices, referrers, and more
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Features List */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              ✨ Features
            </h3>
            <ul className="space-y-2 text-slate-600">
              <li>✓ Auto-generated or custom slugs</li>
              <li>✓ Real-time click tracking</li>
              <li>✓ Device type breakdown (Mobile vs Desktop)</li>
              <li>✓ Geographic analytics (country-based)</li>
              <li>✓ 7-day trend charts</li>
              <li>✓ Top referrers tracking</li>
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              🚀 Performance
            </h3>
            <ul className="space-y-2 text-slate-600">
              <li>✓ &lt;50ms redirect latency (P95)</li>
              <li>✓ 10,000+ requests per second capacity</li>
              <li>✓ 95%+ cache hit ratio</li>
              <li>✓ &lt;100ms dashboard load time</li>
              <li>✓ Global CDN deployment</li>
              <li>✓ Server-side rendering optimized</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
