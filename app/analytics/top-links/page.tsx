import { Suspense } from 'react';
import { ArrowLeft, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { getAllUrls } from '@/lib/url-storage';
import { TopLinksTable } from '@/components/analytics/top-links-table';

/**
 * Top Links Analytics Page
 * Shows all shortened URLs ranked by clicks
 */

export default function TopLinksPage() {
  const urls = getAllUrls();
  const totalUrls = urls.length;
  const totalClicks = urls.reduce((sum, url) => sum + url.clicks, 0);
  const avgClicks = totalUrls > 0 ? Math.round(totalClicks / totalUrls) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="max-w-6xl mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-2">
                🔗 Top Links
              </h1>
              <p className="text-slate-600">
                View all your shortened URLs ranked by clicks
              </p>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-sm font-medium text-slate-600 mb-2">Total URLs</p>
              <p className="text-3xl font-bold text-slate-900">{totalUrls}</p>
              <p className="text-xs text-slate-500 mt-2">Created URLs</p>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-sm font-medium text-slate-600 mb-2">Total Clicks</p>
              <p className="text-3xl font-bold text-blue-600">{totalClicks.toLocaleString()}</p>
              <p className="text-xs text-slate-500 mt-2">Across all URLs</p>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-sm font-medium text-slate-600 mb-2">Average Clicks</p>
              <p className="text-3xl font-bold text-purple-600">{avgClicks.toLocaleString()}</p>
              <p className="text-xs text-slate-500 mt-2">Per URL</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto space-y-6">
        {/* URLs Table */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="h-5 w-5 text-slate-900" />
            <h2 className="text-xl font-semibold text-slate-900">
              Your Shortened URLs
            </h2>
          </div>
          <Suspense fallback={<div className="p-8 text-center text-slate-500">Loading...</div>}>
            <TopLinksTable urls={urls} />
          </Suspense>
        </div>

        {/* Info Box */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <p className="text-sm text-green-900">
            <strong>✨ Feature:</strong> Click the &ldquo;View&rdquo; button on any URL to see detailed analytics with day/week breakdowns.
          </p>
        </div>
      </div>
    </div>
  );
}
