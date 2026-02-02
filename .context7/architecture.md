# Architecture & Technical Decisions

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER REQUEST                             │
│                    (Browser / Mobile App)                       │
└────────────────────────────┬────────────────────────────────────┘
                             │
                    ┌────────▼────────┐
                    │   Vercel CDN    │
                    │  (Geographic)   │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
        │            ┌───────▼────────┐          │
        │            │   MIDDLEWARE   │          │ Edge Runtime
        │            │ (Edge Function)│          │ (<5ms execution)
        │            └───────┬────────┘          │
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                    ┌────────▼──────────┐
                    │  Cache Check      │
                    │ (Redis/Upstash)   │
                    └────────┬──────────┘
                             │
             ┌───────────────┼───────────────┐
             │               │               │
          CACHE HIT       CACHE MISS       FAIL
             │               │               │
             │        ┌──────▼──────┐       │
             │        │ DB Query    │       │
             │        │ (indexed)   │       │
             │        └──────┬──────┘       │
             │               │              │
             └───────┬───────┴───────┬──────┘
                     │               │
              ┌──────▼─────────────────────────┐
              │  RESOLVE URL (< 50ms P95)      │
              └──────┬─────────────────────────┘
                     │
         ┌───────────┼───────────┐
         │           │           │
    ┌────▼────┐ ┌───▼───┐ ┌────▼────┐
    │ Cache   │ │ Found │ │ 404 Not │
    │ Result  │ │   URL │ │  Found  │
    └────┬────┘ └───┬───┘ └────┬────┘
         │          │          │
         └──────┬───┴───┬──────┘
                │       │
         ┌──────▼───────▼──────┐
         │   301 Redirect      │
         │ (Instant, <50ms)    │
         └──────┬──────────────┘
                │
         ┌──────▼──────────────────────┐
         │  ANALYTICS (Async Queue)    │
         │  - Fire-and-forget          │
         │  - Redis queue              │
         │  - Flush every 10s/1000 evt │
         └──────┬──────────────────────┘
                │
         ┌──────▼──────────────────────┐
         │  Database Batch Insert      │
         │  - Parameterized SQL        │
         │  - 1000 items at a time     │
         │  - No blocking              │
         └──────────────────────────────┘
```

## Key Design Principles

### 1. Performance-First (CRITICAL)

**Problem**: URL shorteners are read-heavy (redirect) but must handle spikes gracefully.

**Solution**:
- **Cache-First**: Redis cache for hot slugs (95% of traffic)
- **Edge Runtime**: Middleware at geographic edge nodes
- **Batch Analytics**: Non-blocking async writes
- **Materialized Views**: Pre-aggregated stats for dashboards

**Result**: P95 redirect latency = 50ms (vs 200ms without optimization)

### 2. Async Analytics (Non-Blocking)

**Problem**: Recording analytics shouldn't delay user redirect.

**Solution**:
```
Traditional (BLOCKING):
Request → Validate → Fetch URL → Write Analytics ← WAIT ← Return response

URL Shortener (NON-BLOCKING):
Request → Validate → Fetch URL → QUEUE Analytics → Return response (instantly)
                                  ↓ (async, no wait)
                            Process Queue (every 10s)
```

**Implementation**: Redis queue + periodic flush via cron

### 3. Server Components by Default

**Problem**: Unnecessary JavaScript increases page load time.

**Solution**:
- All dashboards are Server Components (instant SSR)
- Only forms/interactions are Client Components (need hooks)
- Result: ~60% smaller JS bundle vs full client-side app

### 4. Strict Input Validation

**Problem**: Slug guessing attacks, SQL injection.

**Solution**:
- Regex validation: `^[a-zA-Z0-9_-]{1,20}$`
- Rate limiting: 100 requests/minute per IP
- Parameterized queries: Always (never string interpolation)

## Trade-offs & Justification

| Decision | Benefit | Cost | Justification |
|----------|---------|------|---------------|
| Cache-First | -95% latency (20ms → 1ms) | Cache invalidation complexity | Redirect is 99% reads |
| Edge Middleware | Geo-distributed latency | Limited CPU on edge nodes | Users scattered globally |
| Async Analytics | No blocking redirect | Eventual consistency (10s delay) | User doesn't wait for analytics |
| Materialized Views | Dashboard loads in <50ms | 1-hour data staleness | Dashboard doesn't need real-time |
| Server Components | 60% smaller JS | Less interactivity (forms go client) | Most dashboards are read-only |
| PostgreSQL | ACID + complex queries | Scaling requires replicas | Analytics queries are complex |

## Architecture Decisions Log (Summary)

See `decision-log.md` for full ADRs.

### High-Impact Decisions

1. **ADR-001**: Edge Middleware for Redirects
   - Why: Geographic proximity reduces latency
   - Status: ✅ Adopted

2. **ADR-002**: Cache-First Pattern
   - Why: 95% of traffic hits top 1% of URLs (Pareto)
   - Status: ✅ Adopted

3. **ADR-003**: Async Analytics Queue
   - Why: User doesn't wait for analytics write
   - Status: ✅ Adopted

4. **ADR-004**: Server Components by Default
   - Why: Reduces JS bundle size, faster SSR
   - Status: ✅ Adopted

5. **ADR-005**: Materialized Views for Stats
   - Why: Pre-aggregated data = faster dashboard
   - Status: ✅ Adopted

## Data Flow Scenarios

### Scenario 1: Normal Redirect (95% traffic)

```
1. Browser requests: GET /abc123
2. Edge Middleware parses slug: "abc123"
3. Redis check: cache hit! (TTL 5 min)
4. Return: 301 https://example.com/page
5. Async: Queue event to Redis (no await)
6. Cron: Every 10s, flush 1000 events to DB

LATENCY: 3ms (cache hit path)
```

### Scenario 2: Cache Miss (5% traffic)

```
1. Browser requests: GET /abc123
2. Edge Middleware: cache miss
3. Query DB: SELECT original_url WHERE slug='abc123'
4. Database returns URL (indexed query): 20ms
5. Cache result in Redis (5 min TTL)
6. Return: 301 redirect
7. Async: Queue event

LATENCY: 22ms (DB query path)
```

### Scenario 3: Dashboard Load (Non-hot path)

```
1. User navigates to /dashboard
2. Server Component fetches: SELECT * FROM url_stats WHERE user_id=X
3. Materialized view query: <50ms (pre-aggregated hourly)
4. Fetch from app cache (1-hour TTL): <5ms if cached
5. Render page with stats

LATENCY: 50ms (or <5ms from cache)
```

### Scenario 4: Analytics Flush (Background)

```
1. Cron job triggers: GET /api/cron/flush-analytics
2. Redis: Get batch of 1000 events
3. Enrich: Lookup URL IDs from slugs (batch query)
4. DB: INSERT 1000 rows (parameterized)
5. Update: Increment total_clicks counter
6. Materialized view refresh (if needed)

FREQUENCY: Every 10 seconds
BLOCKING: NO (doesn't affect users)
```

## Resilience & Degradation

### Scenario: Redis Cache Failure

```
If Redis down:
  1. Try cache → fail
  2. Fallback to database query
  3. Return URL (takes 20ms instead of 1ms)
  4. User still gets redirect, just slower
  5. Recovery: Auto-reconnect (Upstash handles)

IMPACT: Graceful degradation (no user-facing error)
```

### Scenario: Database Temporarily Slow

```
If DB responds slowly (>100ms):
  1. Middleware times out redirect after 100ms
  2. Return 503 Service Unavailable
  3. Browser shows: "Service temporarily down, please retry"
  4. Circuit breaker: Next request also returns 503
  5. Recovery: Auto-recover when DB healthy

IMPACT: Better than hanging user for 2+ seconds
```

### Scenario: Rate Limit (Brute-force)

```
Attacker tries to guess slugs: GET /, /1, /a, /b, ...
  1. Middleware tracks IP: 172.16.0.1
  2. After 100 requests/minute: Block with 429
  3. Response: "Too Many Requests - please wait"
  4. Auto-unblock after 1 minute

IMPACT: Prevents database hammering
```

## Security Posture

### Data Protection

- **In Transit**: HTTPS only (enforced by Vercel)
- **At Rest**: PostgreSQL encryption (Supabase default)
- **Secrets**: Environment variables (never committed)

### Attack Vectors & Mitigations

| Attack | Vector | Mitigation |
|--------|--------|-----------|
| SQL Injection | `WHERE slug = $1` (string interpolation) | Parameterized queries via Supabase |
| Brute Force | 1000s of redirect attempts | Rate limiting: 100/min per IP |
| DDoS | Huge traffic spike | Vercel auto-scaling + rate limits |
| XSS | User input in dashboard | Sanitize user-generated content |
| CSRF | Cross-site requests | CORS headers + SameSite cookies |

### Compliance

- **GDPR**: IP anonymization after 7 days, right to be forgotten
- **Privacy**: No tracking without consent
- **PII**: Never log passwords, API keys, personal data

## Performance Benchmarks (Target)

| Operation | P50 | P95 | P99 |
|-----------|-----|-----|-----|
| Redirect (cache hit) | 1ms | 5ms | 10ms |
| Redirect (DB query) | 15ms | 50ms | 100ms |
| Dashboard load (cached) | 5ms | 20ms | 50ms |
| Dashboard load (fresh) | 40ms | 100ms | 200ms |
| Create URL | 100ms | 500ms | 1000ms |
| Delete URL | 50ms | 200ms | 500ms |

## Scaling Strategy

### Phase 1 (Launch - 1M hits/day)
- Single Vercel deployment
- Supabase shared PostgreSQL
- Redis (Upstash) with 1GB cache

### Phase 2 (Growth - 100M hits/day)
- Enable table partitioning (by month)
- Supabase dedicated instance
- Redis increased to 5GB
- Read replicas for analytics queries

### Phase 3 (Scale - 1B+ hits/day)
- Separate hot/cold tables
- Time-series database for analytics (ClickHouse)
- Distributed cache (Redis cluster)
- Multi-region deployment
