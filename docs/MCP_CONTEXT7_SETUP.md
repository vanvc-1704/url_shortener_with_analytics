# MCP Context7 Setup - URL Shortener Knowledge Base

## Overview

**Purpose**: Context7 acts as a persistent knowledge store for the URL Shortener project, enabling Copilot (Claude) to maintain consistent architectural understanding across all conversations.

**Benefits**:
- Copilot never forgets project architecture
- Specs always aligned with codebase
- Single source of truth for design decisions
- Reduces hallucination and inconsistencies

## Context7 Integration

### 1. Project Knowledge Repository

```bash
# Location
.context7/
├── project.json          # Project metadata & config
├── architecture.md       # System design & tradeoffs
├── constants.md          # Important values (latency targets, etc.)
├── decision-log.md       # Architecture Decision Records (ADRs)
└── codebase-index.md     # File organization & key components
```

### 2. Project Configuration (`project.json`)

```json
{
  "name": "URL Shortener with Analytics",
  "description": "High-performance URL shortening service with real-time analytics",
  "stack": {
    "frontend": "Next.js 15 (App Router) + TypeScript + Tailwind CSS",
    "backend": "Next.js API Routes + Edge Runtime",
    "database": "Supabase (PostgreSQL)",
    "cache": "Upstash Redis",
    "deployment": "Vercel + Cloudflare Workers"
  },
  "constraints": {
    "redirect_latency_p95_ms": 50,
    "redirect_latency_p99_ms": 100,
    "throughput_rps": 10000,
    "concurrent_users": 5000,
    "cache_hit_ratio_target": 0.95
  },
  "team": {
    "role": "Senior Solutions Architect",
    "focus": "Next.js + Cloud Native"
  },
  "constitution_version": "1.0.0",
  "last_updated": "2026-01-27"
}
```

### 3. Architecture Knowledge (`architecture.md`)

```markdown
# System Architecture

## Redirect Path (HOT - 95% of traffic)

```
slug → Edge Middleware → Redis Cache → DB Query → 301 Redirect
                ↓
            Analytics Queue (async)
```

**Critical constraints:**
- P95 latency < 50ms
- Cache hit ratio > 95%
- No blocking I/O

## Analytics Path (WARM - async)

```
Click Event → Redis Queue → Batch Insert (every 10s/1000 events) → Materialized View
```

**Key characteristics:**
- Non-blocking (fire-and-forget)
- Batch processing (1000 items or 10s interval)
- Parameterized SQL queries (injection prevention)

## Architecture Decisions

| Decision | Why | Tradeoff |
|----------|-----|----------|
| Cache-first pattern | Avoid DB bottleneck | Cache invalidation complexity |
| Edge Runtime | Geographic proximity (low latency) | Limited CPU/memory on edge |
| Async analytics | No blocking on redirect | Eventual consistency for stats |
| Materialized views | Fast dashboard queries | 1-hour cache TTL |

## Technology Rationale

**Why Redis over Memcached?**
- Persistence for recovery
- Data structures (lists for queue)
- Expires automatic TTL

**Why PostgreSQL over NoSQL?**
- ACID transactions
- Complex queries for analytics
- Easier to scale with replication

**Why Next.js App Router?**
- Server Components by default (better performance)
- Streaming responses
- Integrated middleware
- Built-in caching
```

### 4. Constants Reference (`constants.md`)

```typescript
// Performance Targets
REDIRECT_LATENCY_P95 = 50        // milliseconds
REDIRECT_LATENCY_P99 = 100       // milliseconds
ANALYTICS_LATENCY_P95 = 5        // milliseconds (non-blocking)

// Throughput
PEAK_THROUGHPUT = 10000          // requests/second
CONCURRENT_USERS = 5000

// Cache Configuration
CACHE_TTL_SLUG_MAPPING = 300     // 5 minutes
CACHE_TTL_STATS = 3600           // 1 hour
CACHE_TTL_NOT_FOUND = 60         // 1 minute
CACHE_HIT_RATIO_TARGET = 0.95

// Analytics Queue
BATCH_SIZE_ANALYTICS = 1000       // items
FLUSH_INTERVAL = 10               // seconds

// Data Retention
URL_RETENTION_YEARS = 5           // Keep forever unless deleted
CLICKS_RETENTION_MONTHS = 12      // Rolling 12-month window
GDPR_IP_ANONYMIZATION_DAYS = 7    // Anonymize after 7 days

// Validation
SLUG_MAX_LENGTH = 20
SLUG_REGEX = /^[a-zA-Z0-9_-]{1,20}$/
URL_MAX_LENGTH = 2048

// HTTP Status Codes
REDIRECT_STATUS_PERMANENT = 301   // For stable URLs
REDIRECT_STATUS_TEMPORARY = 302   // For testing/campaigns
RATE_LIMIT_STATUS = 429
```

### 5. Code Architecture Index (`codebase-index.md`)

```markdown
# Codebase Organization

## File Structure

```
src/
├── app/
│   ├── layout.tsx              # Root layout (Server Component)
│   ├── page.tsx                # Homepage (Server Component)
│   ├── dashboard/
│   │   ├── layout.tsx          # Dashboard layout
│   │   ├── page.tsx            # Main dashboard (Server Component)
│   │   └── [urlId]/            # URL detail page
│   ├── api/
│   │   ├── redirect/           # Redirect route
│   │   ├── urls/               # URL CRUD operations
│   │   ├── analytics/          # Analytics API
│   │   └── cron/
│   │       └── flush-analytics.ts  # Periodic flush
│   └── middleware.ts           # Edge middleware for redirects
│
├── lib/
│   ├── redirect.ts             # Core redirect logic
│   ├── analytics.ts            # Analytics utilities
│   ├── cache.ts                # Redis operations
│   ├── database.ts             # Supabase client wrapper
│   ├── validation.ts           # Input validation rules
│   └── error-handling.ts       # Error/circuit breaker patterns
│
├── components/
│   ├── server/
│   │   ├── UrlList.tsx         # Server Component
│   │   └── StatsDashboard.tsx  # Server Component
│   └── client/
│       ├── CreateUrlForm.tsx   # Client Component (form interaction)
│       └── CopyButton.tsx      # Client Component (user action)
│
└── types/
    └── index.ts                # TypeScript definitions
```

## Key Components

### Middleware (Edge)
- **File**: `src/app/middleware.ts`
- **Purpose**: Handle slug redirects at edge
- **Constraint**: < 50ms P95 latency
- **Pattern**: Cache-first, database fallback

### Redirect Handler (Server)
- **File**: `src/lib/redirect.ts`
- **Purpose**: Core redirect + analytics logic
- **Key exports**:
  - `resolveUrl(slug)` - Get URL from cache/DB
  - `recordClickAsync()` - Queue analytics
  - `flushAnalyticsQueue()` - Batch insert

### API Routes (Node Runtime)
- **Paths**: `src/app/api/urls/*`, `src/app/api/analytics/*`
- **Purpose**: URL creation, retrieval, deletion
- **Authentication**: Supabase Auth (JWT in header)

### Server Components
- **All dashboards**: Server-rendered for performance
- **Why**: Reduce JS bundle, server-side data fetching

### Client Components
- **Only form interaction**: CreateUrlForm, CopyButton
- **Why**: User interaction requires React hooks/state
```

### 6. Decision Log (`decision-log.md`)

```markdown
# Architecture Decision Records (ADRs)

## ADR-001: Edge Middleware for Redirects

**Status**: Adopted (2026-01-27)

**Context**:
- Redirect latency is critical (P95 < 50ms)
- Database query alone ~20-30ms
- Geographic latency varies

**Decision**:
Use Vercel/Cloudflare Edge Runtime for middleware

**Rationale**:
- Edge nodes geographically distributed
- Reduced network latency
- Cost-effective (scales horizontally)

**Consequences**:
- Limited CPU/memory on edge
- Can't run complex logic
- Solution: Middleware only queries cache/DB

## ADR-002: Cache-First Pattern

**Status**: Adopted

**Decision**:
Redis cache layer before database

**Rationale**:
- Database indexed query: ~20ms
- Redis cache hit: <1ms
- 95% of traffic hits top slugs (Pareto principle)

**Implementation**:
1. Check Redis (TTL: 5 min)
2. If miss, query DB
3. Cache result

## ADR-003: Async Analytics

**Status**: Adopted

**Decision**:
Fire-and-forget analytics (don't block redirect)

**Rationale**:
- User doesn't care about analytics completion
- Blocking I/O = slower redirect
- Batch processing reduces DB strain

**Implementation**:
1. Queue event to Redis (async)
2. Flush every 10s/1000 events (cron)
3. Parameterized SQL insert

## ADR-004: Server Components by Default

**Status**: Adopted

**Decision**:
Use Next.js App Router Server Components for all dashboards

**Rationale**:
- Reduced client-side JS (faster page load)
- Server-side rendering (no hydration overhead)
- Can safely use secrets in server components

**Exceptions**:
- Forms (need hooks)
- Real-time updates (need WebSockets)
- Interactive elements

## ADR-005: Materialized Views for Analytics

**Status**: Adopted

**Decision**:
Refresh materialized views hourly instead of querying raw data

**Rationale**:
- Pre-aggregated data (1-hour TTL acceptable)
- Dashboard queries from seconds → milliseconds
- Reduces database CPU load

**Tradeoff**:
- 1-hour eventual consistency
```

## How Context7 Works with Copilot

### Integration Points

1. **On Every Conversation Start**
   ```
   Copilot loads context from .context7/project.json
   → Understands stack, constraints, decisions
   ```

2. **During Code Review**
   ```
   "Is this code compliant with our architecture?"
   → Copilot checks against architecture.md
   → Verifies latency targets from constants.md
   ```

3. **When Suggesting Changes**
   ```
   "Should we add a new cache layer?"
   → Copilot checks decision-log.md
   → References previous tradeoffs
   ```

4. **On New Feature Design**
   ```
   "Design a new feature for..."
   → Copilot suggests pattern from codebase-index.md
   → Ensures consistency with existing code

### Usage Examples

**Query 1**: "What's our target redirect latency?"
```
Answer (from constants.md): P95 = 50ms, P99 = 100ms
Context: This drives middleware-first architecture
```

**Query 2**: "Should we use a Client Component here?"
```
Answer (from codebase-index.md):
- Only for form interaction / user actions
- Otherwise use Server Components for performance
Reason: Reduces JS bundle (ADR-004)
```

**Query 3**: "Why is analytics non-blocking?"
```
Answer (from decision-log.md):
- ADR-003: Async Analytics
- Rationale: Don't block redirect + batch processing
- Implementation: Redis queue + 10s flush
```

## Maintenance & Updates

### Update Checklist

When adding new features:
- [ ] Update `codebase-index.md` with new file locations
- [ ] Add new constants to `constants.md`
- [ ] Document architecture decisions in `decision-log.md`
- [ ] Update `project.json` with `last_updated` date

### Sync with Constitution

This Context7 knowledge base MUST align with `.specify/memory/constitution.md`:
- **Code Quality Standards**: Enforced via linting (referenced in architecture.md)
- **Test-First Development**: TDD pattern documented in codebase-index.md
- **UX Consistency**: API response format in ADRs
- **Performance Requirements**: All constraints in constants.md

### Version Control

```bash
# Commit changes to Context7 alongside code changes
git add .context7/
git commit -m "docs: update Context7 with new analytics feature (ADR-006)"
```

## Integration with Copilot Instructions

Add to `.github/instructions/CLAUDE.md`:
```markdown
## Context7 Knowledge Base

Always reference these files when making decisions:
1. `.context7/project.json` - Stack & constraints
2. `.context7/architecture.md` - System design
3. `.context7/constants.md` - Performance targets & limits
4. `.context7/decision-log.md` - Rationale for key decisions
5. `.context7/codebase-index.md` - Code organization

If information conflicts between these sources and other docs,
prioritize in this order:
1. Constitution (.specify/memory/constitution.md)
2. Context7 decision-log.md
3. Code comments
```
