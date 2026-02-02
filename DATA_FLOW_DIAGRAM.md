# 🔄 Data Flow Diagram - Dashboard Statistics

## Complete URL Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│                    URL SHORTENER FLOW                           │
└─────────────────────────────────────────────────────────────────┘


STEP 1: CREATE SHORT URL
═════════════════════════════════════════════════════════════════

User Input (Home)
  ↓
[Form: Original URL + Custom Slug]
  ↓
POST /api/v1/urls
  ├─ Validate URL format
  ├─ Check slug uniqueness
  └─ Generate if needed
  ↓
Save to Storage (Dual Maps)
  ├─ urlMapBySlug["mylink"] = UrlData
  └─ urlMapById["url_abc123"] = UrlData
  ↓
Response API
  ├─ id: "url_abc123"
  ├─ slug: "mylink"
  ├─ short_url: "http://localhost:3000/mylink"
  ├─ original_url: "https://example.com"
  ├─ created_at: "2024-01-28T..."
  └─ clicks: 0
  ↓
Form Shows Success
  ├─ Toast: ✓ Success!
  ├─ Short URL copied to clipboard
  ├─ Analytics link: /dashboard/url_abc123
  └─ Stats showing: ID, Slug, Status


STEP 2: ACCESS SHORT URL (Redirect)
═════════════════════════════════════════════════════════════════

User visits: http://localhost:3000/mylink
  ↓
Route Handler [slug]/route.ts
  ├─ GET request received
  └─ slug = "mylink"
  ↓
Call getUrlBySlug("mylink")
  ├─ Lookup in urlMapBySlug
  ├─ urlData = { ..., clicks: 0 }
  ├─ Increment: clicks += 1  (now: 1)
  ├─ Update: last_clicked = now()
  └─ Return: UrlData (modified)
  ↓
HTTP 301 Redirect
  ├─ Status: 301 Moved Permanently
  └─ Location: https://example.com
  ↓
Browser Action
  └─ Navigates to: https://example.com


STEP 3: VIEW ANALYTICS DASHBOARD
═════════════════════════════════════════════════════════════════

User visits: http://localhost:3000/dashboard/url_abc123
  ↓
Route Params
  └─ id = "url_abc123"
  ↓
Call fetchUrlAnalytics(id)
  ├─ Call getUrlById("url_abc123")
  │   ├─ Lookup in urlMapById
  │   ├─ urlData = { ..., clicks: 1 }
  │   ├─ Update: last_clicked = now()  (but don't increment)
  │   └─ Return: UrlData
  │
  ├─ Generate hourly data (mock)
  │   ├─ Distribute clicks across 7 days
  │   ├─ 24 hours per day = 168 data points
  │   ├─ More traffic during 9-17 (business hours)
  │   └─ Mobile: 65%, Desktop: 35%
  │
  └─ Return analytics:
      ├─ total_clicks: 1
      ├─ unique_visitors: 1 (ceil(1 * 0.8))
      ├─ last_click: "2024-01-28T10:35:00Z"
      ├─ mobile_percentage: 65%
      ├─ desktop_percentage: 35%
      └─ hourly_data: [...]
  ↓
Render Dashboard
  ├─ Header: Shows slug, original URL, creation date
  ├─ Stats Cards:
  │   ├─ Total Clicks: 1
  │   ├─ Unique Visitors: 1
  │   ├─ Last Click: 1 second ago
  │   └─ Device: Mobile 65%, Desktop 35%
  ├─ Chart: 7-day trend
  │   ├─ Blue line (total): spike at current hour
  │   ├─ Red line (mobile): 0.65x spike
  │   └─ Yellow line (desktop): 0.35x spike
  └─ Info box: Note about in-memory storage


STEP 4: CLICK SHORT URL AGAIN (Track Multiple Clicks)
═════════════════════════════════════════════════════════════════

User visits again: http://localhost:3000/mylink
  ↓
Route Handler /[slug]
  ├─ Call getUrlBySlug("mylink")
  ├─ clicks: 1 → 2
  ├─ last_clicked: updated
  └─ HTTP 301 redirect
  ↓
Dashboard stays open (browser tab)
  ↓
User refreshes dashboard
  ↓
Dashboard refetches data
  ├─ getUrlById("url_abc123")
  ├─ Returns: clicks: 2, last_clicked: newer timestamp
  └─ Recalculates charts with 2 clicks
  ↓
Stats Cards Update
  ├─ Total Clicks: 2 ✅
  ├─ Unique Visitors: 2 ✅
  ├─ Last Click: 1 second ago ✅
  └─ Chart updated ✅


STORAGE ARCHITECTURE
═════════════════════════════════════════════════════════════════

urlMapBySlug (Primary for redirects)
┌─────────────────────────────────────┐
│ "mylink" → UrlData {                │
│   id: "url_abc123",                 │
│   slug: "mylink",                   │
│   original_url: "https://example", │
│   clicks: 2,                        │
│   last_clicked: "2024-01-28T..."   │
│ }                                   │
│                                     │
│ "github" → UrlData { ... }          │
│ "vercel" → UrlData { ... }          │
└─────────────────────────────────────┘

urlMapById (Secondary for dashboard)
┌─────────────────────────────────────┐
│ "url_abc123" → UrlData {same}       │
│ "url_def456" → UrlData {same}       │
│ "url_ghi789" → UrlData {same}       │
└─────────────────────────────────────┘

Both maps point to same object (shared reference)
When one updates, both reflect change


API ENDPOINTS
═════════════════════════════════════════════════════════════════

1. POST /api/v1/urls
   Request:  { original_url, custom_slug? }
   Response: { id, slug, short_url, ... }
   Stores:   UrlData in both maps
   ────────────────────────────────────

2. GET /[slug]
   Request:  GET http://localhost:3000/mylink
   Process:  Increment clicks, update timestamp
   Response: HTTP 301 redirect to original_url
   ────────────────────────────────────

3. GET /dashboard/[id]
   Request:  GET http://localhost:3000/dashboard/url_abc123
   Process:  Fetch UrlData by ID, generate mock analytics
   Response: Rendered dashboard HTML


KEY INSIGHTS
═════════════════════════════════════════════════════════════════

✓ Dual storage enables fast lookup:
  - By slug: O(1) for redirects
  - By ID: O(1) for dashboard

✓ Clicks tracked on redirect only:
  - Dashboard viewing doesn't increment
  - Actual user visits incremented

✓ Real-time updates:
  - Refresh dashboard to see new clicks
  - No manual cache invalidation needed

✓ Mock data for demo:
  - Device: always 65/35 split
  - Hourly: distributed across 7 days
  - Visitors: 80% of clicks
  - Ready for real data later


FUTURE ENHANCEMENTS
═════════════════════════════════════════════════════════════════

[ ] Replace in-memory with Supabase
[ ] Track actual device type (User-Agent)
[ ] Track geographic location
[ ] Track HTTP referrer
[ ] Real-time WebSocket updates
[ ] Multi-user support
[ ] URL expiration dates
[ ] Password protection
[ ] Custom domains
```

---

## Simple Status Summary

```
CREATE
  User Input
       ↓
  API saves
       ↓
  Two maps
  ├─ by slug (redirect)
  └─ by id (dashboard)

REDIRECT
  User clicks short URL
       ↓
  Lookup by slug
       ↓
  Increment clicks
       ↓
  HTTP 301 redirect

DASHBOARD
  User opens dashboard
       ↓
  Lookup by id
       ↓
  Read current clicks
       ↓
  Generate mock data
       ↓
  Display stats
```
