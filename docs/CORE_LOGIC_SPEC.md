# Core Logic Specification - Redirect at Edge

## Architecture: Edge Middleware Pattern

```
REQUEST FLOW:
┌─────────────────┐
│ User clicks link│
│ example.com/abc │
└────────┬────────┘
         │
    ┌────▼──────────────────────────────────────┐
    │ MIDDLEWARE (Edge Runtime - <5ms)         │
    │ - Parse slug from URL                    │
    │ - Check local cache (Redis)              │
    │ - If miss → Query database (indexed)     │
    └────┬──────────┬─────────────────────────┘
         │          │
      CACHE HIT   CACHE MISS
         │          │
         │     ┌────▼──────────────────────┐
         │     │ Database (10ms P95)       │
         │     │ - idx_urls_slug_active   │
         │     │ - Return URL + cache it  │
         │     └────┬─────────────────────┘
         │          │
         └─────┬────┘
              │
         ┌────▼──────────────────────────────────────┐
         │ REDIRECT RESPONSE (< 50ms total)          │
         │ - 301 Permanent / 302 Temporary           │
         │ - Set Location header                     │
         └────┬──────────────────────────────────────┘
              │
    ┌─────────▼──────────────────────────┐
    │ ASYNC ANALYTICS (Fire-and-forget)  │
    │ - Emit to queue                    │
    │ - Don't wait for response           │
    │ - Batch process every 10s/1000 evt │
    └────────────────────────────────────┘
              │
         ┌────▼──────────────────────────────────────┐
         │ DATABASE INSERT (batch)                   │
         │ - Async: clicks table                     │
         │ - No blocking on user                     │
         │ - Update total_clicks counter             │
         └──────────────────────────────────────────┘
```

## Edge Middleware Implementation

```typescript
// middleware.ts - Runs at Edge Runtime (Vercel/Cloudflare)
import { NextRequest, NextResponse } from 'next/server';
import { RedirectHandler } from '@/lib/redirect';

/**
 * Edge middleware: Handle short URL redirects
 *
 * CRITICAL: This MUST complete in <50ms P95
 * - Use cache-first pattern
 * - Minimal CPU work
 * - No blocking I/O
 */
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Match pattern: /{slug} (but not /api, /admin, etc.)
  const slugMatch = path.match(/^\/([a-zA-Z0-9_-]{1,20})$/);

  if (!slugMatch) {
    return NextResponse.next(); // Let other routes handle it
  }

  const slug = slugMatch[1];

  try {
    // Get URL (cached or from DB)
    const targetUrl = await RedirectHandler.resolveUrl(slug);

    if (!targetUrl) {
      return NextResponse.json(
        { error: 'Short URL not found' },
        { status: 404 }
      );
    }

    // Fire-and-forget: Enqueue analytics
    // Do NOT await - we want <50ms redirect
    RedirectHandler.recordClickAsync(slug, request).catch(err => {
      console.error('[Analytics] Failed to queue click:', err);
      // Silent fail - don't block user
    });

    // Redirect with appropriate status
    const redirectResponse = NextResponse.redirect(targetUrl, {
      status: 301 // Permanent - cached by browsers
    });

    // Security headers
    redirectResponse.headers.set('Cache-Control', 'public, max-age=31536000'); // 1 year
    redirectResponse.headers.set('X-Redirect-Source', 'shortener');

    return redirectResponse;

  } catch (error) {
    console.error('[Redirect] Error processing slug:', slug, error);

    // Graceful degradation: Return 503 if database fails
    return NextResponse.json(
      { error: 'Service temporarily unavailable' },
      { status: 503 }
    );
  }
}

// Config: Specify which paths use this middleware
export const config = {
  matcher: [
    '/:slug((?!api|_next|static|admin|dashboard)[a-zA-Z0-9_-]*)',
  ],
};
```

## Redirect Handler Logic

```typescript
// lib/redirect.ts - Business logic for redirects
import { Redis } from '@upstash/redis';
import { createClient } from '@supabase/supabase-js';

const redis = new Redis({
  url: process.env.REDIS_URL,
  token: process.env.REDIS_TOKEN,
});

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Cache Configuration
 */
const CACHE_CONFIG = {
  URL_MAPPING: 60 * 5,        // 5 minutes for slug→URL
  STATS: 60 * 60,              // 1 hour for stats
  NOT_FOUND: 60,               // 1 minute for 404s
};

/**
 * Resolve slug to original URL
 *
 * Performance path:
 * 1. Redis cache (sub-millisecond)
 * 2. Database with index (10-50ms)
 * 3. Cache result + return
 */
export const RedirectHandler = {
  async resolveUrl(slug: string): Promise<string | null> {
    // Input validation (strict regex)
    if (!this.isValidSlug(slug)) {
      throw new ValidationError(`Invalid slug format: ${slug}`);
    }

    // Layer 1: Check Redis cache
    const cacheKey = `url:${slug}:mapping`;
    let cached = await this.getCached(cacheKey);

    if (cached) {
      console.log(`[Cache] HIT for slug: ${slug}`);
      return cached;
    }

    console.log(`[Cache] MISS for slug: ${slug}, querying DB`);

    // Layer 2: Query database (with index)
    const { data, error } = await supabase
      .from('urls')
      .select('original_url, expires_at')
      .eq('slug', slug)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) {
      console.error('[DB] Error querying slug:', error);
      throw new DatabaseError(`Failed to resolve slug: ${error.message}`);
    }

    if (!data) {
      // Cache 404s briefly to prevent database hammering
      await redis.setex(`${cacheKey}:notfound`, CACHE_CONFIG.NOT_FOUND, '1');
      return null;
    }

    // Check expiration
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      return null;
    }

    // Layer 3: Cache the result
    await redis.setex(
      cacheKey,
      CACHE_CONFIG.URL_MAPPING,
      data.original_url
    );

    return data.original_url;
  },

  /**
   * Record analytics asynchronously
   *
   * CRITICAL: Must NOT block redirect response
   * - Queues to Redis for batch processing
   * - Returns immediately
   */
  async recordClickAsync(
    slug: string,
    request: NextRequest
  ): Promise<void> {
    try {
      // Extract metadata (non-blocking)
      const metadata = this.extractMetadata(request);

      // Queue to Redis (very fast)
      const queueKey = 'analytics:queue';
      await redis.lpush(queueKey, JSON.stringify({
        slug,
        timestamp: Date.now(),
        ...metadata,
      }));

      // Trigger batch flush if queue is large
      const queueLength = await redis.llen(queueKey);
      if (queueLength >= 1000) {
        // Fire async flush (don't await)
        this.flushAnalyticsQueue().catch(err => {
          console.error('[Analytics] Flush failed:', err);
        });
      }

    } catch (error) {
      // Silent fail - never block user
      console.warn('[Analytics] Failed to queue:', error);
    }
  },

  /**
   * Batch flush analytics (runs periodically)
   *
   * Called via:
   * - Cron job (every 10 seconds)
   * - On-demand when queue > 1000 items
   */
  async flushAnalyticsQueue(): Promise<void> {
    const queueKey = 'analytics:queue';

    try {
      // Get batch (up to 1000 items)
      const batch = await redis.lrange(queueKey, 0, 999);

      if (batch.length === 0) {
        console.log('[Analytics] Queue empty, nothing to flush');
        return;
      }

      // Parse items
      const clicks = batch.map(item => {
        const parsed = JSON.parse(item);
        return {
          url_id: parsed.slug, // Will lookup URL by slug first
          referrer: parsed.referrer,
          user_agent: parsed.userAgent,
          ip_address: parsed.ip,
          device_type: parsed.deviceType,
          os_name: parsed.osName,
          browser_name: parsed.browserName,
          country_code: parsed.countryCode,
          clicked_at: new Date(parsed.timestamp),
        };
      });

      // BEFORE inserting, resolve slugs to url_ids
      const enriched = await this.enrichClicksWithUrlIds(clicks);

      // Batch insert to database (parameterized!)
      const { error } = await supabase
        .from('clicks')
        .insert(enriched);

      if (error) {
        console.error('[Analytics] Insert failed:', error);
        // TODO: Send to dead-letter queue for retry
        throw error;
      }

      // Remove processed items from queue
      await redis.ltrim(queueKey, batch.length, -1);

      console.log(`[Analytics] Flushed ${batch.length} clicks`);

    } catch (error) {
      console.error('[Analytics] Flush error:', error);
      // Retry logic would go here
    }
  },

  /**
   * Enrich clicks with URL IDs (lookup from database)
   */
  private async enrichClicksWithUrlIds(clicks: any[]): Promise<any[]> {
    // Get unique slugs
    const slugs = [...new Set(clicks.map(c => c.url_id))];

    // Batch query: slug → id mapping
    const { data: urls } = await supabase
      .from('urls')
      .select('id, slug')
      .in('slug', slugs);

    const slugToId = Object.fromEntries(
      urls?.map(u => [u.slug, u.id]) || []
    );

    // Map clicks to use url_id instead of slug
    return clicks.map(click => ({
      ...click,
      url_id: slugToId[click.url_id],
    })).filter(click => click.url_id); // Remove unmapped
  },

  /**
   * Extract request metadata for analytics
   */
  private extractMetadata(request: NextRequest): object {
    const userAgent = request.headers.get('user-agent') || '';
    const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown';
    const referrer = request.headers.get('referer') || '';

    return {
      userAgent,
      ip,
      referrer,
      deviceType: this.parseDeviceType(userAgent),
      osName: this.parseOS(userAgent),
      browserName: this.parseBrowser(userAgent),
      countryCode: request.geo?.country || 'XX',
    };
  },

  private isValidSlug(slug: string): boolean {
    return /^[a-zA-Z0-9_-]{1,20}$/.test(slug);
  }

  private async getCached(key: string): Promise<string | null> {
    try {
      const value = await redis.get(key);
      return value ? String(value) : null;
    } catch (error) {
      // If Redis fails, continue without cache
      console.warn('[Cache] Read error:', error);
      return null;
    }
  }

  private parseDeviceType(ua: string): string {
    if (/mobile|android|iphone/i.test(ua)) return 'mobile';
    if (/tablet|ipad/i.test(ua)) return 'tablet';
    if (/bot|crawler|spider/i.test(ua)) return 'bot';
    return 'desktop';
  }

  private parseOS(ua: string): string {
    if (/windows/i.test(ua)) return 'Windows';
    if (/mac/i.test(ua)) return 'macOS';
    if (/linux/i.test(ua)) return 'Linux';
    if (/android/i.test(ua)) return 'Android';
    if (/iphone|ios/i.test(ua)) return 'iOS';
    return 'Unknown';
  }

  private parseBrowser(ua: string): string {
    if (/chrome/i.test(ua)) return 'Chrome';
    if (/firefox/i.test(ua)) return 'Firefox';
    if (/safari/i.test(ua)) return 'Safari';
    if (/edge/i.test(ua)) return 'Edge';
    return 'Unknown';
  }
};
```

## Cron Job for Analytics Flush

```typescript
// api/cron/flush-analytics.ts
// Called every 10 seconds by Vercel Cron

import { NextRequest, NextResponse } from 'next/server';
import { RedirectHandler } from '@/lib/redirect';

export async function GET(request: NextRequest) {
  // Verify cron secret
  if (request.headers.get('Authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await RedirectHandler.flushAnalyticsQueue();
    return NextResponse.json({
      status: 'ok',
      message: 'Analytics flushed'
    });
  } catch (error) {
    console.error('[Cron] Flush failed:', error);
    return NextResponse.json(
      { error: 'Flush failed' },
      { status: 500 }
    );
  }
}
```

## Performance Optimization Checklist

```typescript
✓ REDIRECT CHAIN (<50ms P95)
  - [ ] Middleware runs at edge (geographic proximity)
  - [ ] Cache-first pattern (Redis < 5ms)
  - [ ] Indexed database query (10-50ms)
  - [ ] No blocking I/O
  - [ ] Early return after 301

✓ ANALYTICS (Non-blocking)
  - [ ] Fire-and-forget pattern
  - [ ] Batch queue in Redis
  - [ ] Async flush every 10s/1000 items
  - [ ] Parameterized SQL queries
  - [ ] No N+1 queries

✓ ERROR HANDLING
  - [ ] Circuit breaker for Redis
  - [ ] Fallback to DB if cache down
  - [ ] 503 if database unavailable
  - [ ] Monitoring & alerting configured

✓ SECURITY
  - [ ] Rate limiting by IP (429 on limit)
  - [ ] SQL injection protection (parameterized)
  - [ ] XSS prevention (no user code execution)
  - [ ] CORS headers configured
```

## Load Test Validation

```bash
# Before production, run:
yarn test:load:redirect

# Expected results:
# - P95 latency: < 50ms ✓
# - P99 latency: < 100ms ✓
# - Cache hit ratio: > 95% ✓
# - Error rate: < 0.01% ✓
# - 404 performance: < 20ms (cache miss optimal)
```
