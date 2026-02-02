# Constants & Targets Reference

## Performance Metrics (CRITICAL)

```typescript
// REDIRECT LATENCY (highest priority)
export const LATENCY = {
  REDIRECT_P50_MS: 10,           // Cache hit: sub-millisecond
  REDIRECT_P95_MS: 50,           // Target SLA
  REDIRECT_P99_MS: 100,          // Acceptable outlier
  ANALYTICS_P95_MS: 5,           // Non-blocking (fire-and-forget)
} as const;

// THROUGHPUT
export const THROUGHPUT = {
  PEAK_RPS: 10_000,              // 10,000 requests/second (spike)
  SUSTAINED_RPS: 1_000,          // 1,000 requests/second (baseline)
  CONCURRENT_USERS: 5_000,       // Simultaneous connections
  DB_CONNECTION_POOL: 50,        // Supabase limit
} as const;

// CACHE CONFIGURATION
export const CACHE = {
  TTL_REDIRECT: 5 * 60,          // 5 minutes: slug → URL mapping
  TTL_STATS: 60 * 60,            // 1 hour: dashboard stats
  TTL_NOT_FOUND: 60,             // 1 minute: 404 cache
  TTL_SESSION: 24 * 60 * 60,     // 24 hours: user session
  HIT_RATIO_TARGET: 0.95,        // 95% of requests from cache
} as const;

// ANALYTICS QUEUE
export const ANALYTICS = {
  BATCH_SIZE: 1_000,             // Flush when queue reaches 1000
  FLUSH_INTERVAL_SECONDS: 10,    // Or every 10 seconds
  MAX_QUEUE_SIZE: 10_000,        // Max items before overflow
  RETENTION_MONTHS: 12,          // Keep 12 months rolling
  GDPR_ANONYMIZE_DAYS: 7,        // Anonymize IP after 7 days
} as const;

// RATE LIMITING
export const RATE_LIMIT = {
  REDIRECT_PER_MINUTE_PER_IP: 100,    // 100 redirects/minute
  CREATE_URL_PER_HOUR_PER_USER: 1000, // 1000 URLs/hour
  DASHBOARD_API_PER_MINUTE: 500,      // 500 requests/minute
} as const;
```

## Data Limits

```typescript
export const LIMITS = {
  // URL Configuration
  SLUG_MIN_LENGTH: 1,
  SLUG_MAX_LENGTH: 20,
  URL_MAX_LENGTH: 2048,
  TITLE_MAX_LENGTH: 255,
  DESCRIPTION_MAX_LENGTH: 500,

  // Response Sizes
  MAX_DASHBOARD_ROWS: 10_000,
  MAX_ANALYTICS_EXPORT_ROWS: 1_000_000,

  // QR Code
  QR_CODE_SIZE_PIXELS: 200,

  // Expiration
  MAX_EXPIRATION_DAYS: 365 * 10,  // 10 years max
  MIN_EXPIRATION_HOURS: 1,        // 1 hour minimum
} as const;
```

## Validation Patterns

```typescript
// SLUG VALIDATION
export const SLUG_REGEX = /^[a-zA-Z0-9_-]{1,20}$/;
export const SLUG_DESCRIPTION = 'Alphanumeric, underscore, dash. 1-20 characters.';

// URL VALIDATION
export const VALID_URL_PROTOCOLS = ['http:', 'https:'];
export const FORBIDDEN_DOMAINS = [
  'bit.ly',
  'tinyurl.com',
  'short.link', // Prevent redirect loops
];

// Device Type Detection
export const DEVICE_TYPES = ['mobile', 'tablet', 'desktop', 'bot'] as const;
export const OS_NAMES = ['Windows', 'macOS', 'Linux', 'Android', 'iOS', 'Unknown'] as const;
export const BROWSER_NAMES = ['Chrome', 'Firefox', 'Safari', 'Edge', 'Unknown'] as const;
```

## HTTP Status Codes (Semantic)

```typescript
export const STATUS = {
  // Success
  SUCCESS: 200,                  // GET succeeded
  CREATED: 201,                  // POST succeeded
  ACCEPTED: 202,                 // Async operation accepted

  // Redirect
  MOVED_PERMANENTLY: 301,        // Stable URLs (cached by browser)
  MOVED_TEMPORARILY: 302,        // For testing/campaigns (not cached)
  NOT_MODIFIED: 304,             // Etag match

  // Client Error
  BAD_REQUEST: 400,              // Invalid slug/URL format
  UNAUTHORIZED: 401,             // Missing auth token
  FORBIDDEN: 403,                // No permission to access
  NOT_FOUND: 404,                // Slug doesn't exist
  CONFLICT: 409,                 // Slug already exists (create)
  TOO_MANY_REQUESTS: 429,        // Rate limited

  // Server Error
  INTERNAL_ERROR: 500,           // Unexpected error
  SERVICE_UNAVAILABLE: 503,      // Database/cache down
} as const;
```

## API Response Format (Standard)

```typescript
// Success Response
export const SUCCESS_RESPONSE = {
  status: 'success',
  data: {
    // Resource-specific fields
  },
  meta?: {
    timestamp: 'ISO-8601',
    requestId: 'uuid',
  }
} as const;

// Error Response
export const ERROR_RESPONSE = {
  status: 'error',
  error: {
    code: 'ERROR_CODE',           // e.g., 'SLUG_INVALID', 'RATE_LIMITED'
    message: 'Human readable',     // e.g., 'Invalid slug format'
    details?: 'Additional info',   // Optional: what went wrong
  },
  meta?: {
    timestamp: 'ISO-8601',
    requestId: 'uuid',
  }
} as const;

// Pagination Response
export const PAGINATED_RESPONSE = {
  status: 'success',
  data: [],
  pagination: {
    total: 100,
    page: 1,
    perPage: 20,
    totalPages: 5,
  }
} as const;
```

## Database Query Patterns

```typescript
// REDIRECT QUERY (Most critical, indexed)
export const QUERY_REDIRECT = `
  SELECT original_url, expires_at
  FROM urls
  WHERE slug = $1 AND deleted_at IS NULL
  LIMIT 1
`;
// Index: idx_urls_slug_active
// Expected: <20ms (or <1ms from cache)

// DASHBOARD STATS (Materialized view)
export const QUERY_DASHBOARD_STATS = `
  SELECT
    stat_date,
    total_clicks,
    unique_ips,
    mobile_clicks,
    desktop_clicks
  FROM url_stats
  WHERE url_id = $1
  ORDER BY stat_date DESC
  LIMIT 30
`;
// Index: idx_url_stats_url_id_date
// Expected: <50ms

// BATCH INSERT ANALYTICS (Optimized)
export const QUERY_INSERT_CLICKS = `
  INSERT INTO clicks (url_id, referrer, user_agent, ip_address, device_type, country_code, clicked_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7), ...
  ON CONFLICT DO NOTHING
`;
// Expected: Batch 1000 items in <100ms
```

## Monitoring & Alerting Thresholds

```typescript
export const ALERTS = {
  // Performance
  REDIRECT_P95_THRESHOLD_MS: 100,        // Alert if > 100ms
  REDIRECT_ERROR_RATE_THRESHOLD: 0.01,   // Alert if > 1%
  CACHE_HIT_RATIO_THRESHOLD: 0.85,       // Alert if < 85%

  // Reliability
  DB_RESPONSE_TIME_THRESHOLD_MS: 500,    // Alert if > 500ms
  REDIS_CONNECTION_FAILURES: 5,          // Alert after 5 failures

  // Security
  RATE_LIMIT_TRIGGERED_THRESHOLD: 10,    // Alert after 10 blocks/min
  SQL_ERROR_THRESHOLD: 5,                // Alert after 5 SQL errors

  // Business
  ERROR_RATE_THRESHOLD: 0.001,           // Alert if > 0.1%
  ANALYTICS_QUEUE_SIZE_THRESHOLD: 5000,  // Alert if > 5000 pending
} as const;
```

## Environment Configuration

```typescript
// VERCEL ENVIRONMENT
export const ENV = {
  NODE_ENV: 'production' | 'development' | 'test',
  NEXT_PUBLIC_SUPABASE_URL: 'string',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'string',
  SUPABASE_SERVICE_ROLE_KEY: 'string (secret)',
  REDIS_URL: 'string',
  REDIS_TOKEN: 'string (secret)',
  CRON_SECRET: 'string (secret)',
  ENVIRONMENT_REGION: 'us-east-1' | 'eu-west-1' | 'ap-southeast-1',
} as const;
```

## Deployment Regions

```typescript
export const REGIONS = {
  PRIMARY: 'us-east-1',        // Default
  SECONDARY: 'eu-west-1',      // GDPR compliance
  TERTIARY: 'ap-southeast-1',  // Asia traffic
} as const;

export const REGION_LATENCY_TARGET = {
  'us-east-1': 20,      // ms
  'eu-west-1': 30,      // ms (slightly higher due to distance)
  'ap-southeast-1': 40, // ms (highest allowable)
} as const;
```

## Cost Estimation

```typescript
export const COST_ESTIMATES = {
  // Per 1 million redirects
  VERCEL_FUNCTIONS_PER_1M: 0.50,    // $0.50
  SUPABASE_DB_PER_1M_QUERIES: 2.00, // $2.00
  REDIS_CACHE_PER_1M: 0.25,         // $0.25
  CDN_BANDWIDTH_PER_1M: 0.05,       // $0.05

  // Estimated monthly (1B redirects/month baseline)
  MONTHLY_TOTAL_1B_REDIRECTS: 2_500, // $2,500 ~= 1 cent per 1000 redirects
} as const;
```

## SLA & Compliance

```typescript
export const SLA = {
  UPTIME_TARGET: 0.999,              // 99.9% (8.76 hours/month down)
  MTTC_HOURS: 1,                     // Mean Time To Confirm: 1 hour
  MTTR_HOURS: 4,                     // Mean Time To Resolve: 4 hours

  // Compliance
  GDPR_COMPLAINT_DEADLINE_DAYS: 30,  // 30 days to respond
  DATA_DELETION_DEADLINE_DAYS: 30,   // 30 days to delete
} as const;
```

## Feature Flags

```typescript
export const FEATURES = {
  ENABLE_ANALYTICS: true,
  ENABLE_QR_CODE: true,
  ENABLE_CUSTOM_DOMAIN: false,        // Phase 2
  ENABLE_API_KEY_AUTH: false,         // Phase 2
  ENABLE_BULK_CREATE: false,          // Phase 2
  ENABLE_WEBHOOK_NOTIFICATIONS: false, // Phase 3
} as const;
```
