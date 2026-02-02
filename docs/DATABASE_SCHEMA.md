# Database Schema - URL Shortener with Analytics

## Architecture Strategy

```
TRADEOFF ANALYSIS:
┌─────────────────────────────────────────────────────────────────┐
│ REDIRECT PATH (HOT):                                            │
│ slug → URL lookup MUST be <50ms P95 (cached + indexed)         │
│ → Single table, optimized PK + caching                         │
│                                                                 │
│ ANALYTICS PATH (WARM):                                          │
│ Non-blocking async writes to clicks table                      │
│ → Separate table, batch insert optimization                    │
│                                                                 │
│ DASHBOARD QUERIES (COLD):                                       │
│ Aggregations with time-series data                             │
│ → Denormalized views + materialized views                      │
└─────────────────────────────────────────────────────────────────┘
```

## Table: `urls` (Core Redirect Data)

**Purpose**: Single source of truth for slug → target URL mapping
**Access Pattern**: ~95% reads, optimized for P95 <50ms latency

```sql
CREATE TABLE urls (
  -- Primary Key: Slug (SHORT, queryable, indexed)
  id BIGSERIAL PRIMARY KEY,
  slug VARCHAR(20) NOT NULL UNIQUE,

  -- Core Data
  original_url TEXT NOT NULL,
  title VARCHAR(255),
  description VARCHAR(500),
  custom_slug BOOLEAN DEFAULT FALSE,

  -- Metadata
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  expires_at TIMESTAMPTZ,

  -- Analytics Summary (denormalized for fast dashboard)
  total_clicks BIGINT DEFAULT 0,
  last_clicked_at TIMESTAMPTZ,

  -- Soft Delete
  deleted_at TIMESTAMPTZ,

  -- QR Code cached
  qr_code_url VARCHAR(512)
);

-- INDEXES FOR REDIRECT PATH
-- Index 1: Primary lookup by slug (MOST CRITICAL)
CREATE INDEX CONCURRENTLY idx_urls_slug_active
  ON urls(slug)
  WHERE deleted_at IS NULL
  INCLUDE (original_url, expires_at);

-- Index 2: Query by user + status (Dashboard)
CREATE INDEX CONCURRENTLY idx_urls_created_by_created_at
  ON urls(created_by, created_at DESC)
  WHERE deleted_at IS NULL;

-- Index 3: Expired URLs cleanup
CREATE INDEX CONCURRENTLY idx_urls_expires_at
  ON urls(expires_at)
  WHERE deleted_at IS NULL AND expires_at IS NOT NULL;

-- PARTITIONING STRATEGY (for future scale >100M records)
-- ALTER TABLE urls PARTITION BY RANGE (created_at);

COMMENT ON TABLE urls IS 'Core URL mapping table - optimized for read-heavy redirect queries';
COMMENT ON INDEX idx_urls_slug_active IS 'PRIMARY INDEX: Covers 95% of traffic (redirect path)';
```

## Table: `clicks` (Analytics Audit Log)

**Purpose**: Immutable audit log of all redirects
**Access Pattern**: Write-optimized (batch async), read for aggregations

```sql
CREATE TABLE clicks (
  -- Composite PK: Efficient batch inserts
  id BIGSERIAL PRIMARY KEY,
  url_id BIGINT NOT NULL REFERENCES urls(id) ON DELETE CASCADE,

  -- Request Metadata
  referrer VARCHAR(2048),
  user_agent VARCHAR(500),
  ip_address INET,

  -- Device Tracking (simplified)
  device_type VARCHAR(20), -- 'mobile', 'tablet', 'desktop', 'bot'
  os_name VARCHAR(50),
  browser_name VARCHAR(50),

  -- Geolocation (optional, from IP)
  country_code CHAR(2),
  city VARCHAR(100),

  -- Timestamp
  clicked_at TIMESTAMPTZ DEFAULT now() NOT NULL,

  -- Tracking Consent
  consent_given BOOLEAN DEFAULT FALSE
);

-- INDEXES FOR ANALYTICS
-- Index 1: Query by URL for dashboard
CREATE INDEX CONCURRENTLY idx_clicks_url_id_clicked_at
  ON clicks(url_id, clicked_at DESC);

-- Index 2: Time-series aggregation (by day)
CREATE INDEX CONCURRENTLY idx_clicks_clicked_at_date
  ON clicks(DATE(clicked_at));

-- Index 3: Device tracking
CREATE INDEX CONCURRENTLY idx_clicks_device_type
  ON clicks(device_type)
  WHERE device_type IS NOT NULL;

-- PARTITION STRATEGY (by month for easy retention)
CREATE TABLE clicks_2026_01 PARTITION OF clicks
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');

COMMENT ON TABLE clicks IS 'Immutable audit log - optimized for async batch writes and time-series queries';
```

## Table: `url_stats` (Materialized Cache)

**Purpose**: Pre-aggregated daily statistics for dashboard (refreshed hourly)
**Access Pattern**: Read-only (materialized view)

```sql
CREATE MATERIALIZED VIEW url_stats AS
  SELECT
    url_id,
    DATE(clicked_at) AS stat_date,
    COUNT(*) AS total_clicks,
    COUNT(DISTINCT ip_address) AS unique_ips,
    COUNT(DISTINCT CASE WHEN device_type = 'mobile' THEN 1 END) AS mobile_clicks,
    COUNT(DISTINCT CASE WHEN device_type = 'desktop' THEN 1 END) AS desktop_clicks,
    COUNT(DISTINCT country_code) AS unique_countries,
    MAX(clicked_at) AS last_click_at
  FROM clicks
  GROUP BY url_id, DATE(clicked_at);

-- REFRESH INDEX
CREATE INDEX idx_url_stats_url_id_date ON url_stats(url_id, stat_date DESC);

-- Refresh Strategy
-- REFRESH MATERIALIZED VIEW CONCURRENTLY url_stats;
-- ^ Run via scheduled job (hourly via pg_cron)
```

## Table: `url_events` (Real-time Event Stream - Optional)

**Purpose**: For future real-time dashboards (Kafka/Pub-Sub alternative)

```sql
CREATE TABLE url_events (
  id BIGSERIAL PRIMARY KEY,
  url_id BIGINT NOT NULL REFERENCES urls(id),
  event_type VARCHAR(50), -- 'click', 'share', 'create', 'delete'
  event_data JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX idx_url_events_url_id_created_at
  ON url_events(url_id, created_at DESC);
```

## Performance Characteristics

| Query | Expected P95 Latency | Index Used | Cache Level |
|-------|------------------|------------|-------------|
| `SELECT original_url FROM urls WHERE slug = ? AND deleted_at IS NULL` | <20ms | `idx_urls_slug_active` | Redis (app-level) |
| `SELECT SUM(total_clicks) FROM urls WHERE created_by = ?` | <100ms | `idx_urls_created_by_created_at` | Database-level |
| `SELECT * FROM url_stats WHERE url_id = ? ORDER BY stat_date DESC LIMIT 30` | <50ms | `idx_url_stats_url_id_date` | Application cache |

## Caching Strategy

```typescript
// REDIS CACHE LAYERS
const CACHE_KEYS = {
  // Layer 1: Short-lived (1 minute) - slug → URL mapping
  REDIRECT: `url:${slug}:redirect` // TTL: 60s

  // Layer 2: Medium-lived (1 hour) - user's URL list
  USER_URLS: `user:${userId}:urls` // TTL: 3600s

  // Layer 3: Long-lived (24 hours) - dashboard stats
  URL_STATS: `url:${urlId}:stats` // TTL: 86400s
};

// CACHE INVALIDATION
onClick(slug) {
  cache.delete(`url:${slug}:redirect`);
  // Async: update total_clicks + notify
}
```

## SQL Injection Prevention

```typescript
// ✅ ALWAYS USE: Parameterized Queries
const { data } = await supabase
  .from('urls')
  .select('original_url')
  .eq('slug', slug) // Parameterized
  .is('deleted_at', null)
  .single();

// ❌ NEVER DO: String concatenation
const url = `SELECT * FROM urls WHERE slug = '${slug}'`;
```

## Analytics Non-Blocking Strategy

```typescript
// REDIRECT HANDLER (SYNCHRONOUS - <50ms target)
export async function redirect(slug: string) {
  const url = await getUrlFromCache(slug);
  if (!url) throw new NotFoundError();

  // FIRE-AND-FORGET analytics
  recordClickAsync(slug); // Don't await

  return redirect(url.original_url);
}

// ANALYTICS HANDLER (ASYNCHRONOUS)
async function recordClickAsync(slug: string) {
  // Queue/batch writes to avoid blocking
  await analyticsQueue.push({
    url_id: slug,
    timestamp: Date.now(),
    metadata: extractMetadata(request)
  });
}

// BATCH INSERT (every 10s or 1000 events)
async function flushAnalyticsQueue() {
  const batch = analyticsQueue.splice(0, 1000);
  await supabase
    .from('clicks')
    .insert(batch)
    .catch(err => {
      // Retry logic / dead letter queue
      logger.error('Analytics batch failed', err);
    });
}
```

## Data Retention Policy

```
URLs Table:
- Active URLs: Forever (unless explicitly deleted)
- Deleted URLs (soft-deleted): 90 days archive, then hard delete

Clicks Table:
- Keep: 12 months rolling window
- Delete: Clicks older than 12 months (batch job nightly)
- GDPR: IP addresses anonymized after 7 days (last octet zeroed)
```

## Backup & Disaster Recovery

```sql
-- Daily snapshots to S3 (via pg_dump)
-- Backup Strategy:
--   - Full backup: Weekly (Sunday 02:00 UTC)
--   - Incremental: Daily (02:00 UTC)
-- Recovery RTO: <1 hour
-- Recovery RPO: <15 minutes (transaction log restore)

-- Point-in-time recovery enabled
ALTER SYSTEM SET wal_level = replica;
```
