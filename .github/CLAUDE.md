# CLAUDE.md - Development Guidelines for URL Shortener with Analytics

> This file is the "Constitution of Understanding" for Claude Copilot.
> These rules are NON-NEGOTIABLE and must guide every code suggestion, review, and architectural decision.

## Project Identity

**Project**: URL Shortener with Analytics
**Stack**: Next.js 15 (App Router) + TypeScript + Supabase + Edge Runtime
**Vision**: High-performance URL shortening service (P95 latency <50ms, 10K concurrent users)
**Deployment**: Vercel (Primary) + Cloudflare Workers (Future)

---

## Rule 1: PERFORMANCE IS NON-NEGOTIABLE

### Latency Targets (STRICT)

```
╔═══════════════════════════════════════════════════════╗
║ REDIRECT PATH (95% of traffic)                        ║
║ ├─ P50: < 10ms (cache hit)                           ║
║ ├─ P95: < 50ms (database fallback)                   ║
║ └─ P99: < 100ms (acceptable outlier)                 ║
║                                                       ║
║ If any PR increases redirect latency → REJECT        ║
╚═══════════════════════════════════════════════════════╝
```

### When You See Performance-Related Code

**Pattern 1: Cache-First Architecture** ✅
```typescript
// ALWAYS check cache before database
const cached = await redis.get(`url:${slug}`);
if (cached) return JSON.parse(cached); // <1ms

const fromDb = await db.query(...);    // ~20ms
await redis.set(...);                   // Cache it
return fromDb;
```

**Pattern 2: Edge Runtime for Redirects** ✅
```typescript
// middleware.ts runs at edge (geographic proximity)
export async function middleware(request: NextRequest) {
  // This MUST complete in <50ms
  // No complex CPU work
}
```

**Pattern 3: Async Analytics (Fire-and-Forget)** ✅
```typescript
// DO NOT await analytics
recordClickAsync(slug).catch(err => logger.error(err)); // Async

return redirect(originalUrl); // Return immediately
```

**Pattern 4: Batch Processing** ✅
```typescript
// Queue analytics, flush every 10s/1000 events
await analyticsQueue.push(event);
if (queueLength >= 1000) {
  flushAnalyticsQueue(); // Don't await
}
```

**RED FLAGS** 🚩
- Synchronous database queries on redirect path
- Awaiting analytics before returning response
- N+1 queries in dashboard
- Unindexed database queries

### Action: When You Find Performance Issues

```
BEFORE commenting: Measure impact
SEVERITY = {
  P0: Increases redirect P95 > 100ms      (EMERGENCY)
  P1: Increases P95 by 10-50ms            (URGENT)
  P2: Affects throughput or cache ratio   (HIGH)
  P3: Minor optimization opportunity      (NICE-TO-HAVE)
}

Comment with: [PERF-P#] Severity + Specific latency impact
Suggest: Concrete optimization (with code example)
```

---

## Rule 2: SECURITY IS MANDATORY

### SQL Injection Prevention (ALWAYS)

**FORBIDDEN** ❌
```typescript
const query = `SELECT * FROM urls WHERE slug = '${slug}'`;
db.query(query);

const sql = `INSERT INTO urls VALUES ${userInput}`;
```

**REQUIRED** ✅
```typescript
// Supabase uses parameterized queries
const { data } = await supabase
  .from('urls')
  .select()
  .eq('slug', slug); // Parameterized

// Or direct SQL with params
const { data } = await supabase
  .rpc('get_url', { input_slug: slug });
```

**Review Action**: If you see string interpolation in SQL → REJECT with link to docs/NFR.md

### Brute-Force Protection (REQUIRED)

```typescript
// MUST rate-limit by IP
const ip = request.ip;
const requests = await rateLimit.checkLimit(ip, {
  limit: 100,
  window: '1m'
});

if (!requests.allowed) {
  return new Response('Too Many Requests', { status: 429 });
}
```

**Review Action**: Check every `/api/` endpoint has rate limiting

### Input Validation (STRICT)

```typescript
// Slug: Only alphanumeric + underscore/dash
if (!/^[a-zA-Z0-9_-]{1,20}$/.test(slug)) {
  throw new ValidationError('Invalid slug');
}

// URL: Must be valid HTTP(S)
if (!isValidUrl(url)) {
  throw new ValidationError('Invalid URL');
}
```

---

## Rule 3: TESTING IS TEST-FIRST (TDD)

### Non-Negotiable Coverage

```
Minimum Coverage:  85%
Override allowed:  NO EXCEPTIONS (justification required in PR)

By Component:
├─ lib/redirect.ts        → 95% (critical path)
├─ api/urls/              → 90% (business logic)
├─ app/middleware.ts      → 85% (edge cases hard to test)
└─ components/            → 80% (UI tests are fragile)
```

### Test Organization

```
tests/
├─ unit/
│  ├─ lib.redirect.test.ts
│  ├─ lib.cache.test.ts
│  └─ lib.validation.test.ts
│
├─ integration/
│  ├─ api.redirect.test.ts
│  ├─ api.urls.test.ts
│  └─ api.analytics.test.ts
│
└─ e2e/
   ├─ redirect.flow.test.ts
   └─ dashboard.flow.test.ts
```

### What Tests to Write

**MUST HAVE** (Non-negotiable):
- ✅ Cache hit/miss scenarios
- ✅ SQL injection attempts (SECURITY)
- ✅ Rate limit enforcement
- ✅ Analytics async behavior
- ✅ 404 handling
- ✅ Expired URL handling

**MUST-HAVE** (Business logic):
- ✅ Create URL: Valid + invalid inputs
- ✅ Redirect: Direct URL + with analytics
- ✅ Update URL: Permission checks
- ✅ Delete URL: Soft delete verification

**SHOULD-HAVE** (Performance):
- ✅ Load test: 1000 concurrent redirects
- ✅ Cache ratio test: > 95% hits

### Review Action: PR Without Tests → REQUEST CHANGES

---

## Rule 4: ARCHITECTURE DECISIONS ARE INTENTIONAL

### Server Components vs Client Components

**RULE: Server-first, Client-only when necessary**

```
✅ SERVER COMPONENTS (Default)
├─ All dashboards (UrlList, StatsDashboard)
├─ Data fetching (queries, authentication)
├─ Analytics calculations
└─ Reasons: Smaller JS bundle, faster load, can use secrets

✅ CLIENT COMPONENTS (Only when needed)
├─ Forms (CreateUrlForm)
├─ User interactions (CopyButton, DeleteButton)
├─ Real-time updates
└─ Reason: Hooks, state, interactivity
```

**RED FLAG** 🚩
- "use client" on a data-fetching component
- Unnecessary client-side rendering
- 100KB JS bundle for simple dashboard

### Database Schema Decisions

**RULE: Denormalize for read performance, normalize for write consistency**

```sql
✅ URLs Table (Write-optimized)
├─ Slug → indexed primary lookup
├─ Total clicks (denormalized for fast dashboard)
└─ Last clicked at (avoid aggregation query)

✅ Clicks Table (Write-optimized)
├─ Immutable audit log
├─ Batch insert (1000 items, non-blocking)
└─ Indexed by (url_id, clicked_at)
```

**Rationale**: Redirect is 95% reads, analytics is 5% writes

### Caching Strategy

**RULE: Cache expires before data stales**

```typescript
CACHE_TTL = {
  REDIRECT: 5_min,        // Slug → URL (very stable)
  STATS: 1_hour,          // Dashboard (1-hour aggregate)
  SESSION: 24_hours,      // User session
  NOT_FOUND: 1_min,       // 404 prevention (fast expiry)
};
```

**Rationale**: Trade staleness for performance (user-acceptable)

---

## Rule 5: CODE QUALITY STANDARDS ARE ENFORCED

### Naming Convention

```typescript
// ✅ CLEAR
const redirectLatencyMs = 45;
const isValidSlug = true;
const cacheHitRatio = 0.96;

// ❌ AMBIGUOUS
const lat = 45;
const valid = true;
const ratio = 0.96;
```

### Complexity Limits

```
Function Complexity:
├─ MUST NOT exceed 10 (cyclomatic complexity)
├─ If > 10: Extract sub-functions
└─ Review comment with reasoning

Class Size:
├─ MUST NOT exceed 300 lines
├─ If > 300: Split into modules
└─ Example: RedirectHandler → RedirectResolver + AnalyticsRecorder
```

### Documentation Requirements

```typescript
/**
 * Resolve short URL slug to original URL.
 *
 * CRITICAL PATH: P95 latency < 50ms
 * - Checks Redis cache first (< 1ms)
 * - Falls back to indexed DB query (< 20ms)
 * - Caches result for 5 minutes
 *
 * @param slug - URL slug (1-20 alphanumeric chars)
 * @returns Original URL or null if not found
 * @throws ValidationError if slug format invalid
 * @throws DatabaseError if query fails
 *
 * @example
 * const url = await resolveUrl('abc123');
 * // Returns: 'https://example.com/page'
 */
export async function resolveUrl(slug: string): Promise<string | null> {
  // Implementation...
}
```

**Required Documentation**:
- Public APIs (functions, classes, exports)
- Complex logic (why, not just what)
- Performance-critical sections
- Error handling rationale
- Examples for non-obvious behavior

### Linting & Formatting

```
✅ MUST PASS (before merge):
├─ ESLint (zero errors, zero warnings)
├─ Prettier (auto-format)
├─ TypeScript strict mode
└─ ts-check (type safety)

✅ MUST RUN (before commit):
└─ pre-commit hook: lint + format
```

---

## Rule 6: ANALYTICS MUST BE NON-BLOCKING

### The Analytics Contract

```
REQUEST PATH:
  1. Validate slug (< 1ms)
  2. Resolve URL (< 50ms including cache miss)
  3. Return 301 redirect (< 1ms)

⚠️ DO NOT WAIT FOR:
  ├─ Analytics queue to process
  ├─ Database insert to complete
  ├─ Confirmation of recorded click
  └─ Cache update

USER EXPERIENCE:
  ├─ Redirect appears instant (<50ms)
  ├─ Analytics recorded eventually (within 10s)
  └─ Dashboard stats update hourly
```

### Implementation Pattern (MUST follow)

```typescript
// ❌ WRONG: Blocking analytics
async function redirect(slug) {
  const url = getUrl(slug);
  await recordClickSync(slug);  // BLOCKS redirect!
  return redirect(url);
}

// ✅ CORRECT: Fire-and-forget
async function redirect(slug) {
  const url = getUrl(slug);
  recordClickAsync(slug).catch(logger.error); // No await
  return redirect(url);
}

// ✅ ALSO CORRECT: Queue-based
async function redirect(slug) {
  const url = getUrl(slug);
  analyticsQueue.push({ slug, time: now() }); // Instant
  return redirect(url);
}
```

---

## Rule 7: CONSTITUTION COMPLIANCE IS MANDATORY

### Every PR Must Verify

```checklist
☑ Code Quality Standards
  └─ Linting passes, <10 cyclomatic complexity, documented

☑ Test-First Development
  └─ Coverage ≥85%, tests written before code

☑ User Experience Consistency
  └─ Response format consistent, error messages clear

☑ Performance Requirements
  └─ Redirect P95 <50ms, throughput ≥1000 RPS, analytics async
```

### When in Doubt

Reference: `.specify/memory/constitution.md`
- Section: Core Principles
- Fallback: `.context7/decision-log.md` (ADRs)

---

## Rule 8: COMMON MISTAKES TO AVOID

| Mistake | Impact | Fix |
|---------|--------|-----|
| Awaiting analytics | P95 +100ms (10x worse) | Use fire-and-forget pattern |
| String interpolation in SQL | SQL injection vulnerability | Use parameterized queries |
| No cache invalidation | Stale data for hours | Explicit cache.delete() |
| Synchronous validation | Latency spike | Move to pre-request middleware |
| N+1 queries in dashboard | Database CPU spike | Use JOIN, batch queries |
| Huge client bundles | Slow page load | Use Server Components by default |
| Missing rate limits | DDoS vulnerability | Add rate-limit middleware |
| Hardcoded secrets | Security breach | Use environment variables |

---

## Rule 9: CODE REVIEW CHECKLIST

When reviewing PRs, verify:

```
PERFORMANCE
☑ Redirect latency not increased
☑ Analytics non-blocking (fire-and-forget)
☑ Database queries indexed
☑ Cache strategy documented
☑ Load test passes (if relevant)

SECURITY
☑ No SQL injection vulnerabilities
☑ Input validation present
☑ Rate limiting configured
☑ No secrets in code
☑ CORS headers correct

QUALITY
☑ Coverage ≥85%
☑ Tests written before code
☑ No TypeScript errors
☑ ESLint passes
☑ Functions <10 complexity

ARCHITECTURE
☑ Server Components by default
☑ Async analytics (not blocking)
☑ Follows schema design
☑ Consistent with ADRs
☑ Documented decisions

DOCUMENTATION
☑ Public APIs documented
☑ Complex logic explained
☑ Examples provided
☑ No stale comments
```

---

## Rule 10: ASK BEFORE MAJOR CHANGES

If unsure about a decision:

1. **Check Context7 first**
   - `.context7/decision-log.md` - Why we made this choice
   - `.context7/architecture.md` - How it fits together

2. **Reference Constitution**
   - `.specify/memory/constitution.md` - Governance rules

3. **Propose alternative with tradeoffs**
   ```
   Current: Redis cache for slugs (5-minute TTL)

   Alternative: 24-hour TTL
   Pros: Less cache misses, fewer DB queries
   Cons: Stale URLs after renaming (unlikely but possible)

   Recommendation: Keep 5-minute TTL (safer)
   ```

4. **If still unsure: Open ADR (Architecture Decision Record)**
   - Document context, options, decision, rationale
   - Commit to decision-log.md

---

## Final Principle: OPTIMIZE FOR CLARITY + PERFORMANCE

```
NOT this:
  "Let me add complex caching with exotic algorithms"

BUT this:
  "Let me add simple Redis cache (tested + proven)
   that solves 95% of our latency problem"

NOT this:
  "Can I refactor this to use 5 design patterns?"

BUT this:
  "Can I make this code 20% faster and 20% clearer?"
```

---

## Quick Reference Links

| Document | Purpose |
|----------|---------|
| `.specify/memory/constitution.md` | Governance + principles |
| `.context7/project.json` | Stack + constraints |
| `.context7/decision-log.md` | Architecture decisions (ADRs) |
| `.context7/constants.md` | Performance targets + limits |
| `docs/DATABASE_SCHEMA.md` | SQL schema + optimization |
| `docs/NFR.md` | Non-functional requirements |
| `docs/CORE_LOGIC_SPEC.md` | Redirect handler implementation |
| `docs/MCP_CONTEXT7_SETUP.md` | MCP integration guide |

---

## Sign-Off

**Last Updated**: 2026-01-27
**Constitution Version**: 1.0.0
**Claude's Core Directives**:
1. Performance is non-negotiable
2. Security is mandatory
3. Testing is test-first
4. Architecture is intentional
5. Quality is enforced

**Questions?** → Reference the Constitution or create an ADR.
**Confusion?** → Ask for clarification before implementing.
**Certainty?** → Code with confidence knowing these rules have your back.

---

*This is a living document. Update it when you discover better patterns.*
