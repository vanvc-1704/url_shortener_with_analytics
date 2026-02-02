/**
 * Analytics Stats Cards Component
 *
 * Displays key metrics in a responsive grid layout:
 * - Total Clicks
 * - Unique Visitors
 * - Last Click Timestamp
 * - Device Breakdown Summary
 *
 * Uses Lucide React icons for visual clarity
 * Responsive: 1 column (mobile), 2-4 columns (desktop)
 */

'use client';

import { BarChart3, Users, Clock, Smartphone } from 'lucide-react';
import type { AnalyticsDashboardData } from '@/types/analytics';

interface StatsCardsProps {
  data: AnalyticsDashboardData;
}

interface StatCard {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: 'blue' | 'green' | 'purple' | 'orange';
  subtext?: string;
}

/**
 * Color utilities for stat cards
 */
const colorClasses = {
  blue: {
    bg: 'bg-blue-50',
    text: 'text-blue-600',
    border: 'border-blue-200',
  },
  green: {
    bg: 'bg-green-50',
    text: 'text-green-600',
    border: 'border-green-200',
  },
  purple: {
    bg: 'bg-purple-50',
    text: 'text-purple-600',
    border: 'border-purple-200',
  },
  orange: {
    bg: 'bg-orange-50',
    text: 'text-orange-600',
    border: 'border-orange-200',
  },
};

/**
 * Format large numbers with commas
 */
function formatNumber(num: number): string {
  return num.toLocaleString('en-US');
}

/**
 * Format timestamp to readable date
 */
function formatLastClick(isoString: string | null): string {
  if (!isoString) return 'No clicks yet';

  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}

export function StatsCards({ data }: StatsCardsProps) {
  const stats: StatCard[] = [
    {
      label: 'Total Clicks',
      value: formatNumber(data.totalClicks),
      icon: <BarChart3 className="h-6 w-6" />,
      color: 'blue',
      subtext: 'All-time clicks',
    },
    {
      label: 'Unique Visitors',
      value: formatNumber(data.uniqueVisitors),
      icon: <Users className="h-6 w-6" />,
      color: 'green',
      subtext: 'Distinct IPs (anonymized)',
    },
    {
      label: 'Last Click',
      value: formatLastClick(data.lastClick),
      icon: <Clock className="h-6 w-6" />,
      color: 'purple',
      subtext: 'Most recent activity',
    },
    {
      label: 'Top Device',
      value: data.mobilePercentage > data.desktopPercentage ? 'Mobile' : 'Desktop',
      icon: <Smartphone className="h-6 w-6" />,
      color: 'orange',
      subtext: `${Math.max(data.mobilePercentage, data.desktopPercentage)}% of traffic`,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <StatCard key={stat.label} stat={stat} />
      ))}
    </div>
  );
}

/**
 * Individual stat card component
 */
function StatCard({ stat }: { stat: StatCard }) {
  const colors = colorClasses[stat.color];

  return (
    <div
      className={`${colors.bg} border ${colors.border} rounded-lg p-4 hover:shadow-md transition-shadow`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-600">{stat.label}</p>
          <p className={`text-2xl md:text-3xl font-bold ${colors.text} mt-1 break-words`}>
            {stat.value}
          </p>
          {stat.subtext && (
            <p className="text-xs text-slate-500 mt-2">{stat.subtext}</p>
          )}
        </div>
        <div className={`${colors.text} opacity-20 flex-shrink-0 ml-2`}>
          {stat.icon}
        </div>
      </div>
    </div>
  );
}
