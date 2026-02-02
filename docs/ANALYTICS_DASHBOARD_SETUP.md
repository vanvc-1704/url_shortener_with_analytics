/**
 * Analytics Dashboard - Setup & Integration Guide
 *
 * Quick reference for integrating the analytics dashboard into your project.
 * This file documents dependencies, configuration, and integration steps.
 */

// ============================================================================
// 1. DEPENDENCIES
// ============================================================================

/**
 * Required npm packages:
 *
 * npm install recharts lucide-react
 * npm install -D @types/react
 *
 * Already included (from Next.js 15 + shadcn/ui):
 * - next
 * - @supabase/auth-helpers-nextjs
 * - tailwindcss
 */

// ============================================================================
// 2. ENVIRONMENT VARIABLES
// ============================================================================

/**
 * Add to .env.local:
 *
 * # Supabase Configuration
 * NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
 * NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 * SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... (for batch jobs)
 *
 * Steps to find these values:
 * 1. Go to Supabase Dashboard → Project Settings
 * 2. Click "API" in the sidebar
 * 3. Copy "Project URL" and "anon public key"
 */

// ============================================================================
// 3. ROUTE STRUCTURE
// ============================================================================

/**
 * File structure:
 *
 * app/
 * ├── dashboard/
 * │   └── [id]/
 * │       └── page.tsx              ← Main dashboard component
 * ├── layout.tsx                    ← Root layout (includes auth provider)
 * └── api/
 *     └── auth/
 *         └── callback/
 *             └── route.ts          ← Supabase auth callback
 *
 * components/
 * ├── analytics/
 * │   ├── stats-cards.tsx           ← Stats display component
 * │   ├── click-chart.tsx           ← Trend chart component
 * │   └── skeleton.tsx              ← Loading skeletons
 *
 * types/
 * └── analytics.ts                  ← TypeScript interfaces
 */

// ============================================================================
// 4. AUTHENTICATION SETUP
// ============================================================================

/**
 * Prerequisite: Auth Middleware
 *
 * Create middleware.ts in project root:
 *
 * import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
 * import { NextResponse } from 'next/server'
 * import type { NextRequest } from 'next/server'
 *
 * export async function middleware(req: NextRequest) {
 *   const res = NextResponse.next()
 *   const supabase = createMiddlewareClient({ req, res })
 *
 *   await supabase.auth.getSession()
 *
 *   return res
 * }
 *
 * export const config = {
 *   matcher: ['/dashboard/:path*']
 * }
 *
 * This ensures:
 * - Auth session is available to server components
 * - Unauthenticated users are handled (redirect to /auth/login in page.tsx)
 * - RLS policies work correctly
 */

// ============================================================================
// 5. DATABASE SETUP
// ============================================================================

/**
 * Execute these SQL commands in Supabase SQL Editor:
 *
 * A. Create tables (if not already created in Task 1.1)
 *
 *    CREATE TABLE IF NOT EXISTS urls (
 *      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 *      user_id UUID NOT NULL REFERENCES auth.users(id),
 *      slug TEXT UNIQUE NOT NULL,
 *      original_url TEXT NOT NULL,
 *      title TEXT,
 *      created_at TIMESTAMP DEFAULT NOW()
 *    );
 *
 *    CREATE TABLE IF NOT EXISTS url_totals (
 *      url_id UUID PRIMARY KEY REFERENCES urls(id) ON DELETE CASCADE,
 *      total_clicks BIGINT DEFAULT 0,
 *      unique_visitors INT DEFAULT 0,
 *      last_click TIMESTAMP,
 *      updated_at TIMESTAMP DEFAULT NOW()
 *    );
 *
 *    CREATE TABLE IF NOT EXISTS analytics_events (
 *      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 *      url_id UUID NOT NULL REFERENCES urls(id) ON DELETE CASCADE,
 *      clicked_at TIMESTAMP DEFAULT NOW(),
 *      referrer TEXT,
 *      user_agent TEXT,
 *      ip_address_hash TEXT,
 *      country_code VARCHAR(2),
 *      device_type VARCHAR(10),
 *      browser TEXT,
 *      created_at TIMESTAMP DEFAULT NOW()
 *    );
 *
 * B. Create materialized view for hourly stats
 *
 *    CREATE MATERIALIZED VIEW url_stats_hourly AS
 *    SELECT
 *      url_id,
 *      DATE_TRUNC('hour', clicked_at) as hour,
 *      COUNT(*) as click_count,
 *      COUNT(CASE WHEN device_type = 'mobile' THEN 1 END) as mobile_clicks,
 *      COUNT(CASE WHEN device_type = 'desktop' THEN 1 END) as desktop_clicks
 *    FROM analytics_events
 *    GROUP BY url_id, DATE_TRUNC('hour', clicked_at)
 *    WITH DATA;
 *
 *    -- Refresh materialized view every hour (Task 3.2 job handles this)
 *
 * C. Create indexes for performance
 *
 *    CREATE INDEX idx_urls_user_id ON urls(user_id);
 *    CREATE INDEX idx_urls_slug ON urls(slug);
 *    CREATE INDEX idx_url_totals_url_id ON url_totals(url_id);
 *    CREATE INDEX idx_analytics_events_url_id ON analytics_events(url_id);
 *    CREATE INDEX idx_analytics_events_url_id_referrer
 *      ON analytics_events(url_id, referrer);
 *    CREATE INDEX idx_url_stats_hourly_url_id_hour
 *      ON url_stats_hourly(url_id, hour DESC);
 *
 * D. Enable Row Level Security (RLS)
 *
 *    ALTER TABLE urls ENABLE ROW LEVEL SECURITY;
 *    ALTER TABLE url_totals ENABLE ROW LEVEL SECURITY;
 *    ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
 *    ALTER TABLE url_stats_hourly ENABLE ROW LEVEL SECURITY;
 *
 * E. Create RLS policies
 *
 *    -- URLs: Users can only see their own URLs
 *    CREATE POLICY "Users can view their own URLs" ON urls
 *      FOR SELECT USING (auth.uid() = user_id);
 *
 *    CREATE POLICY "Users can create URLs" ON urls
 *      FOR INSERT WITH CHECK (auth.uid() = user_id);
 *
 *    -- URL Totals: Users can only see stats for their URLs
 *    CREATE POLICY "Users can view their URL stats" ON url_totals
 *      FOR SELECT
 *      USING (url_id IN (
 *        SELECT id FROM urls WHERE user_id = auth.uid()
 *      ));
 *
 *    -- Analytics Events: Users can only see events for their URLs
 *    CREATE POLICY "Users can view events for their URLs" ON analytics_events
 *      FOR SELECT
 *      USING (url_id IN (
 *        SELECT id FROM urls WHERE user_id = auth.uid()
 *      ));
 *
 *    -- Analytics View: Users can only see stats for their URLs
 *    CREATE POLICY "Users can view hourly stats for their URLs" ON url_stats_hourly
 *      FOR SELECT
 *      USING (url_id IN (
 *        SELECT id FROM urls WHERE user_id = auth.uid()
 *      ));
 *
 * F. Create RPC function for top referrers
 *
 *    CREATE OR REPLACE FUNCTION get_top_referrers(
 *      url_id_param UUID,
 *      limit INT DEFAULT 10
 *    )
 *    RETURNS TABLE (
 *      referrer TEXT,
 *      click_count BIGINT,
 *      percentage NUMERIC
 *    ) AS $$
 *    DECLARE
 *      total_clicks BIGINT;
 *    BEGIN
 *      SELECT COUNT(*) INTO total_clicks
 *      FROM analytics_events
 *      WHERE url_id = url_id_param
 *        AND clicked_at > NOW() - INTERVAL '30 days';
 *
 *      RETURN QUERY
 *      SELECT
 *        ae.referrer,
 *        COUNT(*) as click_count,
 *        ROUND(COUNT(*) * 100.0 / total_clicks, 2) as percentage
 *      FROM analytics_events ae
 *      WHERE ae.url_id = url_id_param
 *        AND ae.clicked_at > NOW() - INTERVAL '30 days'
 *      GROUP BY ae.referrer
 *      ORDER BY click_count DESC
 *      LIMIT limit;
 *    END;
 *    $$ LANGUAGE plpgsql;
 */

// ============================================================================
// 6. NAVIGATION INTEGRATION
// ============================================================================

/**
 * Example: Add link to analytics in your navbar/sidebar
 *
 * components/navigation.tsx:
 *
 * import Link from 'next/link'
 * import { BarChart3 } from 'lucide-react'
 *
 * export function NavBar() {
 *   return (
 *     <nav>
 *       <Link href="/dashboard/my-urls" className="flex items-center gap-2">
 *         <BarChart3 className="h-5 w-5" />
 *         Analytics
 *       </Link>
 *     </nav>
 *   )
 * }
 *
 * Or in URL management page:
 *
 * function UrlRow({ url }: { url: Url }) {
 *   return (
 *     <tr>
 *       <td>{url.slug}</td>
 *       <td>{url.click_count}</td>
 *       <td>
 *         <Link href={`/dashboard/${url.id}`}>
 *           View Analytics
 *         </Link>
 *       </td>
 *     </tr>
 *   )
 * }
 */

// ============================================================================
// 7. TESTING THE DASHBOARD
// ============================================================================

/**
 * Manual testing steps:
 *
 * 1. Create a shortened URL via API:
 *    POST /api/v1/urls
 *    { "original_url": "https://example.com", "custom_slug": "test123" }
 *
 * 2. Generate some test clicks:
 *    - Visit the shortened URL multiple times
 *    - Or use curl/Postman to simulate clicks
 *
 * 3. Navigate to dashboard:
 *    - http://localhost:3000/dashboard/[url-id]
 *    - Replace [url-id] with the ID returned from step 1
 *
 * 4. Verify displayed metrics:
 *    - Total Clicks: Should match number of clicks from step 2
 *    - Last Click: Should show recent timestamp
 *    - Device Breakdown: Should show 100% Desktop (or matched device)
 *    - Chart: Should show data points for clicked dates
 *
 * 5. Test error scenarios:
 *    - Access URL you don't own → Should show 404
 *    - Access without authentication → Should redirect to login
 *    - Navigate to nonexistent URL → Should show 404
 */

// ============================================================================
// 8. PERFORMANCE TUNING
// ============================================================================

/**
 * Monitoring & Optimization:
 *
 * A. Check query performance in Supabase
 *    - Go to SQL Editor
 *    - Run: EXPLAIN ANALYZE SELECT * FROM url_stats_hourly WHERE url_id = 'xxx'
 *    - Should see "Index Scan" not "Seq Scan"
 *
 * B. Monitor ISR effectiveness
 *    - Dashboard revalidates every 60 seconds
 *    - Monitor Supabase metrics for query count
 *    - Should see ~1 query per minute per URL (not per user)
 *
 * C. Adjust revalidation if needed
 *    - For high-traffic analytics: revalidate = 30
 *    - For low-traffic analytics: revalidate = 120
 *    - Location: app/dashboard/[id]/page.tsx
 *
 * D. Monitor bundle size
 *    - npm run build
 *    - Check .next/static/chunks for size
 *    - Should see minimal increase from Recharts (Recharts is ~45KB gzipped)
 */

// ============================================================================
// 9. TROUBLESHOOTING
// ============================================================================

/**
 * Common issues & solutions:
 *
 * Issue: "User doesn't have access to this URL"
 * Cause: RLS policy preventing access
 * Solution: Verify user owns the URL (check auth.uid() = user_id in database)
 *
 * Issue: Dashboard shows no data
 * Cause: Analytics events not being created, or materialized view not refreshed
 * Solution:
 *   - Verify analytics_events table has data: SELECT COUNT(*) FROM analytics_events
 *   - Check materialized view: SELECT * FROM url_stats_hourly LIMIT 1
 *   - Refresh view if needed: REFRESH MATERIALIZED VIEW url_stats_hourly
 *
 * Issue: Chart not rendering
 * Cause: Recharts library not installed, or hourly_data empty
 * Solution:
 *   - npm install recharts
 *   - Check console for errors
 *   - Verify hourlyData array in component has data
 *
 * Issue: Slow page load (>500ms)
 * Cause: Database queries slow, no indexes, or ISR not working
 * Solution:
 *   - Verify indexes exist (see Database Setup above)
 *   - Check if ISR caching is working (check _next/static in build)
 *   - Run EXPLAIN ANALYZE on slow queries
 *
 * Issue: "Failed to load stats" error message
 * Cause: Supabase connection error or missing RLS policies
 * Solution:
 *   - Check .env.local has correct Supabase credentials
 *   - Verify RLS policies are enabled (see Database Setup)
 *   - Check Supabase console for recent errors
 */

// ============================================================================
// 10. DEPLOYMENT CHECKLIST
// ============================================================================

/**
 * Before deploying to production:
 *
 * ✓ Database schema created and verified
 * ✓ RLS policies enabled and tested
 * ✓ Indexes created for performance
 * ✓ Environment variables set in production (Vercel, etc.)
 * ✓ Authentication middleware installed
 * ✓ npm run build succeeds without errors
 * ✓ npm run type-check passes (no TypeScript errors)
 * ✓ Manual testing completed:
 *   - Can create URLs
 *   - Can view analytics for own URLs
 *   - Cannot view analytics for other users' URLs
 *   - Chart displays data correctly
 *   - Metrics are accurate
 * ✓ Test in production environment
 * ✓ Monitor Supabase metrics for first week
 * ✓ Set up alerting for high query times or errors
 */

// ============================================================================
// 11. ADVANCED: CUSTOMIZATION
// ============================================================================

/**
 * To customize the dashboard:
 *
 * A. Change chart time period
 *    In page.tsx, modify the fetch date range:
 *
 *    const sevenDaysAgo = new Date();
 *    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
 *
 *    Change to:
 *
 *    const thirtyDaysAgo = new Date();
 *    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
 *
 * B. Add more referrers
 *    In TopReferrersContainer, change limit parameter:
 *
 *    const { data: referrers } = await supabase.rpc(
 *      'get_top_referrers',
 *      { url_id_param: urlId, limit: 20 }  // Changed from 10 to 20
 *    );
 *
 * C. Change color scheme
 *    In stats-cards.tsx and click-chart.tsx, update Tailwind color classes:
 *
 *    From: className="bg-blue-50"
 *    To: className="bg-indigo-50"
 *
 * D. Add additional metrics
 *    - Add new field to AnalyticsDashboardData interface (types/analytics.ts)
 *    - Fetch data in page.tsx
 *    - Create new StatsCard component
 */

export {};
