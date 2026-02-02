# Non-Functional Requirements (NFR) - URL Shortener with Analytics

## Performance Requirements

### Redirect Latency (CRITICAL)

| Metric | Target | Rationale |
|--------|--------|-----------|
| P50 Latency | <20ms | User perception of "instant" |
| P95 Latency | <50ms | 95% of users experience snappy redirect |
| P99 Latency | <100ms | Outlier acceptable, but monitored |
| Cache Hit Ratio | >95% | Reduces database queries |

**How Achieved**:
- Redis caching layer at app level (hot slugs)
- Optimized database index on `urls(slug)`
- Edge Runtime on Vercel/Cloudflare for geographic proximity
- Middleware for instant slug→URL lookup

**Monitoring**:
```typescript
// Dashboard metric (Vercel Analytics / Sentry)
- histogram: redirect_latency_ms
- threshold alert: P95 > 100ms triggers page
```

### Throughput & Concurrency

| Metric | Target | Rationale |
|--------|--------|-----------|
| Peak Throughput | 10,000 requests/second | Peak traffic during viral campaigns |
| Concurrent Connections | 5,000 active sessions | Simultaneous users |
| Database Connection Pool | 50-100 connections | Supabase max recommended |

**How Achieved**:
- Stateless API (scales horizontally)
- Connection pooling (PgBouncer mode via Supabase)
- Read-only queries (cached, no write locks)
- Batch analytics writes (non-blocking)

**Load Test Scenarios**:
```bash
# Scenario 1: Redirect spike (80% of traffic)
k6 run load-test.js --vus 500 --duration 5m --target-endpoint /api/redirect

# Scenario 2: Dashboard queries (10% of traffic)
--target-endpoint /api/analytics

# Scenario 3: URL creation (10% of traffic)
--target-endpoint /api/urls --ramp-up 2m
```

### Database Performance

| Query | P95 Latency | Goal |
|-------|------------|------|
| Slug lookup | <10ms | Redis hit (cache layer) or DB hit with index |
| Dashboard stats (30 days) | <200ms | Materialized view + app cache |
| User's URL list | <100ms | Indexed by user_id |
| Create new URL | <500ms | Including validation + cache invalidation |

## Scalability Requirements

### Horizontal Scaling

```
Architecture:
┌─────────────────────────────────────────┐
│ Vercel Functions (Auto-scaling)         │
│ - Redirect: 10,000+ concurrent          │
│ - Analytics: Async queue-based          │
└─────────────────────────────────────────┘
         ↓ (Cloud Function Invocation)
┌─────────────────────────────────────────┐
│ Redis Cache Layer (5GB)                 │
│ - Hot slugs (1K most popular URLs)      │
│ - Session data (analytics batch queue)  │
└─────────────────────────────────────────┘
         ↓ (Parameterized Queries)
┌─────────────────────────────────────────┐
│ Supabase PostgreSQL (Optimized)         │
│ - 100M+ URLs support (with partitioning)│
│ - 10B+ clicks (time-series optimized)   │
└─────────────────────────────────────────┘
```

### Data Growth Projections

| Year 1 | URLs | Total Clicks | Database Size |
|--------|------|-------------|----------------|
| Month 1 | 10K | 100K | 50MB |
| Month 6 | 500K | 10M | 2GB |
| Month 12 | 2M | 100M | 10GB |

**Scaling Actions**:
- Year 1 (>50M clicks): Enable table partitioning by month
- Year 2 (>500M clicks): Separate hot/cold tables
- Year 2+: Read replicas for reporting queries

## Security Requirements

### SQL Injection Prevention

**MANDATORY**: All queries MUST use parameterized queries.

```typescript
// ✅ CORRECT: Parameterized
const { data } = await supabase
  .from('urls')
  .select()
  .eq('slug', userInput);

// ❌ FORBIDDEN: String interpolation
const query = `SELECT * FROM urls WHERE slug = '${userInput}'`;
```

**Enforcement**:
- ESLint rule: `@typescript-eslint/no-eval`
- Code review: Flag any template literals in SQL
- Automated scanning: SAST tool (Snyk/Semgrep)

### Brute-Force Protection (Slug Guessing)

**Threat**: Attacker tries to guess short slugs (e.g., `/a`, `/b`, `/1`)

**Mitigation**:

```typescript
// Rate Limiting by IP (Middleware)
export const middleware = (request: NextRequest) => {
  const ip = request.headers.get('x-forwarded-for');
  const redisKey = `rate:${ip}:redirects`;

  return rateLimit(redisKey, {
    limit: 100,          // 100 requests per
    window: '1m',        // 1 minute
    statusCode: 429      // Too Many Requests
  });
};

// Additional: CAPTCHA on repeated 404s
if (notFound && retries > 5) {
  return challengeWithCaptcha();
}
```

**Monitoring**:
- Alert if single IP > 50 404s/minute
- Automatically block IPs exceeding threshold

### Input Validation & XSS Prevention

```typescript
// Slug validation: alphanumeric + underscore (20 char max)
const SLUG_REGEX = /^[a-zA-Z0-9_-]{1,20}$/;
if (!SLUG_REGEX.test(slug)) {
  throw new ValidationError('Invalid slug format');
}

// URL validation: Must be valid HTTP(S)
const urlValidator = z.string().url().startsWith('http');
if (!urlValidator.safeParse(originalUrl).success) {
  throw new ValidationError('Invalid URL');
}

// XSS Prevention: Sanitize user inputs in dashboard
const sanitizedTitle = DOMPurify.sanitize(userInput);
```

### Authentication & Authorization

```typescript
// Middleware: Verify JWT from Supabase Auth
export async function verifyUser(request: NextRequest) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return null;

  const { data, error } = await supabase.auth.getUser(token);
  return data?.user || null;
}

// Authorization: Users can only access their own URLs
export async function isOwner(urlId: string, userId: string) {
  const { data } = await supabase
    .from('urls')
    .select('created_by')
    .eq('id', urlId)
    .single();

  return data?.created_by === userId;
}
```

## Availability & Uptime

| SLA Tier | Target | Response Time |
|----------|--------|----------------|
| Production | 99.9% (8.76 hours/month downtime) | <1 hour mean time to recovery |
| Acceptable | 99.5% (21.6 hours/month downtime) | <4 hours recovery |

**How Achieved**:
- Multi-region deployment (Vercel in US, EU, APAC)
- Database failover (Supabase HA replication)
- Circuit breaker pattern for Redis fallback
- Graceful degradation (if cache fails, hit DB directly)

```typescript
// Circuit Breaker: Fallback if Redis down
async function getUrl(slug: string) {
  try {
    // Try cache first
    const cached = await redis.get(`url:${slug}`);
    if (cached) return JSON.parse(cached);
  } catch (err) {
    logger.warn('Redis unavailable, using database');
  }

  // Fallback to database
  return await supabase
    .from('urls')
    .select('original_url')
    .eq('slug', slug)
    .single();
}
```

## Compliance & Data Privacy

### GDPR Compliance

```sql
-- User Rights: Right to be forgotten
DELETE FROM clicks WHERE ip_address = $1;
DELETE FROM urls WHERE created_by = $1;

-- IP Address Anonymization (after 7 days)
UPDATE clicks
SET ip_address = host(set_masklen(ip_address::inet, 24))
WHERE clicked_at < NOW() - INTERVAL '7 days';
```

### Consent Management

```typescript
// Before analytics write:
if (!userConsent) {
  // Don't track: Skip PII collection
  analyticsQueue.push({
    url_id,
    timestamp,
    // NOT included: ip_address, user_agent details
  });
}
```

## Monitoring & Observability

### Key Metrics (Instrumenting)

```typescript
// Latency distribution
Histogram('redirect_latency_ms', [10, 50, 100, 500, 1000]);

// Throughput
Counter('redirects_total', { status: '200' | '404' | '429' });

// Cache hit ratio
Counter('cache_hits', { status: 'hit' | 'miss' });

// Error rate
Counter('errors_total', { error_type: 'sql_error' | 'validation_error' });
```

### Alerting Rules

```yaml
# Alert if P95 latency > 100ms
- alert: HighRedirectLatency
  expr: histogram_quantile(0.95, redirect_latency_ms) > 100
  for: 5m
  severity: critical

# Alert if error rate > 1%
- alert: HighErrorRate
  expr: rate(errors_total[5m]) > 0.01
  severity: warning

# Alert if cache hit ratio < 85%
- alert: LowCacheHitRatio
  expr: cache_hits / (cache_hits + cache_misses) < 0.85
  severity: warning
```

## Testing Requirements

### Load Testing (Before Production)

```bash
# Run before each release
yarn test:load

# Expected results:
# - P95 latency: < 50ms
# - Error rate: < 0.1%
# - Cache hit ratio: > 95%
```

### Chaos Engineering

```typescript
// Simulate Redis failure
chaos.injectFailure('redis', { probability: 0.1 });

// Simulate database slowdown
chaos.injectLatency('database', { ms: 500 });

// Verify graceful degradation
expect(systemLatency).toBeLessThan(200); // 4x normal but acceptable
```

## Cost Optimization

| Resource | Estimated Monthly Cost | Optimization |
|----------|----------------------|--------------|
| Vercel Functions | $50-150 | Auto-scale, no baseline cost |
| Supabase Database | $100-300 | Materialized views reduce queries |
| Redis Cache | $30-50 | Reduces database load |
| CDN (Cloudflare) | $20-50 | Edge caching for assets |
| Total | $200-550/month | ~1 cent per 1000 redirects |
