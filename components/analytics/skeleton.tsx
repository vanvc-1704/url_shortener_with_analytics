/**
 * Analytics Skeleton Components
 *
 * Loading placeholders for analytics dashboard sections
 * Used with React Suspense for progressive rendering
 * Provides visual feedback while data is fetching
 */

/**
 * Skeleton for stats cards grid
 * Mimics the 1-4 column grid layout
 */
export function AnalyticsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="bg-slate-100 rounded-lg p-4 h-32 animate-pulse"
        >
          <div className="h-4 bg-slate-200 rounded w-24 mb-3" />
          <div className="h-8 bg-slate-200 rounded w-32 mb-2" />
          <div className="h-3 bg-slate-200 rounded w-28" />
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton for chart section
 */
export function ChartSkeleton() {
  return (
    <div className="bg-slate-100 rounded-lg p-6 h-80 animate-pulse">
      <div className="h-6 bg-slate-200 rounded w-32 mb-4" />
      <div className="h-64 bg-slate-200 rounded" />
    </div>
  );
}

/**
 * Skeleton for device breakdown section
 */
export function DeviceBreakdownSkeleton() {
  return (
    <div className="bg-slate-100 rounded-lg p-6 h-48 animate-pulse">
      <div className="h-6 bg-slate-200 rounded w-32 mb-4" />
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <div key={i}>
            <div className="h-4 bg-slate-200 rounded w-24 mb-2" />
            <div className="h-3 bg-slate-200 rounded w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for referrers table
 */
export function ReferrersSkeleton() {
  return (
    <div className="bg-slate-100 rounded-lg p-6 h-80 animate-pulse">
      <div className="h-6 bg-slate-200 rounded w-32 mb-4" />
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-10 bg-slate-200 rounded"
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Full page skeleton
 * Shows all sections at once during initial load
 */
export function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      {/* Header skeleton */}
      <div className="mb-8 max-w-6xl mx-auto">
        <div className="h-10 bg-slate-200 rounded w-64 mb-2 animate-pulse" />
        <div className="h-5 bg-slate-200 rounded w-48 animate-pulse" />
        <div className="h-4 bg-slate-200 rounded w-96 mt-3 animate-pulse" />
      </div>

      {/* Content area */}
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Stats section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="h-6 bg-slate-200 rounded w-24 mb-4 animate-pulse" />
          <AnalyticsSkeleton />
        </div>

        {/* Charts section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ChartSkeleton />
          </div>
          <div>
            <DeviceBreakdownSkeleton />
          </div>
        </div>

        {/* Referrers section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="h-6 bg-slate-200 rounded w-32 mb-4 animate-pulse" />
          <ReferrersSkeleton />
        </div>
      </div>
    </div>
  );
}
