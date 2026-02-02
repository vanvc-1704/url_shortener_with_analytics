/**
 * Analytics TypeScript Interfaces
 *
 * Provides full type safety for all analytics-related data structures
 * Aligns with Supabase schema and component props
 */

/**
 * Hourly aggregated data point from the database
 * Represents statistics for a specific hour
 */
export interface HourlyDataPoint {
  hour: string; // ISO 8601 timestamp
  click_count: number; // Total clicks in that hour
  mobile_clicks: number; // Clicks from mobile devices
  desktop_clicks: number; // Clicks from desktop devices
}

/**
 * Referrer data aggregated from analytics_events
 * Represents traffic sources
 */
export interface ReferrerData {
  referrer: string | null; // HTTP referrer, null for direct traffic
  click_count: number; // Number of clicks from this referrer
  percentage: number; // Percentage of total traffic
}

/**
 * Complete analytics dashboard data
 * Aggregated metrics for display in the dashboard
 */
export interface AnalyticsDashboardData {
  // Summary metrics
  totalClicks: number; // All-time clicks for this URL
  uniqueVisitors: number; // Distinct IP addresses (anonymized)
  lastClick: string | null; // ISO 8601 timestamp of most recent click

  // Device breakdown
  mobilePercentage: number; // Percentage of traffic from mobile (0-100)
  desktopPercentage: number; // Percentage of traffic from desktop (0-100)

  // Time series data
  hourlyData: HourlyDataPoint[]; // Hourly aggregations for past 7 days

  // Top sources
  topReferrers: ReferrerData[]; // Top 10 referrers by traffic
}

/**
 * Extended analytics data for detailed analytics page
 * Includes additional dimensions for analysis
 */
export interface DetailedAnalyticsData extends AnalyticsDashboardData {
  // Additional metrics for detailed view
  todayClicks: number; // Clicks in current day (UTC)
  weeklyClicks: number; // Clicks in current week
  monthlyClicks: number; // Clicks in current month

  // Device details
  deviceBreakdown: {
    mobile: {
      percentage: number;
      count: number;
      topDevices: Array<{ name: string; percentage: number }>;
    };
    desktop: {
      percentage: number;
      count: number;
      topDevices: Array<{ name: string; percentage: number }>;
    };
  };

  // Geographic data
  topCountries: Array<{
    code: string;
    name: string;
    count: number;
    percentage: number;
  }>;

  // Time-based metrics
  peakHourOfDay: {
    hour: number;
    count: number;
  };
  peakDayOfWeek: {
    day: string;
    count: number;
  };
}

/**
 * Query parameters for fetching analytics
 * Used in API routes or server functions
 */
export interface AnalyticsQueryParams {
  urlId: string; // URL ID to fetch analytics for
  startDate?: string; // ISO 8601 date for range start
  endDate?: string; // ISO 8601 date for range end
  groupBy?: 'hour' | 'day' | 'week' | 'month'; // Aggregation level
  limit?: number; // Max results (for referrers, countries, etc.)
}

/**
 * Analytics event from analytics_events table
 * Raw event data before aggregation
 */
export interface AnalyticsEvent {
  id: string;
  url_id: string;
  clicked_at: string; // ISO 8601 timestamp
  referrer: string | null;
  user_agent: string;
  ip_address_hash: string; // Hashed for privacy
  country_code: string | null; // From GeoIP
  device_type: 'mobile' | 'desktop'; // Derived from user_agent
  browser: string | null; // Extracted from user_agent
}

/**
 * URL total statistics
 * Denormalized data for fast queries
 */
export interface UrlTotalStats {
  url_id: string;
  total_clicks: number;
  unique_visitors: number;
  last_click: string | null;
  updated_at: string;
}
