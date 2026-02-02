'use client';

import Link from 'next/link';
import { UrlData } from '@/lib/url-storage';
import { ArrowUpRight, Eye, Copy } from 'lucide-react';
import { useState } from 'react';

interface TopLinksTableProps {
  urls: UrlData[];
}

export function TopLinksTable({ urls }: TopLinksTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const sortedUrls = [...urls].sort((a, b) => b.clicks - a.clicks);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (sortedUrls.length === 0) {
    return (
      <div className="bg-slate-50 rounded-lg p-12 text-center border border-slate-200">
        <Eye className="h-12 w-12 text-slate-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-slate-900 mb-2">No URLs Created Yet</h3>
        <p className="text-slate-600 mb-4">
          Start by creating a shortened URL on the home page to see analytics here.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <ArrowUpRight className="h-4 w-4" />
          Create Your First URL
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Rank</th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Slug</th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Original URL</th>
            <th className="px-6 py-3 text-center text-sm font-semibold text-slate-900">Clicks</th>
            <th className="px-6 py-3 text-center text-sm font-semibold text-slate-900">Created</th>
            <th className="px-6 py-3 text-center text-sm font-semibold text-slate-900">Actions</th>
          </tr>
        </thead>
        <tbody>
          {sortedUrls.map((url, index) => (
            <tr
              key={url.id}
              className="border-b border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <td className="px-6 py-4">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-semibold text-sm">
                  #{index + 1}
                </span>
              </td>
              <td className="px-6 py-4">
                <code className="bg-slate-100 px-3 py-1 rounded font-mono text-sm font-medium text-slate-900">
                  {url.slug}
                </code>
              </td>
              <td className="px-6 py-4 max-w-xs">
                <a
                  href={url.original_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline truncate block text-sm"
                  title={url.original_url}
                >
                  {url.original_url}
                </a>
              </td>
              <td className="px-6 py-4 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 rounded-full">
                  <Eye className="h-4 w-4 text-blue-600" />
                  <span className="font-semibold text-blue-900">{url.clicks.toLocaleString()}</span>
                </div>
              </td>
              <td className="px-6 py-4 text-center text-sm text-slate-600">
                {new Date(url.created_at).toLocaleDateString()}
              </td>
              <td className="px-6 py-4 text-center">
                <div className="flex items-center justify-center gap-2">
                  <Link
                    href={`/dashboard/${url.id}`}
                    className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    View
                  </Link>
                  <button
                    onClick={() => handleCopy(url.slug, url.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                    title="Copy slug"
                  >
                    <Copy className="h-4 w-4" />
                    {copiedId === url.id ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
