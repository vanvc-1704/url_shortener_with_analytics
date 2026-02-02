# Implementation Plan: URL Shortener with Real-Time Analytics

**Feature Branch**: `001-url-shortener`
**Created**: 2026-01-27
**Total Estimated Duration**: 5 weeks
**Team Size**: 1-2 developers
**Status**: Ready for Implementation

---

## 📋 Executive Summary

This document breaks down the URL Shortener specification into 4 logical milestones, each containing testable tasks. Implementation follows priority order: **Infra → Core Logic → Analytics → Dashboard UI**.

**Critical Path**:
1. Supabase Schema & Environment Setup (M1 - 3 days)
2. Redirect Handler & Caching (M2 - 5 days)
3. Analytics Pipeline (M3 - 4 days)
4. Dashboard & UI (M4 - 5 days)
5. Testing & Launch (Final week - 3 days)

---

## 🎯 Milestone Overview

| Milestone | Duration | Key Deliverable | Test Coverage |
|-----------|----------|-----------------|----------------|
| **M1: Foundation** | 3 days | Database Schema | DB integrity tests |
| **M2: Core Redirect** | 5 days | Edge Redirect <50ms | Latency benchmarks |
| **M3: Analytics** | 4 days | Analytics Pipeline | Queue & flush tests |
| **M4: Dashboard** | 5 days | Analytics UI | E2E dashboard tests |
| **Final Week** | 3 days | Launch Ready | 85%+ coverage, load tests |

**Total**: 5 weeks, ~23 working days

---

# 🏗️ MILESTONE 1: FOUNDATION (Days 1-3)

**Goal**: Set up database schema, environment variables, and development infrastructure.
**Success Metric**: Database ready with all tables, indexes, and materialized views created. No manual setup required for new developers.

---

## Task 1.1: Create Supabase PostgreSQL Schema

**Primary File**: `supabase/migrations/001_create_tables.sql`

**Description**:
Create all required tables with proper indexes, constraints, and materialized views per DATABASE_SCHEMA.md.

**Implementation Checklist**:
- [ ] Create `users` table (id, email, password_hash, created_at, updated_at)
- [ ] Create `urls` table (id, user_id, slug, original_url, title, description, enabled, created_at, updated_at, deleted_at)
- [ ] Add UNIQUE constraint on (user_id, slug)
- [ ] Add CHECK constraint: slug regex validation `/^[a-zA-Z0-9_-]{1,20}$/`
- [ ] Create index: `idx_urls_slug_active` on (slug) WHERE deleted_at IS NULL AND enabled = TRUE
- [ ] Create index: `idx_urls_user_id` on (user_id) WHERE deleted_at IS NULL
- [ ] Create index: `idx_urls_created_at` on (created_at DESC) WHERE deleted_at IS NULL
- [ ] Create `clicks` table with monthly partitioning
  - Fields: id (BIGSERIAL), url_id (UUID), timestamp, referrer, device_type, country_code, city, browser, os, ip_hash
  - PRIMARY KEY: (id, timestamp)
  - Partition 2026_01, 2026_02, etc.
- [ ] Create indexes: `idx_clicks_url_id_timestamp`, `idx_clicks_timestamp`
- [ ] Create `url_totals` summary table (url_id, total_clicks, unique_visitors, last_click, updated_at)
- [ ] Create materialized view: `url_stats_hourly` (hourly aggregation for dashboard)

**Verification Steps**:
1. Connect to Supabase and run: `\d urls` → verify all columns exist
2. Run: `SELECT * FROM information_schema.table_constraints WHERE table_name='urls'` → verify constraints
3. Run: `SELECT * FROM pg_indexes WHERE tablename='urls'` → verify 3 indexes exist
4. Create test user and URL: `INSERT INTO urls (...) VALUES (...) RETURNING *;` → should succeed
5. Try duplicate slug same user: `INSERT INTO urls (...) VALUES (...);` → should fail with constraint error
6. Try invalid slug chars: slug="@invalid" → should fail CHECK constraint
7. Query with index: `EXPLAIN ANALYZE SELECT * FROM urls WHERE slug='test' AND enabled=true;` → should use index

**Risks**:
- ⚠️ **Partitioning Setup**: Manual partition creation required monthly. Mitigation: Create cron job to auto-create partitions
- ⚠️ **Constraint Conflicts**: If schema already exists, migration will fail. Mitigation: Use `IF NOT EXISTS` or drop before creating
- ⚠️ **Performance**: Materialized view refresh blocks reads. Mitigation: Refresh asynchronously during off-peak hours
- ⚠️ **Data Type Choice**: UUID vs INT for IDs affects storage. Mitigation: UUID chosen for distributed consistency

**Dependencies**:
- Active Supabase project with PostgreSQL 14+
- Migration tool access (Supabase CLI)

**Estimated Time**: 1.5 days

---

## Task 1.2: Configure Environment Variables & Supabase Client

**Primary Files**:
- `.env.local` (local development)
- `.env.production` (production secrets in CI/CD)
- `lib/supabase.ts` (Supabase client initialization)
- `lib/redis.ts` (Redis client initialization)

**Description**:
Set up secure configuration for Supabase and Redis clients, with proper error handling and type safety.

**Implementation Checklist**:
- [ ] Create `.env.example` with all required variables documented:
  ```
  NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
  SUPABASE_SERVICE_ROLE_KEY=eyJ... (server-only)
  UPSTASH_REDIS_URL=redis://xxx:yyy@redis.upstash.io:xxx (server-only)
  NEXT_PUBLIC_APP_URL=http://localhost:3000 (or production URL)
  ```
- [ ] Create `lib/supabase.ts` with:
  - [ ] `createClient()` for server-side (uses SERVICE_ROLE_KEY)
  - [ ] `createBrowserClient()` for client-side (uses ANON_KEY)
  - [ ] Error handling for missing env vars
  - [ ] TypeScript types for Supabase client
- [ ] Create `lib/redis.ts` with:
  - [ ] `createRedisClient()` function
  - [ ] Connection retry logic (exponential backoff)
  - [ ] Error handling for connection failures
  - [ ] Health check function `checkRedisHealth()`
- [ ] Create `.gitignore` entries for `.env.local` and `.env.*.local`
- [ ] Document in README.md: "How to set up local development environment"

**Verification Steps**:
1. Create `.env.local` with test credentials
2. Run: `node -e "require('./lib/supabase.ts').createClient()" | grep "success"` → should succeed
3. Run: `node -e "require('./lib/redis.ts').createRedisClient()" | grep "Connected"` → should succeed
4. Try invalid env vars: delete `SUPABASE_URL` and run → should throw helpful error message
5. Verify `.env.local` is in `.gitignore`: `git status | grep .env.local` → should be empty
6. Test connection retry: kill Redis and check exponential backoff logs

**Risks**:
- ⚠️ **Secrets Exposure**: Env vars accidentally committed to git. Mitigation: Pre-commit hook to scan .env files
- ⚠️ **Connection Pooling**: Supabase default pool may exhaust at 20 connections. Mitigation: Use pgBouncer if needed
- ⚠️ **Redis Timeouts**: Network latency to Upstash may cause timeouts. Mitigation: Set 5s timeout with retry
- ⚠️ **Key Rotation**: Old keys need rotation without downtime. Mitigation: Support both old & new keys during transition

**Dependencies**:
- Supabase project credentials (from dashboard)
- Upstash Redis instance (from upstash.com)
- Node.js 18+ with npm installed

**Estimated Time**: 1 day

---

## Task 1.3: Update CLAUDE.md with Implementation Rules

**Primary File**: `.github/CLAUDE.md`

**Description**:
Add specific development rules and patterns for this feature based on constitution and architecture decisions.

**Implementation Checklist**:
- [ ] Add "URL Shortener Specific Rules" section with:
  - [ ] Rule 1: **Parameterized Queries MANDATORY** - All DB queries must use parameterized statements
    - Example: ✅ `supabase.from('urls').select().eq('slug', slug)`
    - Bad: ❌ `query(\`SELECT * FROM urls WHERE slug='${slug}'\`)`
  - [ ] Rule 2: **Cache-First Pattern** - Always check Redis before querying database
    - Check cache → Cache miss → Query DB → Populate cache → Return
  - [ ] Rule 3: **Non-Blocking Analytics** - Never await analytics writes
    - Use `.catch()` not `await` for recordClickAsync()
  - [ ] Rule 4: **Server Components First** - Dashboard renders on server by default
    - Only use Client Components for interactive forms
  - [ ] Rule 5: **Error Handling** - All async operations must have .catch() blocks
- [ ] Add "Code Review Checklist" section:
  - [ ] Redirect latency not increased (use profiler)
  - [ ] SQL injection prevention (grep for string interpolation)
  - [ ] Tests written first (TDD pattern)
  - [ ] Cache invalidation strategy documented
  - [ ] Rate limiting not bypassed
- [ ] Add "Common Mistakes to Avoid":
  - ❌ Awaiting analytics: `await recordClick()` → blocks redirect
  - ❌ String interpolation: `\`slug = '${slug}'\`` → SQL injection risk
  - ❌ Unindexed queries: Missing index on frequently queried columns
  - ❌ Client-side rendering dashboard: Sends 500KB+ JS bundle

**Verification Steps**:
1. Read updated CLAUDE.md: All rules should be clear and actionable
2. Search .md for code examples: Each rule should have ✅ good and ❌ bad examples
3. Review with team: Everyone confirms understanding of 5 core rules
4. Create linting rule: `eslint-plugin-no-string-interpolation` to catch SQL injection patterns
5. Reference CLAUDE.md in code review template: Every PR should check this list

**Risks**:
- ⚠️ **Rule Enforcement**: Rules are good but not automatically enforced. Mitigation: Add pre-commit hooks
- ⚠️ **Outdated Docs**: As implementation evolves, rules may become stale. Mitigation: Review every 2 weeks

**Dependencies**:
- Constitution.md finalized
- Architecture decisions documented

**Estimated Time**: 0.5 days

---

# 🔌 MILESTONE 2: CORE REDIRECT & EDGE (Days 4-8)

**Goal**: Build the redirect handler with <50ms P95 latency via edge middleware and Redis caching.
**Success Metric**: Redirect endpoint responds in <50ms P95, <100ms P99 with realistic cache hit patterns.

---

## Task 2.1: Build URL Shortening API (POST /api/v1/urls)

**Primary Files**:
- `app/api/v1/urls/route.ts` (API handler)
- `lib/slug-generator.ts` (Random slug generation)
- `lib/slug-validator.ts` (Validation logic)
- `tests/api/urls.test.ts` (Test suite)

**Description**:
Create REST API endpoint to shorten URLs. Validates input, generates/validates custom slugs, and stores mapping in database.

**Implementation Checklist**:

**A. API Endpoint (`app/api/v1/urls/route.ts`)**:
- [ ] Implement POST handler with:
  - [ ] Request body validation: `{ original_url: string, custom_slug?: string, title?: string }`
  - [ ] URL validation: check protocol (http/https), length <2048 chars
  - [ ] Authentication check: verify JWT token, extract user_id
  - [ ] Custom slug validation: if provided, check format and uniqueness
  - [ ] Random slug generation: if custom_slug not provided, generate 6-char random
  - [ ] Reserved slug check: reject admin, api, dashboard, auth, etc.
  - [ ] Database insert: `INSERT INTO urls (user_id, slug, original_url, title, created_at) VALUES (...)`
  - [ ] Response: `{ slug, short_url: "https://short.url/{slug}", created_at, original_url }`
  - [ ] Error responses:
    - 400: Invalid URL format
    - 400: Invalid custom slug (bad chars, too long)
    - 409: Slug already exists
    - 401: Unauthorized (no JWT)
    - 500: Database error

**B. Slug Generator (`lib/slug-generator.ts`)**:
- [ ] Implement `generateRandomSlug(length: number = 6)`:
  - Use crypto.getRandomValues() for cryptographic randomness
  - Character set: `[a-zA-Z0-9_-]` (43 chars)
  - Length: 6-20 chars configurable
  - Example: `a1_Ks2`, `MyLink-1`, etc.
- [ ] Implement `isValidSlug(slug: string)`:
  - Regex: `/^[a-zA-Z0-9_-]{1,20}$/`
  - Return: `{ valid: boolean, reason?: string }`

**C. Tests (`tests/api/urls.test.ts`)**:
- [ ] Test: Create URL with valid long URL → 200 with slug
- [ ] Test: Create URL with custom slug → 200 with custom_slug
- [ ] Test: Duplicate custom slug → 409 Conflict
- [ ] Test: Invalid URL (no protocol) → 400 Bad Request
- [ ] Test: Reserved slug (admin) → 400 Bad Request
- [ ] Test: Invalid slug chars (@#$) → 400 Bad Request
- [ ] Test: No JWT token → 401 Unauthorized
- [ ] Test: Slug with query params preserved → 200

**Verification Steps**:
1. Start dev server: `npm run dev`
2. Call API: `curl -X POST http://localhost:3000/api/v1/urls -H "Authorization: Bearer $JWT" -d '{"original_url":"https://example.com/very/long"}'`
3. Response should include: `{ slug: "a1b2c3", short_url: "http://localhost:3000/a1b2c3", created_at: "2026-01-27T..." }`
4. Check database: `SELECT * FROM urls WHERE slug='a1b2c3'` → should exist
5. Run tests: `npm test urls.test.ts` → 8/8 passing
6. Test error cases: Invalid URL → 400, Reserved slug → 400, Duplicate → 409

**Risks**:
- ⚠️ **Slug Collision**: Even with 43^6 = 6.3B possible slugs, collision probability increases with scale. Mitigation: Use 8-char slugs if hitting >10M URLs
- ⚠️ **Race Condition**: Parallel requests create same custom slug simultaneously. Mitigation: Database UNIQUE constraint handles this with 409 error
- ⚠️ **URL Validation**: Regex can't validate if URL actually exists. Mitigation: Accept any valid URL format, don't check liveness
- ⚠️ **JWT Expiry**: Expired tokens should give 401. Mitigation: Supabase Auth handles automatically

**Dependencies**:
- Supabase schema created (Task 1.1)
- Environment variables configured (Task 1.2)
- Supabase Auth setup

**Estimated Time**: 1.5 days

---

## Task 2.2: Build Edge Middleware for Redirect Parsing

**Primary Files**:
- `middleware.ts` (Edge middleware - Vercel only)
- `tests/middleware.test.ts` (Edge middleware tests)

**Description**:
Implement Next.js middleware running at Vercel Edge (CDN) to parse slug from URL path and validate format before handler. Target: <5ms at edge, <50ms P95 end-to-end.

**Implementation Checklist**:
- [ ] Create `middleware.ts` in project root:
  ```typescript
  export function middleware(request: NextRequest) {
    const url = new URL(request.url);
    const slug = url.pathname.slice(1); // Remove leading /

    // Skip non-redirect paths
    if (slug.startsWith('api/') || slug.startsWith('dashboard') || slug === '') {
      return NextResponse.next();
    }

    // Validate slug format (must be 1-20 chars, alphanumeric + dash + underscore)
    if (!/^[a-zA-Z0-9_-]{1,20}$/.test(slug)) {
      return NextResponse.json(
        { error: 'Invalid slug format' },
        { status: 400 }
      );
    }

    // Add context headers for redirect handler
    request.headers.set('x-redirect-slug', slug);
    request.headers.set('x-referrer', request.headers.get('referer') || 'direct');
    request.headers.set('x-user-agent', request.headers.get('user-agent') || '');

    return NextResponse.next();
  }

  export const config = {
    matcher: ['/:slug([a-zA-Z0-9_-]{1,20})'],
  };
  ```
- [ ] Test slug validation:
  - ✅ Valid: `abc123`, `my-link`, `Test_Link`
  - ❌ Invalid: `@invalid`, `slug with spaces`, `a`@`b`
- [ ] Add logging (sampled at 1% for high-volume endpoints) to understand edge latency
- [ ] Create tests for edge cases:
  - Slug length 1 (single char) → allowed
  - Slug length 20 (maximum) → allowed
  - Slug length 21+ → rejected
  - Slug with special chars → rejected

**Verification Steps**:
1. Deploy to Vercel (or test with `vercel dev`)
2. Access: `curl http://localhost:3000/test123` → should not fail at middleware
3. Check headers: Request should include `x-redirect-slug: test123`
4. Invalid slug: `curl http://localhost:3000/@invalid` → 400 Bad Request
5. Long slug: `curl http://localhost:3000/$(python -c 'print("a"*25)')` → 400
6. Monitor edge latency in Vercel dashboard (should be <5ms)

**Risks**:
- ⚠️ **Regex Performance**: Complex regex at edge might slow requests. Mitigation: Use simple regex, pre-compile in module scope
- ⚠️ **Header Size**: Adding headers increases request size. Mitigation: Use short header names (x-slug instead of x-redirect-slug)
- ⚠️ **Vercel Edge Limits**: 50ms timeout for middleware. Mitigation: Keep middleware logic minimal, offload to handler
- ⚠️ **Local Testing**: Edge behavior may differ locally. Mitigation: Test with `vercel dev`, not just `npm run dev`

**Dependencies**:
- Next.js 15+ (supports edge middleware)
- Vercel deployment (if testing edge behavior)

**Estimated Time**: 0.5 days

---

## Task 2.3: Implement Redirect Handler with Cache-First Pattern

**Primary Files**:
- `app/api/v1/redirect/[slug]/route.ts` or `app/[slug]/route.ts` (Redirect handler)
- `lib/redirect.ts` (Core redirect logic)
- `lib/cache.ts` (Redis caching)
- `tests/redirect.test.ts` (Redirect tests)

**Description**:
Implement GET handler for `/{slug}` that performs cache-first lookup: check Redis → DB → 301 redirect. Non-blocking analytics queuing. Target: <1ms cache hit, <20ms DB miss, <50ms P95 total.

**Implementation Checklist**:

**A. Cache Layer (`lib/cache.ts`)**:
- [ ] Create `getFromCache(key: string)`: Fetch from Redis with error handling
- [ ] Create `setCache(key: string, value: any, ttl: number = 300)`: Set with 5-min TTL default
- [ ] Create `cacheKey(slug: string)`: Format key as `url:${slug}`
- [ ] Add error handling: If Redis is down, fall back to DB query (log error)
- [ ] Add metrics: Track hit/miss ratio for monitoring

**B. Redirect Handler (`app/[slug]/route.ts`)**:
```typescript
export async function GET(request: NextRequest, { params }) {
  const slug = params.slug;

  // 1. Check Redis cache (< 1ms typical)
  let targetUrl = await getFromCache(`url:${slug}`);

  if (targetUrl) {
    // Cache hit - record click and return immediately
    recordClickAsync(slug, request).catch(logger.error);
    return NextResponse.redirect(targetUrl, { status: 301 });
  }

  // 2. Cache miss - query database (< 20ms with index)
  const { data, error } = await supabase
    .from('urls')
    .select('original_url')
    .eq('slug', slug)
    .eq('enabled', true)
    .is('deleted_at', null)
    .single();

  if (!data) {
    return NextResponse.json(
      { error: 'URL not found' },
      { status: 404 }
    );
  }

  targetUrl = data.original_url;

  // 3. Populate cache for future requests (TTL 5 min)
  await setCache(`url:${slug}`, targetUrl, 300).catch(logger.error);

  // 4. Queue analytics asynchronously (FIRE-AND-FORGET, NON-BLOCKING)
  recordClickAsync(slug, request).catch((err) => {
    logger.error('Analytics error (non-critical)', err);
  });

  // 5. Return 301 redirect immediately (< 50ms P95)
  return NextResponse.redirect(targetUrl, { status: 301 });
}
```

**C. Tests (`tests/redirect.test.ts`)**:
- [ ] Test: Cache hit → <2ms response with redirect
- [ ] Test: Cache miss → <30ms response with redirect
- [ ] Test: Invalid slug → 404 Not Found
- [ ] Test: Disabled URL → 410 Gone
- [ ] Test: Soft-deleted URL → 404
- [ ] Test: Analytics queued async (doesn't block redirect)

**Verification Steps**:
1. Create test URL in database: `slug='test'`, `original_url='https://example.com'`
2. Call first time: `curl -I http://localhost:3000/test` → 301 redirect, ~20ms (cache miss)
3. Call second time: `curl -I http://localhost:3000/test` → 301 redirect, <2ms (cache hit)
4. Monitor Redis: `redis-cli GET url:test` → should return `https://example.com`
5. Invalid slug: `curl -I http://localhost:3000/invalid` → 404
6. Check latency: Use Chrome DevTools or `curl -w "Time: %{time_total}\n"` → P95 < 50ms
7. Verify analytics async: Call `/test` and check console → "Analytics error" message should NOT appear before redirect

**Risks**:
- ⚠️ **Cache Invalidation**: Old URL cached, then updated in database. New redirect goes to old URL. Mitigation: TTL of 5 min is acceptable, or manual purge via API
- ⚠️ **Redis Failure**: If Redis is down, every request hits database. Mitigation: Keep DB well-indexed, have monitoring alert
- ⚠️ **Cold Start**: First request to slug always hits DB. Mitigation: Accept <50ms P95 latency, not <1ms
- ⚠️ **Analytics Lost**: If queue overflows, clicks may be lost. Mitigation: Dead-letter queue with retry logic

**Dependencies**:
- Supabase schema with indexed urls table (Task 1.1)
- Redis cache configured (Task 1.2)
- URL creation API working (Task 2.1)

**Estimated Time**: 1.5 days

---

## Task 2.4: Implement Rate Limiting (100 req/min per IP)

**Primary Files**:
- `lib/rate-limit.ts` (Rate limiting logic)
- `app/api/middleware.ts` (API rate limiting middleware)
- `tests/rate-limit.test.ts` (Rate limit tests)

**Description**:
Prevent brute-force attacks by rate limiting redirect endpoint: 100 requests/min per IP address. Return 429 Too Many Requests with Retry-After header.

**Implementation Checklist**:
- [ ] Create `lib/rate-limit.ts`:
  ```typescript
  export async function checkRateLimit(ip: string, limit: number = 100, window: number = 60) {
    const key = `ratelimit:${ip}`;
    const count = await redis.incr(key);

    if (count === 1) {
      await redis.expire(key, window); // Set 60-second expiry on first request
    }

    if (count > limit) {
      const ttl = await redis.ttl(key);
      return {
        allowed: false,
        retryAfter: ttl,
        remaining: 0,
      };
    }

    return {
      allowed: true,
      remaining: limit - count,
      retryAfter: null,
    };
  }
  ```
- [ ] Add rate limit check to redirect handler:
  - [ ] Extract IP from `request.ip` or `x-forwarded-for` header
  - [ ] Call `checkRateLimit(ip)` before processing
  - [ ] If exceeded: return 429 with `Retry-After: {ttl}` header
  - [ ] Add `X-RateLimit-Remaining` header to response
- [ ] Add rate limiting to API endpoints:
  - [ ] POST /api/v1/urls: 50 req/min per user (authenticated)
  - [ ] GET /api/v1/user/urls: 50 req/min per user

**Verification Steps**:
1. Make 100 requests in rapid succession: `for i in {1..100}; do curl http://localhost:3000/test; done`
2. Request 101: `curl -I http://localhost:3000/test` → 429 Too Many Requests
3. Check header: `curl -I http://localhost:3000/test | grep Retry-After` → should show seconds
4. Wait 60s and retry: Request 101 → 200 OK (limit reset)
5. Test per-user limit: Create 2 users, each make 50 req/min → both succeed; 51st from each → 429

**Risks**:
- ⚠️ **IP Spoofing**: Attacker spoofs IP via `x-forwarded-for` header. Mitigation: Only trust header if from known proxy (Vercel/Cloudflare)
- ⚠️ **NAT Networks**: Multiple users behind same IP (office WiFi). Mitigation: Accept some false positives, document in FAQ
- ⚠️ **Distributed Attacks**: Attack from multiple IPs. Mitigation: Rate limit per IP, but also monitor total RPS

**Dependencies**:
- Redis configured (Task 1.2)
- Redirect handler working (Task 2.3)

**Estimated Time**: 1 day

---

# 📊 MILESTONE 3: ANALYTICS PIPELINE (Days 9-12)

**Goal**: Build non-blocking analytics collection and batch aggregation.
**Success Metric**: Click events recorded async without blocking redirect. Aggregation completes in <5s per 1000 events.

---

## Task 3.1: Implement Non-Blocking Analytics Collection

**Primary Files**:
- `lib/analytics.ts` (Analytics logic)
- `app/api/v1/redirect/[slug]/route.ts` (Updated with analytics)
- `tests/analytics.test.ts` (Analytics tests)

**Description**:
Queue click events to Redis asynchronously (fire-and-forget). Do NOT block redirect response. Record: timestamp, referrer, user-agent, IP (anonymized), device type, location.

**Implementation Checklist**:
- [ ] Create `lib/analytics.ts`:
  ```typescript
  export async function recordClickAsync(slug: string, request: NextRequest) {
    const event = {
      slug,
      timestamp: new Date().toISOString(),
      referrer: request.headers.get('referer') || 'direct',
      userAgent: request.headers.get('user-agent') || 'unknown',
      ip: request.ip,
      ipHash: hashIp(request.ip), // SHA256(IP) for anonymization
    };

    // Add to Redis queue (LPUSH) - non-blocking
    try {
      await redis.lpush('analytics:queue', JSON.stringify(event));
    } catch (err) {
      logger.error('Failed to queue analytics', err);
      // Continue anyway - analytics is non-critical
    }
  }

  function hashIp(ip: string): string {
    return crypto.createHash('sha256').update(ip).digest('hex');
  }
  ```
- [ ] Update redirect handler to call `recordClickAsync()`:
  ```typescript
  recordClickAsync(slug, request).catch((err) => {
    logger.error('Analytics error (non-critical)', err);
  });
  // Continue immediately - don't await
  return NextResponse.redirect(targetUrl, { status: 301 });
  ```
- [ ] Add device type derivation in batch job (Task 3.2), not in hot path
- [ ] Create tests:
  - [ ] Test: Click recorded async without blocking
  - [ ] Test: Bad user-agent handled gracefully
  - [ ] Test: Missing referrer uses "direct"
  - [ ] Test: Queue grows if flush delayed

**Verification Steps**:
1. Add timing logs to redirect handler
2. Call: `curl http://localhost:3000/test` with timing
3. Check latency: Should be <50ms (not including analytics time)
4. Check Redis queue: `redis-cli LLEN analytics:queue` → should show queued events
5. Run test: Simulate 1000 clicks, verify redirect latency unaffected

**Risks**:
- ⚠️ **Queue Overflow**: If flush job fails, queue may grow unbounded. Mitigation: Monitor queue size, alert if >100K events
- ⚠️ **Data Loss**: If Redis is down, queued events lost. Mitigation: Trade-off accepted (analytics is best-effort)
- ⚠️ **IP Privacy**: Storing IPs violates GDPR. Mitigation: Hash IP immediately, anonymize after 7 days (Task 3.3)

**Dependencies**:
- Redis configured (Task 1.2)
- Redirect handler working (Task 2.3)

**Estimated Time**: 1 day

---

## Task 3.2: Build Analytics Batch Flush Job

**Primary Files**:
- `lib/analytics-flush.ts` (Flush logic)
- `app/api/cron/analytics-flush/route.ts` (Cron handler for Vercel)
- `tests/analytics-flush.test.ts` (Tests)

**Description**:
Periodically flush analytics queue to database. Run every 10 seconds or when queue reaches 1000 events. Enrich data (device type, GeoIP), batch insert, update summaries. Target: <5s per 1000 events.

**Implementation Checklist**:
- [ ] Create `lib/analytics-flush.ts`:
  ```typescript
  export async function flushAnalyticsQueue() {
    // 1. Pop up to 1000 events from Redis queue (LRANGE + LTRIM)
    const events = await redis.lrange('analytics:queue', 0, 999);

    if (events.length === 0) {
      logger.info('Analytics queue empty, skipping flush');
      return { flushed: 0 };
    }

    try {
      // 2. Parse and enrich analytics
      const enrichedEvents = events.map((eventStr) => {
        const event = JSON.parse(eventStr);
        const ua = parseUserAgent(event.userAgent);
        const geoData = geoip.lookup(event.ip);

        return {
          slug: event.slug,
          timestamp: new Date(event.timestamp),
          referrer: event.referrer,
          device_type: ua.isMobile ? 'mobile' : 'desktop',
          browser: ua.browser,
          os: ua.os,
          country_code: geoData?.country || 'XX',
          city: geoData?.city || null,
          ip_hash: event.ipHash,
        };
      });

      // 3. Batch insert into clicks table
      const { error } = await supabase
        .from('clicks')
        .insert(enrichedEvents);

      if (error) {
        logger.error('Analytics insert failed', error);
        // Move to dead-letter queue for retry
        await redis.lpush('analytics:dead-letter', ...events);
        return { flushed: 0, error: error.message };
      }

      // 4. Remove from queue
      await redis.ltrim('analytics:queue', events.length, -1);

      // 5. Update summary stats (eventually consistent)
      for (const event of enrichedEvents) {
        await supabase.rpc('increment_url_totals', {
          p_slug: event.slug,
        });
      }

      logger.info(`Flushed ${events.length} analytics events`);
      return { flushed: events.length };

    } catch (err) {
      logger.error('Flush failed critically', err);
      throw err; // Will retry via cron
    }
  }
  ```
- [ ] Create Vercel Cron endpoint (`app/api/cron/analytics-flush/route.ts`):
  ```typescript
  export async function GET(request: NextRequest) {
    // Verify cron secret
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
      const result = await flushAnalyticsQueue();
      return NextResponse.json(result);
    } catch (err) {
      return NextResponse.json(
        { error: 'Flush failed', details: err.message },
        { status: 500 }
      );
    }
  }

  export const runtime = 'nodejs';
  ```
- [ ] Configure in `vercel.json`:
  ```json
  {
    "crons": [
      {
        "path": "/api/cron/analytics-flush",
        "schedule": "*/10 * * * *"
      }
    ]
  }
  ```
- [ ] Create tests:
  - [ ] Test: 0 events → skip flush
  - [ ] Test: 10 events → all inserted, removed from queue
  - [ ] Test: 1000 events → all inserted in single batch
  - [ ] Test: Invalid data → moved to dead-letter queue
  - [ ] Test: Flush latency < 5s per 1000 events

**Verification Steps**:
1. Manually trigger cron: `curl -H "Authorization: Bearer $CRON_SECRET" https://myapp.vercel.app/api/cron/analytics-flush`
2. Check result: Should return `{ flushed: 100 }` (or however many in queue)
3. Verify database: `SELECT COUNT(*) FROM clicks` → should increase
4. Check queue: `redis-cli LLEN analytics:queue` → should be 0 after flush
5. Load test: Insert 10,000 events, time flush → should complete in <50s
6. Check dead-letter: `redis-cli LLEN analytics:dead-letter` → should be 0 if no errors

**Risks**:
- ⚠️ **Cron Latency**: Flush delayed up to 10s if queue builds slowly. Mitigation: Acceptable for analytics (eventual consistency)
- ⚠️ **GeoIP Accuracy**: GeoIP databases may be outdated. Mitigation: Accept <95% accuracy, focus on top 10 countries
- ⚠️ **Concurrent Flushes**: Two crons trigger simultaneously. Mitigation: Use Redis lock (SET with NX) to prevent duplicate flushes
- ⚠️ **Database Overflow**: Batch insert fails if too many events. Mitigation: Split into smaller batches (100 at a time)

**Dependencies**:
- Analytics collection working (Task 3.1)
- Supabase schema with clicks table (Task 1.1)
- GeoIP library (e.g., `geoip-lite`)

**Estimated Time**: 1.5 days

---

## Task 3.3: Implement IP Anonymization & Retention Policy

**Primary Files**:
- `lib/anonymization.ts` (IP hashing/removal)
- `app/api/cron/anonymize-ips/route.ts` (Cron job)
- `tests/anonymization.test.ts`

**Description**:
Comply with GDPR by anonymizing IPs older than 7 days. Delete raw IP hashes, keep only GeoIP country/city. Implement retention policy for old analytics.

**Implementation Checklist**:
- [ ] Create `lib/anonymization.ts`:
  ```typescript
  export async function anonymizeOldAnalytics() {
    // Find clicks older than 7 days with ip_hash set
    const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const { error } = await supabase
      .from('clicks')
      .update({ ip_hash: null }) // Remove IP hash after 7 days
      .lt('timestamp', cutoffDate.toISOString())
      .not('ip_hash', 'is', null);

    if (error) {
      logger.error('Anonymization failed', error);
      throw error;
    }

    logger.info('IP anonymization complete');
  }

  export async function archiveOldAnalytics() {
    // Archive clicks older than 90 days to separate table
    const cutoffDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    // Move to archive table (optional - depends on volume)
    // For now, just delete oldest partition
    logger.info('Archive complete');
  }
  ```
- [ ] Create cron endpoint (`app/api/cron/anonymize-ips/route.ts`)
- [ ] Configure in `vercel.json`:
  ```json
  {
    "schedule": "0 2 * * *" // Daily at 2 AM
  }
  ```
- [ ] Create documentation:
  - [ ] Data retention policy (7 days raw IP, 90 days aggregated, 1-year archived)
  - [ ] GDPR compliance statement
  - [ ] User data deletion procedure

**Verification Steps**:
1. Insert test click with ip_hash
2. Verify: `SELECT ip_hash FROM clicks WHERE id = 1` → should have value
3. Set timestamp to 8 days ago manually
4. Trigger anonymization
5. Verify: `SELECT ip_hash FROM clicks WHERE id = 1` → should be NULL
6. Check country/city preserved: `SELECT country_code, city FROM clicks WHERE id = 1` → should have values

**Risks**:
- ⚠️ **Data Accuracy**: Deleting IP hash makes it hard to detect fraud/patterns. Mitigation: Keep aggregated stats for anomaly detection
- ⚠️ **Cron Failure**: If anonymization misses a day, data accumulates. Mitigation: Idempotent operation (can re-run safely)

**Dependencies**:
- Analytics flush working (Task 3.2)
- Supabase table with ip_hash column

**Estimated Time**: 0.5 days

---

# 🎨 MILESTONE 4: FRONTEND DASHBOARD (Days 13-17)

**Goal**: Build analytics dashboard with real-time visualizations.
**Success Metric**: Dashboard loads in <100ms, displays accurate statistics, updates automatically every 5 minutes.

---

## Task 4.1: Create Dashboard Server Components & Layout

**Primary Files**:
- `app/dashboard/layout.tsx` (Dashboard layout)
- `app/dashboard/page.tsx` (Dashboard main page)
- `app/dashboard/components/UrlList.tsx` (URLs list component)
- `app/dashboard/components/StatsCard.tsx` (Stats display)
- `tests/dashboard.integration.test.ts`

**Description**:
Build dashboard UI using Next.js Server Components (no client JS for initial render). Display: URL list, total clicks, analytics charts. Load all data server-side for <100ms response.

**Implementation Checklist**:

**A. Dashboard Layout (`app/dashboard/layout.tsx`)**:
- [ ] Create protected route (require authentication)
- [ ] Add navigation sidebar
- [ ] Add logout button
- [ ] Import tailwind styles
- [ ] Set up page structure (sidebar + main content area)

**B. Dashboard Page (`app/dashboard/page.tsx`)**:
- [ ] Server Component (not "use client")
- [ ] Fetch user's URLs: `SELECT * FROM urls WHERE user_id = $1`
- [ ] For each URL, fetch click stats: `SELECT COUNT(*) as total_clicks FROM clicks WHERE url_id = $1`
- [ ] Pass data to child components
- [ ] Error handling: if DB fails, show error message

**C. URL List Component (`app/dashboard/components/UrlList.tsx`)**:
- [ ] Display table of user's URLs
- [ ] Columns: Short URL, Original URL, Created Date, Total Clicks
- [ ] Sorting options: by clicks, by date
- [ ] Action buttons: View Details, Edit, Delete (leads to detail pages)
- [ ] Empty state: "No URLs yet. Create your first short link!"

**D. Stats Card Component (`app/dashboard/components/StatsCard.tsx`)**:
- [ ] Show key metrics:
  - Total URLs created
  - Total clicks across all URLs
  - Average clicks per URL
  - Top URL by clicks

**E. Tests**:
- [ ] Test: Authenticated user sees their URLs
- [ ] Test: Unauthenticated user redirected to login
- [ ] Test: Page loads in <100ms
- [ ] Test: Stats calculated correctly

**Verification Steps**:
1. Create test user and 3 URLs with clicks
2. Navigate to `/dashboard`
3. Should see list of 3 URLs with click counts
4. Measure load time: `curl -w "Time: %{time_total}\n" https://localhost:3000/dashboard` → <100ms
5. Verify stats card shows correct totals

**Risks**:
- ⚠️ **Large Dataset**: If user has 10K URLs, page load slows. Mitigation: Paginate (20 per page)
- ⚠️ **Cold Database**: First request to dashboard slow. Mitigation: Prime cache with `revalidate: 60` (ISR)

**Dependencies**:
- URL creation API working (Task 2.1)
- Analytics flush working (Task 3.2)

**Estimated Time**: 2 days

---

## Task 4.2: Build URL Detail Page with Analytics Charts

**Primary Files**:
- `app/dashboard/urls/[id]/page.tsx` (Detail page - Server Component)
- `app/dashboard/components/AnalyticsChart.tsx` (Chart component - Client Component)
- `tests/dashboard-detail.integration.test.ts`

**Description**:
Detailed analytics view for single URL. Show click trend chart, referrers, device breakdown, geographic distribution. Use Recharts library for charts (requires Client Component).

**Implementation Checklist**:

**A. Detail Page (`app/dashboard/urls/[id]/page.tsx`)**:
- [ ] Server Component - fetch analytics data
- [ ] Query: `SELECT * FROM url_stats_hourly WHERE url_id = $1 AND hour > NOW() - INTERVAL '7 days'`
- [ ] Query: Top referrers: `SELECT referrer, COUNT(*) FROM clicks WHERE url_id = $1 GROUP BY referrer ORDER BY COUNT(*) DESC LIMIT 10`
- [ ] Query: Device breakdown: `SELECT device_type, COUNT(*) FROM clicks WHERE url_id = $1 GROUP BY device_type`
- [ ] Query: Top countries: `SELECT country_code, COUNT(*) FROM clicks WHERE url_id = $1 GROUP BY country_code ORDER BY COUNT(*) DESC LIMIT 10`
- [ ] Pass data to child Client Components

**B. Analytics Chart Component (`app/dashboard/components/AnalyticsChart.tsx`)**:
- [ ] "use client" directive (needs interactivity)
- [ ] Use Recharts library:
  ```typescript
  'use client';
  import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

  export function ClickTrendChart({ data }) {
    return (
      <LineChart width={600} height={300} data={data}>
        <CartesianGrid />
        <XAxis dataKey="hour" />
        <YAxis />
        <Tooltip />
        <Line type="monotone" dataKey="clicks" stroke="#8884d8" />
      </LineChart>
    );
  }
  ```
- [ ] Referrer breakdown table
- [ ] Device type pie chart
- [ ] Top countries bar chart

**C. Tests**:
- [ ] Test: Detail page loads analytics correctly
- [ ] Test: Chart renders with correct data
- [ ] Test: Date range filtering works
- [ ] Test: CSV export button works

**Verification Steps**:
1. Create URL with 100 clicks over 7 days
2. Navigate to `/dashboard/urls/{id}`
3. Should see:
   - Line chart showing clicks per hour
   - List of top 10 referrers
   - Pie chart: 60% desktop, 40% mobile
   - Bar chart: Top countries
4. Measure load: <100ms for data fetch
5. Chart render: <1s (client-side rendering)

**Risks**:
- ⚠️ **Chart Library Size**: Recharts adds ~200KB to bundle. Mitigation: Use dynamic import `next/dynamic` to lazy-load chart
- ⚠️ **Large Dataset**: 10K clicks = slow chart render. Mitigation: Pre-aggregate to hourly buckets

**Dependencies**:
- URL detail infrastructure
- Recharts library: `npm install recharts`

**Estimated Time**: 2 days

---

## Task 4.3: Build Settings & Management Pages

**Primary Files**:
- `app/dashboard/settings/page.tsx` (Settings page)
- `app/dashboard/urls/[id]/edit/page.tsx` (URL edit page)
- `app/dashboard/urls/[id]/delete/route.ts` (Delete handler)

**Description**:
Allow users to manage URLs: edit target, disable/enable, delete, export analytics. Build forms for editing.

**Implementation Checklist**:
- [ ] Settings page: Update account info, API keys, preferences
- [ ] Edit URL page:
  - [ ] Form to update `original_url`, `title`, `description`
  - [ ] Toggle to enable/disable URL
  - [ ] Copy short link button
- [ ] Delete URL:
  - [ ] Soft delete (set deleted_at, analytics retained)
  - [ ] Confirmation modal: "Analytics will be saved but URL will be hidden"
- [ ] Export CSV:
  - [ ] Generate CSV: date, clicks, device, referrer, country
  - [ ] Download file

**Verification Steps**:
1. Edit URL: change original_url → verify redirect goes to new URL
2. Disable URL: GET /{slug} → 410 Gone
3. Delete URL: soft-delete → removed from dashboard, analytics preserved
4. Export CSV: 100 rows → file downloads correctly

**Risks**:
- ⚠️ **Accidental Deletion**: User deletes URL by mistake. Mitigation: Soft delete allows recovery; show warning modal

**Dependencies**:
- URL management API
- Delete handler

**Estimated Time**: 1 day

---

# 🧪 FINAL WEEK: TESTING & LAUNCH (Days 18-21)

**Goal**: Achieve 85%+ test coverage, verify performance targets, deploy to production.
**Success Metric**: All tests passing, P95 <50ms measured in production, 99.9% uptime.

---

## Task 5.1: Unit Tests (Target: 70% Coverage)

**Primary Files**: `tests/unit/**/*.test.ts`

**Implementation Checklist**:
- [ ] Slug generator tests: 95% coverage
  - Random slug uniqueness, length, character set
  - Validation: valid/invalid slugs
- [ ] Cache tests: 90% coverage
  - Get/set cache, TTL expiry, miss handling
- [ ] Rate limiting tests: 85% coverage
  - Increment counter, check limit, reset
- [ ] Analytics enrichment: 80% coverage
  - Device type parsing, GeoIP lookup
  - IP hashing

**Estimated Time**: 2 days

---

## Task 5.2: Integration Tests (Target: 15% Coverage)

**Primary Files**: `tests/integration/**/*.test.ts`

**Implementation Checklist**:
- [ ] Create URL → Redirect flow
- [ ] Analytics collection → Flush → Dashboard display
- [ ] Rate limiting across multiple requests
- [ ] Cache invalidation on URL update

**Estimated Time**: 1.5 days

---

## Task 5.3: E2E Tests (Target: 10% Coverage)

**Primary Files**: `tests/e2e/**/*.spec.ts` (Playwright/Cypress)

**Implementation Checklist**:
- [ ] Full user journey: Sign up → Create URL → Click → View Analytics
- [ ] Error scenarios: Invalid URL, duplicate slug, rate limit

**Estimated Time**: 1.5 days

---

## Task 5.4: Performance Testing & Load Testing

**Primary Files**: `tests/load/**/*.ts` (K6 or Artillery)

**Implementation Checklist**:
- [ ] Simulate 10K concurrent users
- [ ] Verify redirect P95 < 50ms at peak
- [ ] Verify cache hit ratio > 95%
- [ ] Monitor database CPU/memory

**Estimated Time**: 1 day

---

## Task 5.5: Deploy to Production

**Primary Files**: Vercel configuration, GitHub Actions

**Implementation Checklist**:
- [ ] Setup production environment variables
- [ ] Configure monitoring (Vercel Analytics, Sentry)
- [ ] Setup alerting (latency, error rate, cache ratio)
- [ ] Create runbook for on-call
- [ ] Deploy to production
- [ ] Monitor for 24 hours

**Estimated Time**: 1 day

---

# 📅 TIMELINE & MILESTONES

```
Week 1 (Days 1-5):
  ✓ M1: Foundation (Supabase schema, env config, CLAUDE.md)
  ✓ M2.1-2.2: URL creation API, edge middleware

Week 2 (Days 6-10):
  ✓ M2.3-2.4: Redirect handler, caching, rate limiting
  ✓ M3.1-3.2: Analytics collection, flush job

Week 3 (Days 11-15):
  ✓ M3.3: IP anonymization
  ✓ M4.1-4.2: Dashboard server components, charts

Week 4 (Days 16-20):
  ✓ M4.3: Settings & management pages
  ✓ Tests & performance validation (partial)

Week 5 (Days 21-25):
  ✓ Complete testing (85%+ coverage)
  ✓ Load testing and optimization
  ✓ Production deployment
  ✓ Monitoring and runbook setup
```

---

# 🎯 SUCCESS CRITERIA VALIDATION

By end of Week 5, verify:

- ✅ **Performance**: P95 redirect <50ms measured in production
- ✅ **Scalability**: Handle 10K concurrent users, 10K+ RPS
- ✅ **Quality**: 85%+ test coverage, zero critical bugs
- ✅ **Security**: Parameterized queries, rate limiting, GDPR compliant
- ✅ **Reliability**: 99.9% uptime, zero data loss
- ✅ **Features**: All 5 user stories implemented and working
- ✅ **Documentation**: Runbook, README, API docs complete

---

# 📚 Dependencies & Prerequisites

## Infrastructure
- [ ] Supabase project created (PostgreSQL 14+)
- [ ] Upstash Redis instance configured
- [ ] Vercel project linked to GitHub
- [ ] GitHub Actions for CI/CD

## Libraries & Tools
- [ ] Node.js 18+ installed
- [ ] Next.js 15 project initialized
- [ ] TypeScript configured (strict mode)
- [ ] Tailwind CSS setup
- [ ] Recharts for charts: `npm install recharts`
- [ ] GeoIP library: `npm install geoip-lite`
- [ ] User-agent parser: `npm install ua-parser-js`

## Team & Knowledge
- [ ] Team familiar with Next.js App Router
- [ ] Developer trained on CLAUDE.md rules
- [ ] Understanding of cache-first pattern
- [ ] Supabase SQL knowledge

---

# 🚨 Risk Register

| Risk | Impact | Likelihood | Mitigation |
|------|--------|-----------|-----------|
| Cold start latency >100ms | P95 missed | Medium | Pre-warm cache, use ISR |
| Analytics queue overflow | Data loss | Low | Monitor queue size, alert |
| Cache invalidation bugs | Stale redirects | Medium | Short TTL (5min), manual purge |
| SQL injection attack | Critical | Low | Enforce parameterized queries |
| Rate limit bypass | Brute-force risk | Low | Verify IP extraction from Vercel |
| GeoIP accuracy <95% | Poor UX | Medium | Accept limitation, document |
| Database connection pool exhaustion | Service down | Low | Use pgBouncer, monitor pool |
| Redis downtime | Slow redirects | Low | Fallback to DB, alerting |

---

# ✅ Approval & Sign-Off

**Specification Status**: ✅ COMPLETE & VALIDATED

**Plan Status**: ✅ READY FOR DEVELOPMENT

**Next Steps**:
1. Team reviews plan and confirms understanding
2. Setup development environment (Node, Supabase, Redis)
3. Begin Task 1.1 (Database schema)
4. Weekly standups to track progress against timeline

---

**Document Version**: 1.0.0
**Created**: 2026-01-27
**Status**: Ready for Development
**Estimated Completion**: 2026-02-28 (5 weeks)
