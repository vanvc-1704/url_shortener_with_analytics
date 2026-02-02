/**
 * Click Chart Component
 *
 * Displays 7-day click trend using a Recharts LineChart.
 * Shows both total clicks and breakdown by device type.
 *
 * Features:
 * - Interactive legend
 * - Responsive sizing
 * - Tooltip with detailed data
 * - Mobile-optimized
 *
 * Shadcn/UI doesn't provide charts directly; we use Recharts
 * (a peer dependency that's standard with shadcn/ui projects)
 */

'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface HourlyDataPoint {
  hour: string;
  click_count: number;
  mobile_clicks: number;
  desktop_clicks: number;
}

interface ClickChartProps {
  data: HourlyDataPoint[];
}

/**
 * Aggregate hourly data to daily data for cleaner visualization
 *
 * @param hourlyData - Raw hourly data from database
 * @returns Daily aggregated data
 */
function aggregateToDaily(hourlyData: HourlyDataPoint[]) {
  const dailyMap = new Map<string, {
    date: string;
    total: number;
    mobile: number;
    desktop: number;
  }>();

  hourlyData.forEach((point) => {
    const date = new Date(point.hour);
    const dayKey = date.toISOString().split('T')[0]; // YYYY-MM-DD
    const displayDate = new Date(dayKey).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });

    const existing = dailyMap.get(dayKey) || {
      date: displayDate,
      total: 0,
      mobile: 0,
      desktop: 0,
    };

    existing.total += point.click_count;
    existing.mobile += point.mobile_clicks;
    existing.desktop += point.desktop_clicks;

    dailyMap.set(dayKey, existing);
  });

  return Array.from(dailyMap.values()).sort((a, b) => {
    const dateA = new Date(a.date);
    const dateB = new Date(b.date);
    return dateA.getTime() - dateB.getTime();
  });
}

/**
 * Custom tooltip for the chart
 * Shows detailed information on hover
 */
function CustomTooltip({ active, payload }: any) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const data = payload[0].payload;

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-3">
      <p className="font-semibold text-slate-900">{data.date}</p>
      <p className="text-blue-600 text-sm">
        Total: <span className="font-bold">{data.total}</span>
      </p>
      <p className="text-purple-600 text-sm">
        Desktop: <span className="font-bold">{data.desktop}</span>
      </p>
      <p className="text-cyan-600 text-sm">
        Mobile: <span className="font-bold">{data.mobile}</span>
      </p>
    </div>
  );
}

export function ClickChart({ data }: ClickChartProps) {
  // Handle empty data
  if (!data || data.length === 0) {
    return (
      <div className="w-full h-64 flex items-center justify-center bg-slate-50 rounded">
        <p className="text-slate-500">No click data available</p>
      </div>
    );
  }

  // Aggregate to daily data for better visualization
  const dailyData = aggregateToDaily(data);

  // If still empty after aggregation
  if (dailyData.length === 0) {
    return (
      <div className="w-full h-64 flex items-center justify-center bg-slate-50 rounded">
        <p className="text-slate-500">No click data available</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-64">
      <ResponsiveContainer width="100%" height={300}>
        <LineChart
          data={dailyData}
          margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
        >
          {/* Grid and axes */}
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="date"
            stroke="#64748b"
            style={{ fontSize: '0.875rem' }}
          />
          <YAxis
            stroke="#64748b"
            style={{ fontSize: '0.875rem' }}
            label={{ value: 'Clicks', angle: -90, position: 'insideLeft' }}
          />

          {/* Tooltip and legend */}
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ paddingTop: '20px' }}
            iconType="line"
            height={30}
          />

          {/* Data lines */}
          <Line
            type="monotone"
            dataKey="total"
            name="Total Clicks"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={{ fill: '#3b82f6', r: 4 }}
            activeDot={{ r: 6 }}
            isAnimationActive={true}
          />
          <Line
            type="monotone"
            dataKey="desktop"
            name="Desktop"
            stroke="#a855f7"
            strokeWidth={2}
            dot={{ fill: '#a855f7', r: 4 }}
            activeDot={{ r: 6 }}
            isAnimationActive={true}
          />
          <Line
            type="monotone"
            dataKey="mobile"
            name="Mobile"
            stroke="#06b6d4"
            strokeWidth={2}
            dot={{ fill: '#06b6d4', r: 4 }}
            activeDot={{ r: 6 }}
            isAnimationActive={true}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
