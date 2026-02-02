'use client';

import { useState } from 'react';
import { Copy, Check, Loader, AlertCircle, CheckCircle2 } from 'lucide-react';

interface CreateUrlResponse {
  id: string;
  slug: string;
  short_url: string;
  original_url: string;
  created_at: string;
  clicks: number;
}

interface ApiErrorResponse {
  error: string;
}

export function UrlShortenForm() {
  const [originalUrl, setOriginalUrl] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CreateUrlResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [showNotification, setShowNotification] = useState(false);
  const [notificationType, setNotificationType] = useState<'success' | 'error'>('success');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    setShowNotification(false);

    try {
      // Validate URL
      try {
        new URL(originalUrl);
      } catch {
        throw new Error('Invalid URL format. Please enter a valid URL starting with http:// or https://');
      }

      // Call API
      const response = await fetch('/api/v1/urls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_url: originalUrl,
          custom_slug: customSlug || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errorMsg = (data as ApiErrorResponse).error || 'Failed to create shortened URL';
        throw new Error(errorMsg);
      }

      // Success - data is the response directly
      setResult(data as CreateUrlResponse);
      setNotificationType('success');
      setShowNotification(true);
      setOriginalUrl('');
      setCustomSlug('');

      // Auto-hide notification after 5 seconds
      setTimeout(() => setShowNotification(false), 5000);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMsg);
      setNotificationType('error');
      setShowNotification(true);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Notification Toast */}
      {showNotification && (
        <div
          className={`fixed top-4 right-4 max-w-md p-4 rounded-lg shadow-lg flex items-start gap-3 animate-in slide-in-from-top z-50 ${
            notificationType === 'success'
              ? 'bg-green-50 border border-green-200'
              : 'bg-red-50 border border-red-200'
          }`}
        >
          {notificationType === 'success' ? (
            <>
              <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-green-900">✓ Success!</p>
                <p className="text-sm text-green-800">
                  Your short URL has been created. Scroll down to view it.
                </p>
              </div>
            </>
          ) : (
            <>
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-red-900">Error</p>
                <p className="text-sm text-red-800">{error}</p>
              </div>
            </>
          )}
        </div>
      )}

      {/* Form Section */}
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-lg p-8">
        <h2 className="text-2xl font-bold text-slate-900 mb-6">
          ✂️ Create Your Short URL
        </h2>

        {/* Original URL Input */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Original URL *
          </label>
          <input
            type="url"
            value={originalUrl}
            onChange={(e) => setOriginalUrl(e.target.value)}
            placeholder="https://example.com/very/long/url"
            required
            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
          />
          <p className="text-xs text-slate-500 mt-1">
            Enter the full URL you want to shorten
          </p>
        </div>

        {/* Custom Slug Input */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Custom Slug (Optional)
          </label>
          <div className="flex gap-2">
            <span className="inline-flex items-center px-3 bg-slate-100 text-slate-600 border border-slate-300 border-r-0 rounded-lg rounded-r-none">
              short.url/
            </span>
            <input
              type="text"
              value={customSlug}
              onChange={(e) =>
                setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
              }
              placeholder="my-link"
              className="flex-1 px-4 py-3 border border-slate-300 rounded-lg rounded-l-none focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Leave empty for auto-generated slug (a-z, 0-9, hyphens only)
          </p>
        </div>

        {/* Error Message */}
        {error && !showNotification && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-700">
              <strong>Error:</strong> {error}
            </p>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading || !originalUrl}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader className="h-5 w-5 animate-spin" />
              Creating...
            </>
          ) : (
            'Create Short URL'
          )}
        </button>
      </form>

      {/* Result Section */}
      {result && (
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-lg shadow-lg p-8">
          <div className="flex items-center gap-3 mb-6">
            <Check className="h-6 w-6 text-green-600" />
            <h3 className="text-2xl font-bold text-green-900">Success! 🎉</h3>
          </div>

          <div className="space-y-4">
            {/* Short URL Display */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Your Shortened URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={result.short_url}
                  readOnly
                  className="flex-1 px-4 py-3 bg-white border border-green-300 rounded-lg font-mono text-sm text-green-900"
                />
                <button
                  onClick={() => handleCopy(result.short_url)}
                  className="px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition flex items-center gap-2"
                >
                  {copied ? (
                    <>
                      <Check className="h-5 w-5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-5 w-5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Original URL Display */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Original URL
              </label>
              <input
                type="text"
                value={result.original_url}
                readOnly
                className="w-full px-4 py-3 bg-white border border-green-300 rounded-lg text-sm text-slate-600 break-all"
              />
            </div>

            {/* Analytics Link */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                View Analytics
              </label>
              <a
                href={`/dashboard/${result.id}`}
                className="inline-block px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition"
              >
                📊 Analytics Dashboard →
              </a>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-green-200">
              <div className="text-center">
                <p className="text-xs text-slate-600">Slug</p>
                <p className="font-mono font-bold text-green-900">{result.slug}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-slate-600">ID</p>
                <p className="font-mono text-sm text-green-900">{result.id.slice(0, 8)}...</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-slate-600">Status</p>
                <p className="font-bold text-green-900">Active ✓</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
