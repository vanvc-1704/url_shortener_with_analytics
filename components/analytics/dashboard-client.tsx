'use client';

import { useState } from 'react';
import { getUrlById } from '@/lib/url-storage';
import { StatsCards } from '@/components/analytics/stats-cards';
import { AnalyticsSkeleton } from '@/components/analytics/skeleton';
import { AlertCircle } from 'lucide-react';
import { PeriodFilter } from '@/components/analytics/period-filter';
import { PeriodChart } from '@/components/analytics/period-chart';
import { generatePeriodAnalyticsData, PeriodType } from '@/lib/analytics-helper';
import { Suspense } from 'react';

interface DashboardClientProps {
  id: string;
}

export default function DashboardClientComponent({ id }: DashboardClientProps) {
  const [period, setPeriod] = useState<PeriodType>('week');
  const urlData = getUrlById(id);

  if (!urlData) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
        <AlertCircle className="h-12 w-12 text-red-600 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-red-900 mb-2">
          Short URL Not Found
        </h1>
        <p className="text-red-700 mb-4">
          The link <code className="bg-red-100 px-2 py-1 rounded">{id}</code> does not exist.
        </p>
        <p className="text-red-600 text-sm">
          It may have expired or been deleted.
        </p>
      </div>
    );
  }

  // Generate analytics data for selected period
  const chartData = generatePeriodAnalyticsData(urlData.clicks, period);

  // Convert chart data to HourlyDataPoint format
  const hourlyData = chartData.map(item => ({
    hour: item.date,
    click_count: item.clicks,
    mobile_clicks: item.mobile,
    desktop_clicks: item.desktop,
  }));

  // Stats data
  const statsData = {
    totalClicks: urlData.clicks,
    uniqueVisitors: Math.ceil(urlData.clicks * 0.8),
    lastClick: urlData.last_clicked || null,
    mobilePercentage: urlData.clicks > 0 ? 65 : 0,
    desktopPercentage: urlData.clicks > 0 ? 35 : 0,
    hourlyData,
    topReferrers: [],
  };

  return (
    <>
      {/* URL Info */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-sm text-slate-600 mb-1">Slug</p>
            <code className="bg-slate-100 px-3 py-2 rounded font-mono text-lg font-semibold text-slate-900">
              {urlData.slug}
            </code>
          </div>
          <div>
            <p className="text-sm text-slate-600 mb-1">Created</p>
            <p className="font-medium text-slate-900">
              {new Date(urlData.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div>
          <p className="text-sm text-slate-600 mb-1">Original URL</p>
          <a
            href={urlData.original_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline break-all"
          >
            {urlData.original_url}
          </a>
        </div>
      </div>

      {/* Period Filter */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">View Period</h2>
        <PeriodFilter value={period} onChange={setPeriod} />
        <p className="text-xs text-slate-500 mt-3">
          {period === 'day'
            ? 'Showing clicks by hour for the last 24 hours'
            : 'Showing clicks by day for the last 7 days'}
        </p>
      </div>

      {/* Stats Cards Section */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">
          Quick Stats
        </h2>
        <Suspense fallback={<AnalyticsSkeleton />}>
          <StatsCards data={statsData} />
        </Suspense>
      </div>

      {/* Period Chart Section */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">
          {period === 'day' ? 'Clicks by Hour (Last 24h)' : 'Clicks by Day (Last 7 Days)'}
        </h2>
        <Suspense fallback={<AnalyticsSkeleton />}>
          <PeriodChart data={chartData} period={period} />
        </Suspense>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <p className="text-sm text-blue-900">
          <strong>💡 Note:</strong> This dashboard uses in-memory storage. Data will be reset when the server restarts. 
          To persist data, configure Supabase in <code className="bg-blue-100 px-1 rounded">.env.local</code>
        </p>
      </div>
    </>
  );
}
