# Codebase Index & Organization

> Map of source code structure, key components, and their responsibilities.

## Directory Structure

```
url_shortener/
├── src/
│   ├── app/
│   │   ├── layout.tsx                # Root layout (Server Component)
│   │   ├── page.tsx                  # Homepage redirect (Server Component)
│   │   ├── middleware.ts             # Edge middleware for redirects ⭐
│   │   ├── dashboard/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx              # Dashboard overview (Server Component)
│   │   │   ├── [urlId]/
│   │   │   │   ├── layout.tsx
│   │   │   │   └── page.tsx          # URL detail page (Server Component)
│   │   │   └── settings/
│   │   │       └── page.tsx          # User settings (Server Component)
│   │   │
│   │   ├── api/
│   │   │   ├── redirect/
│   │   │   │   └── [slug]/route.ts   # Redirect handler (API route)
│   │   │   │
│   │   │   ├── urls/
│   │   │   │   ├── route.ts          # Create/list URLs (POST/GET)
│   │   │   │   └── [id]/route.ts     # Update/delete URL (PUT/DELETE)
│   │   │   │
│   │   │   ├── analytics/
│   │   │   │   ├── stats/route.ts    # Get stats for URL
│   │   │   │   └── export/route.ts   # Export analytics CSV
│   │   │   │
│   │   │   ├── auth/
│   │   │   │   ├── callback/route.ts # Supabase auth callback
│   │   │   │   └── logout/route.ts   # Sign out
│   │   │   │
│   │   │   └── cron/
│   │   │       └── flush-analytics.ts ⭐ Periodic analytics flush
│   │   │
│   │   ├── components/
│   │   │   ├── server/
│   │   │   │   ├── UrlList.tsx       # List all user URLs (Server)
│   │   │   │   ├── StatsDashboard.tsx# Stats visualization (Server)
│   │   │   │   └── AnalyticsChart.tsx# Chart component (Server)
│   │   │   │
│   │   │   └── client/
│   │   │       ├── CreateUrlForm.tsx  # Create URL form (Client - has hooks)
│   │   │       ├── CopyButton.tsx     # Copy to clipboard (Client - onClick)
│   │   │       ├── DeleteDialog.tsx   # Delete confirmation (Client - modal)
│   │   │       └── ShareModal.tsx     # Share modal (Client - state)
│   │   │
│   │   └── error.tsx                 # Error boundary
│   │
│   ├── lib/ ⭐ CORE BUSINESS LOGIC
│   │   ├── redirect.ts               # 🔥 Redirect handler + analytics
│   │   ├── analytics.ts              # Analytics utilities + queue management
│   │   ├── cache.ts                  # Redis operations (get, set, delete)
│   │   ├── database.ts               # Supabase client wrapper
│   │   ├── validation.ts             # Input validation (slug, URL, etc.)
│   │   ├── error-handling.ts         # Custom errors + circuit breaker
│   │   ├── auth.ts                   # Authentication helpers
│   │   ├── rate-limit.ts             # Rate limiting logic
│   │   └── device-parser.ts          # User-agent parsing (device, OS, browser)
│   │
│   └── types/
│       └── index.ts                  # TypeScript types & interfaces
│
├── tests/
│   ├── unit/
│   │   ├── lib.redirect.test.ts      # Redirect logic tests
│   │   ├── lib.cache.test.ts         # Cache operations tests
│   │   ├── lib.validation.test.ts    # Input validation tests
│   │   └── lib.analytics.test.ts     # Analytics queue tests
│   │
│   ├── integration/
│   │   ├── api.redirect.test.ts      # E2E: GET /{slug}
│   │   ├── api.urls.test.ts          # E2E: POST /api/urls (CRUD)
│   │   ├── api.analytics.test.ts     # E2E: /api/analytics
│   │   └── middleware.test.ts        # Middleware: rate limiting, parsing
│   │
│   └── e2e/
│       ├── redirect.flow.test.ts     # Full redirect journey
│       └── dashboard.flow.test.ts    # Dashboard user journey
│
├── docs/
│   ├── DATABASE_SCHEMA.md            # SQL schema + optimization
│   ├── NFR.md                        # Non-functional requirements
│   ├── CORE_LOGIC_SPEC.md           # Redirect handler spec
│   ├── MCP_CONTEXT7_SETUP.md        # MCP integration guide
│   └── API.md                        # API documentation
│
├── .github/
│   ├── workflows/
│   │   ├── test.yml                  # Run tests on PR
│   │   ├── deploy.yml                # Deploy on merge to main
│   │   └── load-test.yml             # Load tests before production
│   │
│   ├── CLAUDE.md                     # 📋 Claude's development rules
│   └── prompts/
│
├── .context7/                        # 📚 MCP Knowledge Base
│   ├── project.json                  # Project metadata + constraints
│   ├── architecture.md               # System design + tradeoffs
│   ├── constants.md                  # Performance targets + limits
│   ├── decision-log.md               # Architecture decision records (ADRs)
│   └── codebase-index.md             # This file
│
├── .specify/                         # SpecKit Configuration
│   ├── memory/
│   │   └── constitution.md           # Project governance + principles
│   └── templates/
│
├── .env.example                      # Environment variables template
├── package.json
├── tsconfig.json
├── next.config.js
├── tailwind.config.ts
└── README.md
```

---

## Key Components (Detailed)

### ⭐ 1. Middleware: `src/app/middleware.ts`

**Purpose**: Edge-level redirect handling (runs at geographic proximity)

**Responsibility**:
- Parse slug from URL path
- Check cache (Redis)
- Query database if cache miss
- Return 301 redirect (or 404)
- Queue analytics asynchronously

**Performance Target**: < 50ms P95

**Key Functions**:
- `middleware()` - Main entry point
- `resolveUrl(slug)` - Get URL from cache/DB
- `recordClickAsync()` - Queue analytics (fire-and-forget)

**Testing**: Middleware performance tests, cache hit scenarios

```typescript
// Example call
export async function middleware(request: NextRequest) {
  const slug = extractSlug(request.url);
  const targetUrl = await resolveUrl(slug);

  if (!targetUrl) return NextResponse.json({}, { status: 404 });

  recordClickAsync(slug, request); // No await
  return NextResponse.redirect(targetUrl, { status: 301 });
}
```

---

### ⭐ 2. Redirect Handler: `src/lib/redirect.ts`

**Purpose**: Core business logic for URL resolution and analytics

**Responsibility**:
- Cache-first lookup (Redis)
- Database query with index
- Analytics queue management
- Error handling + circuit breaker

**Performance Target**: Redirect < 50ms, Analytics < 5ms

**Key Exports**:

```typescript
export const RedirectHandler = {
  async resolveUrl(slug: string): Promise<string | null> {
    // 1. Check Redis cache (< 1ms)
    // 2. Query DB if miss (< 20ms)
    // 3. Cache result
    // 4. Return URL
  },

  async recordClickAsync(slug: string, request: NextRequest): Promise<void> {
    // 1. Extract metadata (device, IP, etc.)
    // 2. Queue to Redis (< 1ms)
    // 3. Trigger flush if needed
  },

  async flushAnalyticsQueue(): Promise<void> {
    // 1. Get batch from queue (1000 items)
    // 2. Resolve slugs → url_ids
    // 3. Batch insert to database
    // 4. Update materialized view
  }
};
```

**Testing**: Cache logic, analytics queue, error scenarios

---

### 3. API Routes: `src/app/api/urls/route.ts`

**Purpose**: REST API for URL CRUD operations

**Endpoints**:
- `POST /api/urls` - Create new short URL
- `GET /api/urls` - List user's URLs
- `GET /api/urls/[id]` - Get URL details
- `PUT /api/urls/[id]` - Update URL
- `DELETE /api/urls/[id]` - Delete URL

**Authentication**: JWT from Supabase Auth

**Testing**: API tests for all CRUD operations, permission checks

---

### 4. Analytics API: `src/app/api/analytics/stats/route.ts`

**Purpose**: Fetch analytics data for dashboard

**Endpoints**:
- `GET /api/analytics/stats?urlId=...` - Get stats for URL (materialized view)
- `GET /api/analytics/export?urlId=...` - Export CSV

**Performance Target**: < 100ms

**Caching**: 1-hour app-level cache

**Testing**: Stats aggregation tests, export format tests

---

### 5. Cron Job: `src/app/api/cron/flush-analytics.ts`

**Purpose**: Periodic batch flush of analytics queue

**Trigger**: Every 10 seconds (Vercel Cron)

**Process**:
1. Pull batch from Redis queue
2. Enrich with URL IDs
3. Batch insert to database
4. Update total_clicks counter
5. Refresh materialized view (if needed)

**Error Handling**: Retry logic, dead-letter queue

**Monitoring**: Alert if flush fails 5x in a row

---

### 6. Components: Server vs Client

#### Server Components (Default)

**Files**: `src/components/server/`

Examples:
- `UrlList.tsx` - Fetch all URLs from DB
- `StatsDashboard.tsx` - Fetch stats from materialized view
- `AnalyticsChart.tsx` - Static chart (no state)

**Pattern**:
```typescript
export default async function UrlList() {
  const urls = await db.query(...); // Safe on server
  return <div>{urls.map(...)}</div>; // Render server-side
}
```

**Why Server**: Data fetching, no interactivity, smaller JS bundle

#### Client Components (Only when needed)

**Files**: `src/components/client/`

Examples:
- `CreateUrlForm.tsx` - Form submission (needs hooks)
- `CopyButton.tsx` - Copy to clipboard (onClick handler)
- `DeleteDialog.tsx` - Confirmation modal (state)

**Pattern**:
```typescript
'use client';

export function CreateUrlForm() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setLoading(true);
    await fetch('/api/urls', { method: 'POST', body: JSON.stringify({ url }) });
    setLoading(false);
  }

  return <form onSubmit={handleSubmit}>...</form>;
}
```

**Why Client**: User interaction, form handling, real-time updates

---

## Code Organization Patterns

### 1. Parameterized Queries (MANDATORY)

**Pattern**:
```typescript
// ✅ CORRECT
const { data } = await supabase
  .from('urls')
  .select()
  .eq('slug', userInput);

// Or with raw SQL
const { data } = await db.query(
  'SELECT * FROM urls WHERE slug = $1',
  [userInput] // Parameters separate
);

// ❌ WRONG
const query = `SELECT * FROM urls WHERE slug = '${userInput}'`;
```

### 2. Cache-First Pattern

**Pattern**:
```typescript
async function getValue(key: string) {
  // Layer 1: Cache
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  // Layer 2: Database
  const value = await db.query(...);
  if (value) {
    await redis.setex(key, 5*60, JSON.stringify(value));
  }

  return value;
}
```

### 3. Error Handling (Circuit Breaker)

**Pattern**:
```typescript
async function getUrlSafely(slug: string) {
  try {
    return await resolveUrl(slug);
  } catch (err) {
    logger.error('Redirect failed:', err);

    // Graceful degradation
    if (isRedisFailed(err)) {
      return await db.query(...); // Direct DB
    }

    if (isDatabaseFailed(err)) {
      return null; // Return 503
    }
  }
}
```

### 4. Rate Limiting Middleware

**Pattern**:
```typescript
export async function middleware(request: NextRequest) {
  const ip = request.ip;
  const key = `ratelimit:${ip}`;

  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 60);

  if (count > 100) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  return NextResponse.next();
}
```

---

## Type Definitions: `src/types/index.ts`

```typescript
// Core types
export interface URL {
  id: number;
  slug: string;
  original_url: string;
  created_by: string;
  created_at: string;
  expires_at?: string;
  total_clicks: number;
}

export interface Click {
  id: number;
  url_id: number;
  referrer?: string;
  user_agent?: string;
  ip_address?: string;
  device_type?: 'mobile' | 'tablet' | 'desktop' | 'bot';
  country_code?: string;
  clicked_at: string;
}

export interface UrlStats {
  stat_date: string;
  total_clicks: number;
  unique_ips: number;
  mobile_clicks: number;
  desktop_clicks: number;
}

// API Response types
export interface ApiResponse<T> {
  status: 'success' | 'error';
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}
```

---

## Testing Structure

### Unit Tests (src/lib/*)

**Goal**: Test individual functions in isolation

**Example**: `tests/unit/lib.redirect.test.ts`
```typescript
describe('RedirectHandler.resolveUrl', () => {
  it('returns cached URL if exists', async () => {
    // Mock Redis cache hit
    // Verify URL returned without DB query
  });

  it('queries DB if cache miss', async () => {
    // Mock Redis miss
    // Mock DB query
    // Verify URL returned + cached
  });

  it('throws ValidationError for invalid slug', async () => {
    // Pass invalid slug
    // Verify error thrown
  });
});
```

### Integration Tests (src/app/api/*)

**Goal**: Test full request/response cycle

**Example**: `tests/integration/api.redirect.test.ts`
```typescript
describe('GET /{slug}', () => {
  it('redirects to original URL with 301', async () => {
    const response = await fetch('/abc123');
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe('https://example.com');
  });

  it('returns 404 for non-existent slug', async () => {
    const response = await fetch('/nonexistent');
    expect(response.status).toBe(404);
  });

  it('returns 429 on rate limit', async () => {
    // Make 101 requests
    // Verify last request returns 429
  });
});
```

### E2E Tests (tests/e2e/*)

**Goal**: Test complete user journeys

**Example**: `tests/e2e/redirect.flow.test.ts`
```typescript
describe('Redirect flow', () => {
  it('creates URL, redirects, and records analytics', async () => {
    // 1. Create URL: POST /api/urls
    const createRes = await fetch('/api/urls', {
      method: 'POST',
      body: JSON.stringify({ original_url: 'https://example.com' })
    });
    const { slug } = await createRes.json();

    // 2. Redirect: GET /{slug}
    const redirectRes = await fetch(`/${slug}`);
    expect(redirectRes.status).toBe(301);

    // 3. Wait for analytics flush
    await new Promise(r => setTimeout(r, 11000));

    // 4. Check analytics recorded
    const statsRes = await fetch(`/api/analytics/stats?urlId=${slug}`);
    const stats = await statsRes.json();
    expect(stats.data.total_clicks).toBeGreaterThan(0);
  });
});
```

---

## Testing Command Reference

```bash
# Run all tests
yarn test

# Unit tests only
yarn test:unit

# Integration tests
yarn test:integration

# E2E tests
yarn test:e2e

# With coverage
yarn test --coverage

# Watch mode
yarn test --watch

# Load testing
yarn test:load
```

---

## Code Review Checklist

When reviewing PRs, verify:

```
PERFORMANCE
  [ ] Redirect latency not increased
  [ ] Cache strategy documented
  [ ] Analytics non-blocking
  [ ] Database queries indexed

SECURITY
  [ ] No SQL injection (parameterized queries)
  [ ] Rate limiting configured
  [ ] Input validation present
  [ ] No secrets in code

QUALITY
  [ ] Tests written first (TDD)
  [ ] Coverage >= 85%
  [ ] No TypeScript errors
  [ ] ESLint passes

ARCHITECTURE
  [ ] Follows ADRs
  [ ] Server Components default
  [ ] Error handling present
  [ ] Documented decisions
```

---

## File Dependencies

### Critical Path (Redirect)

```
middleware.ts
  ↓
lib/redirect.ts → resolveUrl()
  ├─→ lib/cache.ts → redis.get()
  ├─→ lib/database.ts → supabase.query()
  └─→ lib/validation.ts → isValidSlug()

lib/redirect.ts → recordClickAsync()
  ├─→ lib/analytics.ts → queue.push()
  ├─→ lib/device-parser.ts → parseDeviceType()
  └─→ lib/cache.ts → redis.lpush()
```

### Dashboard Path

```
app/dashboard/page.tsx (Server Component)
  ↓
lib/database.ts → supabase.query()
  ↓
Materialized View: url_stats
  ↓
lib/cache.ts → app-level cache
```

---

## Deployment Regions & CDN

| Region | Primary | Backup | Latency Target |
|--------|---------|--------|-----------------|
| US-East | Vercel | - | 10ms |
| EU-West | Vercel | - | 30ms |
| AP-SEA | Vercel | - | 40ms |

All regions use:
- Vercel Edge Functions (middleware)
- Supabase multi-region failover
- Upstash Redis (global replicas)
