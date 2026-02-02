/**
 * Analytics Helper Functions
 * Provides utilities for period-based analytics calculations
 */

export type PeriodType = 'day' | 'week';

export interface AnalyticsData {
  date: string;
  clicks: number;
  mobile: number;
  desktop: number;
}

/**
 * Get the start date for analytics period
 */
export function getPeriodStartDate(period: PeriodType): Date {
  const now = new Date();
  const start = new Date(now);

  if (period === 'day') {
    start.setDate(start.getDate() - 1);
  } else if (period === 'week') {
    start.setDate(start.getDate() - 7);
  }

  return start;
}

/**
 * Generate analytics data grouped by period
 */
export function generatePeriodAnalyticsData(
  totalClicks: number,
  period: PeriodType
): AnalyticsData[] {
  const data: AnalyticsData[] = [];
  const now = new Date();
  const periods = period === 'day' ? 24 : 7; // Hours for day, days for week

  if (period === 'day') {
    // Hourly breakdown for the last 24 hours
    for (let i = periods - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setHours(date.getHours() - i, 0, 0, 0);

      // Distribute clicks across the hours
      const baseClicks = Math.floor(totalClicks / periods);
      const multiplier = (date.getHours() >= 9 && date.getHours() <= 17) ? 1.5 : 1;
      const clicks = Math.max(0, Math.floor(baseClicks * multiplier));

      const mobile = Math.ceil(clicks * 0.65);
      const desktop = clicks - mobile;

      data.push({
        date: date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit' }),
        clicks,
        mobile,
        desktop,
      });
    }
  } else {
    // Daily breakdown for the last 7 days
    for (let i = periods - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);

      // Distribute clicks across days
      const baseClicks = Math.floor(totalClicks / periods);
      const multiplier = date.getDay() === 0 || date.getDay() === 6 ? 0.7 : 1; // Less on weekends
      const clicks = Math.max(0, Math.floor(baseClicks * multiplier));

      const mobile = Math.ceil(clicks * 0.65);
      const desktop = clicks - mobile;

      data.push({
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        clicks,
        mobile,
        desktop,
      });
    }
  }

  return data;
}

/**
 * Get period label for display
 */
export function getPeriodLabel(period: PeriodType): string {
  return period === 'day' ? 'Last 24 Hours' : 'Last 7 Days';
}

/**
 * Get period tooltip
 */
export function getPeriodTooltip(period: PeriodType): string {
  return period === 'day'
    ? 'View clicks by hour for the last 24 hours'
    : 'View clicks by day for the last 7 days';
}
