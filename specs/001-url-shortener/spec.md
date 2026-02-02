# Feature Specification: Professional URL Shortener with Real-Time Analytics

**Feature Branch**: `001-url-shortener`
**Created**: 2026-01-27
**Status**: In Development
**Input**: Xây dựng dịch vụ URL Shortener chuyên nghiệp với hệ thống Analytics thời gian thực

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.

  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - Create Short URL (Priority: P1)

**As a** content creator or marketer
**I want to** convert long URLs into memorable short links
**So that** I can share them easily and track their performance

**Why this priority**: Core MVP feature that provides immediate user value and is foundation for all other features.

**Independent Test**: Can test independently by creating a short URL and verifying it's stored correctly with proper slug generation.

**Acceptance Scenarios**:

1. **Given** valid long URL (e.g., "https://example.com/very/long/path"), **When** user clicks "Create Short URL", **Then** system generates random 6-character slug and returns short link
2. **Given** user provides custom slug (e.g., "my-campaign"), **When** slug is available, **Then** system creates URL with custom slug
3. **Given** user provides custom slug that exists, **When** slug is submitted, **Then** system returns 409 Conflict error
4. **Given** invalid URL, **When** user submits, **Then** system returns 400 Bad Request with validation message
5. **Given** authenticated user creates URL, **When** creation succeeds, **Then** URL is associated with user account

---

### User Story 2 - Redirect with Real-Time Analytics (Priority: P1)

**As a** user clicking a short link
**I want to** be instantly redirected to original URL
**So that** my user experience is seamless and fast

**Why this priority**: Core MVP - every interaction depends on this. Performance-critical path affecting all users.

**Independent Test**: Can test independently by accessing short URL and verifying <50ms redirect latency with analytics recorded asynchronously.

**Acceptance Scenarios**:

1. **Given** valid short URL, **When** user accesses it, **Then** system performs 301 redirect in <50ms P95 latency
2. **Given** redirect performed, **When** event completes, **Then** analytics queued asynchronously without blocking response
3. **Given** invalid short URL, **When** user accesses, **Then** system returns 404 Not Found
4. **Given** URL soft-deleted, **When** user accesses, **Then** system returns 410 Gone
5. **Given** rate limit exceeded, **When** user makes request, **Then** system returns 429 Too Many Requests

---

### User Story 3 - View Analytics Dashboard (Priority: P1)

**As a** URL owner
**I want to** see real-time analytics about my shortened URLs
**So that** I can understand traffic patterns and optimize campaigns

**Why this priority**: Core MVP - users need visibility into performance. Enables data-driven decisions.

**Independent Test**: Can test independently by creating URL, generating clicks, verifying dashboard displays correct statistics within 5 minutes.

**Acceptance Scenarios**:

1. **Given** user is logged in and owns URLs, **When** navigating to dashboard, **Then** list displays all URLs with click counts
2. **Given** user clicks on specific URL, **When** detail view loads, **Then** shows click trend, referrers, devices, geography
3. **Given** analytics exist, **When** dashboard loads, **Then** displays within 100ms (Server-side rendering)
4. **Given** no clicks recorded, **When** dashboard displays URL, **Then** shows "0 clicks" with message
5. **Given** multiple URLs, **When** user sorts by clicks, **Then** returns descending by click count

---

### User Story 4 - Manage URLs (Priority: P2)

**As a** URL owner
**I want to** edit, delete, or disable my shortened URLs
**So that** I can maintain control over my links

**Why this priority**: High value lifecycle management - enables users to pause campaigns or update targets.

**Independent Test**: Can test independently by updating URL target and verifying new destination is used for redirects.

**Acceptance Scenarios**:

1. **Given** user owns URL, **When** updating target, **Then** future redirects use new destination
2. **Given** user disables URL, **When** accessing link, **Then** system returns 410 Gone
3. **Given** user deletes URL, **When** checking dashboard, **Then** URL removed from list but analytics retained
4. **Given** user updates metadata, **When** changes saved, **Then** reflected in dashboard immediately

---

### User Story 5 - Secure Against Brute-Force (Priority: P2)

**As a** system operator
**I want to** protect against malicious slug enumeration
**So that** service remains available and secure

**Why this priority**: Production stability - prevents abuse patterns and ensures availability.

**Independent Test**: Can test independently by simulating rapid requests from single IP and verifying rate limiting.

**Acceptance Scenarios**:

1. **Given** >100 requests/min from single IP, **When** threshold exceeded, **Then** returns 429 Too Many Requests
2. **Given** rate limit triggered, **When** waiting 1 minute, **Then** IP unblocked
3. **Given** 429 error, **When** user views response, **Then** includes `Retry-After` header

---

### Edge Cases

- **Slug with special characters**: Only alphanumeric, dash, underscore allowed (validated with regex `/^[a-zA-Z0-9_-]{1,20}$/`)
- **Extremely long URLs**: Accept up to 2048 chars per RFC, reject if exceeded with 413 Payload Too Large
- **Analytics queue failure**: Implement dead-letter queue for retry, alert monitoring system
- **Timezone differences**: All timestamps stored in UTC, frontend converts to user timezone
- **Concurrent requests**: Redis atomic increment for click counting, eventual consistency within 1 minute
- **Cache invalidation**: TTL-based (5 min for redirect cache), manual purge via admin API
- **IP anonymization**: After 7 days, IP addresses hashed and anonymized (GDPR compliance)
- **High-volume URLs**: Top 1% of URLs get >95% traffic - cache-first strategy optimizes for this (Pareto principle)

## Requirements *(mandatory)*

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right functional requirements.
-->

### Functional Requirements

#### Slug Management (FR-1.x)
- **FR-1.1**: System MUST support random slug generation (6-20 characters, alphanumeric + dash + underscore)
- **FR-1.2**: System MUST allow custom slug specification (1-20 characters, same character set)
- **FR-1.3**: System MUST validate slug uniqueness per user (no duplicates under same account)
- **FR-1.4**: System MUST reject reserved slugs (admin, api, dashboard, auth, etc.)
- **FR-1.5**: Slug MUST be case-insensitive for lookup but preserved in display

#### URL Mapping & Redirects (FR-2.x)
- **FR-2.1**: System MUST store mapping between short slug and original URL
- **FR-2.2**: System MUST perform 301 Moved Permanently redirects (SEO preservation)
- **FR-2.3**: System MUST preserve query parameters and fragments in redirect
- **FR-2.4**: Redirect MUST complete with latency P95 < 50ms, P99 < 100ms
- **FR-2.5**: System MUST support both HTTP and HTTPS URLs

#### Analytics Collection (FR-3.x)
- **FR-3.1**: System MUST collect analytics asynchronously (non-blocking redirect)
- **FR-3.2**: System MUST record: timestamp, referrer, user-agent, IP (anonymized)
- **FR-3.3**: System MUST derive: device type (mobile/desktop), browser, OS from user-agent
- **FR-3.4**: System MUST derive: country/city via GeoIP lookup
- **FR-3.5**: System MUST NOT collect PII (personally identifiable information)
- **FR-3.6**: System MUST anonymize IPs after 7 days (GDPR compliance)
- **FR-3.7**: System MUST batch analytics (flush every 10s or 1000 events)

#### Dashboard (FR-4.x)
- **FR-4.1**: Dashboard MUST display total clicks with aggregate statistics
- **FR-4.2**: Dashboard MUST show click trend chart (hourly, last 7/30 days)
- **FR-4.3**: Dashboard MUST display top referrers (domain breakdown, top 10)
- **FR-4.4**: Dashboard MUST show device breakdown (Mobile % vs Desktop %)
- **FR-4.5**: Dashboard MUST display geographic distribution (top 10 countries)
- **FR-4.6**: Dashboard MUST load all statistics within 100ms
- **FR-4.7**: Dashboard MUST support date range filtering (user-selected)

#### URL Management (FR-5.x)
- **FR-5.1**: System MUST allow updating target URL for existing short link
- **FR-5.2**: System MUST support soft-delete (link returns 410, analytics retained)
- **FR-5.3**: System MUST support disabling/enabling URL without deletion
- **FR-5.4**: System MUST allow updating URL metadata (title, description, tags)
- **FR-5.5**: System MUST allow exporting analytics as CSV

#### Security & Rate Limiting (FR-6.x)
- **FR-6.1**: System MUST use parameterized queries for all database operations (MANDATORY - SQL injection prevention)
- **FR-6.2**: System MUST enforce rate limiting: 100 requests/min per IP for redirect
- **FR-6.3**: System MUST enforce rate limiting: 50 requests/min per user for API
- **FR-6.4**: System MUST validate all input (slug format, URL format, etc.)
- **FR-6.5**: System MUST use HTTPS for all connections (TLS 1.2+)
- **FR-6.6**: System MUST enforce CSRF protection on state-changing operations

### Key Entities

- **URL**: Represents shortened link mapping (slug → original_url). Belongs to user. Can be enabled/disabled.
- **Click Event**: Represents analytics event when user accesses short link. Includes referrer, device, location. Many clicks per URL.
- **User**: Represents URL owner. Authenticated via JWT. Can manage and view analytics for own URLs.
- **Share Link**: Optional entity for sharing analytics without edit access (future phase)

## Success Criteria *(mandatory)*

### Performance Metrics (Non-Negotiable)

- **SC-001**: Redirect response time P95 < 50ms (from cache), P99 < 100ms
- **SC-002**: Redirect response time P95 < 200ms (cache miss with DB query)
- **SC-003**: Dashboard page load < 100ms (Server-side rendering)
- **SC-004**: API response time P95 < 200ms
- **SC-005**: Cache hit ratio > 95% for redirect operations
- **SC-006**: Analytics batch flush processes 1000 events in <5 seconds

### Scalability Metrics

- **SC-007**: System supports 10,000 concurrent users without degradation
- **SC-008**: System supports 10,000+ requests/second peak throughput
- **SC-009**: Application layer is horizontally scalable (stateless)
- **SC-010**: System handles 1 million URLs in database
- **SC-011**: System handles 10 billion click events with partitioning/archival

### Reliability Metrics

- **SC-012**: System uptime 99.9% SLA (4.38 hours downtime/month)
- **SC-013**: System gracefully handles Redis cache failures (fallback to DB)
- **SC-014**: MTTR (Mean Time To Recovery) < 4 hours for critical incidents
- **SC-015**: Zero data loss for URLs (backup/replication strategy)

### Quality Metrics

- **SC-016**: Test coverage ≥85% (unit + integration tests)
- **SC-017**: Zero critical security vulnerabilities (OWASP Top 10 compliance)
- **SC-018**: Code review checklist enforced before PR merge
- **SC-019**: All public APIs documented (OpenAPI/Swagger)
- **SC-020**: Linting: zero ESLint warnings, 100% TypeScript strict mode

### User Experience Metrics

- **SC-021**: URL creation flow completes in <5 seconds (UI responsiveness)
- **SC-022**: Error messages are clear and actionable (not technical)
- **SC-023**: Mobile experience fully supported (responsive design)
- **SC-024**: 90% of users successfully create first short URL on first attempt
- **SC-025**: Perceived redirect latency <100ms (user perception threshold)
