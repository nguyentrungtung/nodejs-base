# Implementation Plan: Webhooks & Integration Platform

**Branch**: `010-webhooks-integration` | **Date**: 2026-07-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/010-webhooks-integration/spec.md`

---

## Summary

Implements a full bidirectional webhook and integration platform on top of the existing BullMQ queue infrastructure (feature 009). The core deliverables are:

1. **Outbound webhook engine** — register HTTP endpoints, subscribe to domain events, deliver signed JSON payloads with at-least-once semantics, 24-hour retry window, circuit breaker, and delivery log.
2. **Inbound channel management** — isolated per-partner URLs with HMAC signature validation, per-channel rate limiting (Redis), IP allowlisting, payload routing to typed handlers, and full event log.
3. **Integration marketplace** — pre-built adapters (Slack, Zapier, WooCommerce) using the Strategy pattern; simple connect/disconnect wizard in the frontend.
4. **RBAC** — 12 permissions under `webhook.*` and `integration.*`, seeded for ADMIN and SUPER_ADMIN.
5. **Frontend** — 4 admin pages (Feature-Sliced Design): Webhook Dashboard, Webhook Detail, Inbound Channels, Integration Marketplace.
6. **Seed data** — permissions, event catalog, demo webhook endpoint, demo inbound channel.

**User input requirements encoded**: modular single `webhook` module following P2, RBAC permissions per P19.3, seed data per P11, visual admin UI per P4/P16.

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 20 LTS

**Primary Dependencies (Backend)**:
- `bullmq` ^5.x (already installed, feature 009) — delivery queue with exponential backoff + DLQ
- `cockatiel` — circuit breaker for outbound HTTP (already in use per P28 pattern)
- `nanoid` — unique event ID generation for payload envelope
- `node:crypto` (built-in) — HMAC-SHA256 signing + secret generation

**Primary Dependencies (Frontend)**:
- `@tanstack/react-query` — delivery log polling + integration status
- `react-hook-form` + `zod` — webhook and channel creation forms
- `shadcn/ui` + Tailwind — existing component library

**Storage**:
- PostgreSQL 15+ (Prisma) — 6 new tables: `tbl_webhook_endpoints`, `tbl_webhook_subscriptions`, `tbl_webhook_delivery_attempts`, `tbl_webhook_inbound_channels`, `tbl_webhook_inbound_logs`, `tbl_integration_connectors`, `tbl_webhook_event_catalog`
- Redis — rate limiting counters (per-channel INCR/EXPIRE), BullMQ delivery queue

**Testing**: Jest + Supertest (backend), Vitest + RTL (frontend)

**Target Platform**: Linux server (Docker Compose), existing deployment infrastructure

**Project Type**: Web application — modular monolith (single `webhook` module, self-contained)

**Performance Goals**:
- Outbound delivery: 99% delivered within 5 seconds (SC-001)
- Inbound acknowledgment: 99.5% within 3 seconds (SC-003), decoupled from processing
- Rate limit check: < 5ms overhead per inbound request (Redis O(1))
- Delivery log query: p95 < 200ms for last 50 deliveries

**Constraints**:
- Inbound HTTP handler MUST respond within 3 seconds regardless of processing duration → decouple validation/ack from handler execution using async job
- Outbound secrets never returned after creation — stored as SHA-256 hash; plaintext returned once on creation only
- Zero changes to existing queue infrastructure; `webhook` module uses `jobDispatcher` from `@common/queue`

**Scale/Scope**:
- Event types: 6 built-in (extensible via event catalog table)
- Integration connectors: 3 (Slack, Zapier, WooCommerce)
- Webhook endpoints per tenant: no explicit limit in v1
- Delivery log retention: 30 days (indexed by `created_at`, cleanup job in scheduler)

---

## Constitution Check

*GATE: Must pass before implementation.*

| Principle | Check | Status |
|-----------|-------|--------|
| **P2 — Modular Monolith** | Single `modules/webhook/` module; no other module imports from it | ✅ PASS |
| **P3 — Layered Architecture** | Controller → Service → Repository per sub-domain (outbound, inbound, integration) | ✅ PASS |
| **P6 — Singleton Pattern** | `WebhookHttpClient` instantiated once; circuit breakers per-endpoint keyed by ID | ✅ PASS |
| **P7 — Cross-Module Comms** | `webhook.events.ts` subscribes to domain events via `eventBus`; no deep module imports | ✅ PASS |
| **P8 — Design Patterns** | Strategy for marketplace adapters; Adapter for `WebhookHttpClient`; Observer for domain events | ✅ PASS |
| **P9 — DB Standards** | All 7 tables: `tbl_` prefix, UUID PK, snake_case columns, soft delete, audit columns | ✅ PASS |
| **P10 — Migration** | Single Prisma migration `20260702200000_add_webhook_tables`; no manual SQL | ✅ PASS |
| **P11 — Seeder** | `prisma/seeds/10_webhook.ts` — idempotent upserts for permissions, event catalog, demo data | ✅ PASS |
| **P12 — REST API** | Routes under `/api/v1/webhooks`, `/api/v1/webhook-channels`, `/api/v1/integrations`, `/api/v1/webhook-events` | ✅ PASS |
| **P16.1 — i18n** | All frontend strings via `t('ui.webhook.*')` and `t('ui.integration.*')`; keys added to all 3 locale files | ✅ PASS |
| **P17 — Testing** | Unit tests for services; integration tests for all route groups; Supertest for inbound endpoint | ✅ PASS |
| **P18 — Security** | Inbound endpoint signature-validated (not JWT); outbound secrets hashed; HTTPS required for target URLs | ✅ PASS |
| **P19.3 — RBAC** | 12 permissions seeded; all routes guarded by `requirePermission()`; no `req.user.role === 'ADMIN'` | ✅ PASS |
| **P21 — Scaffolding** | `./scripts/scaffold/module.sh webhook` run first; seeder via `./scripts/scaffold/seeder.sh 10_webhook` | ✅ PASS |
| **P28 — Resilience** | `WebhookHttpClient` wraps outbound HTTP with timeout (5s) + retry (3 attempts) + circuit breaker (per endpoint) | ✅ PASS |
| **P29 — Queue** | Delivery job: `webhook.deliver`; priority `high`; serializable payload (only IDs); 24h TTL via job handler check | ✅ PASS |
| **P30 — Config Strategy** | `WEBHOOK_ENCRYPTION_KEY` in `.env`; default rate limit in code constant; connector types in code enum | ✅ PASS |
| **P33 — Breadcrumb** | All 4 pages use `BreadcrumbNav`; labels are i18n keys | ✅ PASS |

**Violations requiring justification**: None

---

## Project Structure

### Documentation (this feature)

```text
specs/010-webhooks-integration/
├── plan.md              # This file
├── research.md          # Phase 0 — architecture decisions
├── data-model.md        # Phase 1 — Prisma schema + state transitions
├── quickstart.md        # Phase 1 — verification scenarios
├── contracts/
│   └── api-additions.yaml  # Phase 1 — OpenAPI additions
├── checklists/
│   └── requirements.md     # Spec quality checklist
└── tasks.md             # Phase 2 — generated by /speckit-tasks
```

### Source Code

```text
backend/
├── src/
│   └── modules/
│       └── webhook/                          # NEW — self-contained module
│           ├── webhook.controller.ts         # Outbound webhook REST handlers
│           ├── webhook.service.ts            # Outbound business logic
│           ├── webhook.repository.ts         # DB access (endpoints + deliveries)
│           ├── webhook.routes.ts             # Express router + permission guards
│           ├── webhook.schema.ts             # Zod schemas (CreateWebhook, etc.)
│           ├── webhook.types.ts              # Domain types + interfaces
│           ├── webhook.jobs.ts               # BullMQ job handler: webhook.deliver
│           ├── webhook.events.ts             # Domain event subscriptions → delivery dispatch
│           ├── channel.controller.ts         # Inbound channel REST handlers
│           ├── channel.service.ts            # Inbound channel business logic
│           ├── channel.repository.ts         # DB access (channels + logs)
│           ├── channel.routes.ts             # Express router for /webhook-channels
│           ├── channel.schema.ts             # Zod schemas (CreateChannel, etc.)
│           ├── inbound.handler.ts            # Public inbound HTTP receiver (/inbound/:slug)
│           ├── inbound.service.ts            # Signature validation + rate limit + routing
│           ├── integration.controller.ts     # Marketplace integration REST handlers
│           ├── integration.service.ts        # Marketplace business logic
│           ├── integration.repository.ts     # DB access (connectors)
│           ├── integration.routes.ts         # Express router for /integrations
│           ├── integration.schema.ts         # Zod schemas
│           ├── delivery.service.ts           # Outbound HTTP delivery + signing + circuit breaker
│           ├── event-catalog.service.ts      # Event catalog queries
│           ├── adapters/
│           │   ├── integration-adapter.ts    # IntegrationAdapter interface
│           │   ├── slack.adapter.ts          # Slack Incoming Webhooks adapter
│           │   ├── zapier.adapter.ts         # Zapier webhook adapter
│           │   └── woocommerce.adapter.ts    # WooCommerce webhook adapter
│           └── index.ts                      # PUBLIC: exports for other modules (none needed in v1)
│
├── prisma/
│   ├── migrations/
│   │   └── 20260702200000_add_webhook_tables/
│   │       └── migration.sql
│   └── seeds/
│       └── 10_webhook.ts                     # NEW — permissions + event catalog + demo data
│
└── src/
    ├── app.ts                                # MODIFIED — register webhook routes
    └── common/
        └── events/
            └── domain-events.ts             # MODIFIED — add 6 new event types

frontend/
└── src/
    ├── entities/
    │   ├── webhook/                          # NEW
    │   │   ├── api/webhook.api.ts
    │   │   ├── model/webhook.types.ts
    │   │   └── index.ts
    │   └── integration/                      # NEW
    │       ├── api/integration.api.ts
    │       ├── model/integration.types.ts
    │       └── index.ts
    ├── features/
    │   ├── webhook-management/               # NEW — outbound CRUD + delivery log
    │   │   ├── ui/
    │   │   │   ├── WebhookForm.tsx
    │   │   │   ├── WebhookList.tsx
    │   │   │   └── DeliveryLogTable.tsx
    │   │   ├── model/
    │   │   │   └── useWebhooks.ts
    │   │   └── index.ts
    │   ├── inbound-channels/                 # NEW — channel CRUD + log
    │   │   ├── ui/
    │   │   │   ├── ChannelForm.tsx
    │   │   │   ├── ChannelList.tsx
    │   │   │   └── InboundLogTable.tsx
    │   │   ├── model/
    │   │   │   └── useChannels.ts
    │   │   └── index.ts
    │   └── integration-marketplace/          # NEW — connector cards + connect wizard
    │       ├── ui/
    │       │   ├── ConnectorCard.tsx
    │       │   ├── ConnectorGrid.tsx
    │       │   └── ConnectWizard.tsx
    │       ├── model/
    │       │   └── useIntegrations.ts
    │       └── index.ts
    ├── pages/
    │   ├── WebhookDashboardPage.tsx          # NEW — /webhooks
    │   ├── WebhookDetailPage.tsx             # NEW — /webhooks/:id
    │   ├── InboundChannelsPage.tsx           # NEW — /webhook-channels
    │   └── IntegrationMarketplacePage.tsx    # NEW — /integrations
    ├── app/
    │   └── router.tsx                        # MODIFIED — add 4 new routes
    └── widgets/
        └── AppShell/
            └── AdminSidebar.tsx             # MODIFIED — add Webhooks section

backend/src/locales/                         # MODIFIED — add ui.webhook.* + ui.integration.* keys
  en.json  vi.json  fr.json
```

---

## Scaffold Commands

Run in order before writing business logic:

```bash
# 1. Scaffold the webhook module (creates all layer files + test stubs)
cd backend
./scripts/scaffold/module.sh webhook

# 2. Scaffold the seeder
./scripts/scaffold/seeder.sh 10_webhook

# 3. Create migration (after updating prisma/schema.prisma)
./scripts/scaffold/migration.sh add_webhook_tables
```

---

## Implementation Phases

### Phase A — Backend Core (Outbound Webhooks)

**Files to create/modify**:
1. `common/events/domain-events.ts` — add 6 new event types
2. `prisma/schema.prisma` — add 7 new Prisma models
3. Run migration
4. `modules/webhook/webhook.types.ts` — domain types
5. `modules/webhook/webhook.repository.ts` — DB access
6. `modules/webhook/delivery.service.ts` — HMAC signing, payload envelope, field exclusion, HTTP call with circuit breaker
7. `modules/webhook/webhook.jobs.ts` — `webhook.deliver` job handler with 24h expiry check
8. `modules/webhook/webhook.events.ts` — subscribe to domain events, enqueue delivery jobs
9. `modules/webhook/webhook.service.ts` — CRUD + delivery log + resend logic
10. `modules/webhook/webhook.schema.ts` — Zod schemas
11. `modules/webhook/webhook.controller.ts` + `webhook.routes.ts`
12. `app.ts` — register routes

**Key patterns**:
- Payload envelope: `{ event, version, id, timestamp, data }` — `id` = nanoid()
- Field exclusion: applied to `data` object using dot-notation paths before signing
- HMAC signing: `X-Webhook-Signature: sha256=<hex>` (Node.js `crypto.createHmac`)
- Secret storage: store `sha256(secret)` in DB; return plaintext once on creation
- Circuit breaker: `cockatiel` per webhook endpoint, keyed by `webhookId`
- 24h check: in job handler, if `Date.now() - firstAttemptedAt > 24h` → mark `permanently_failed` + skip retry

### Phase B — Backend Inbound

**Files to create/modify**:
1. `modules/webhook/channel.types.ts`, `channel.repository.ts`, `channel.service.ts`, `channel.schema.ts`, `channel.controller.ts`, `channel.routes.ts`
2. `modules/webhook/inbound.service.ts` — signature validation, rate limit (Redis INCR), IP check, payload size check, duplicate detection, handler routing
3. `modules/webhook/inbound.handler.ts` — public HTTP handler mounted at `/api/v1/webhooks/inbound/:slug` (no `requireAuth`)
4. Register inbound handler in `app.ts` (before `requireAuth` middleware chain)

**Key patterns**:
- Rate limit: `INCR webhook:ratelimit:{channelId}:{minuteEpoch}` → `EXPIRE 60`; compare to `channel.rateLimit`
- Duplicate: SHA-256 hash of `(channelId + eventType + payload)` → check `tbl_webhook_inbound_logs` for hash < 5 min ago
- Response: always ack within 3 seconds; decouple processing with async `setImmediate` or queue
- Inbound handlers: handler registry `Map<string, InboundEventHandler>` in `inbound.service.ts`

### Phase C — Backend Marketplace Integrations

**Files to create/modify**:
1. `modules/webhook/adapters/integration-adapter.ts` — interface
2. `modules/webhook/adapters/slack.adapter.ts` — POST to Slack webhook URL; format message
3. `modules/webhook/adapters/zapier.adapter.ts` — POST to Zapier hook URL
4. `modules/webhook/adapters/woocommerce.adapter.ts` — POST to WC endpoint
5. `modules/webhook/integration.types.ts`, `integration.repository.ts`, `integration.service.ts`, `integration.schema.ts`, `integration.controller.ts`, `integration.routes.ts`
6. Adapter factory: `getAdapter(connectorType: ConnectorType): IntegrationAdapter`

**Key patterns**:
- `config` field in `tbl_integration_connectors` is AES-256-GCM encrypted using `WEBHOOK_ENCRYPTION_KEY` from `.env`
- Adapter `testConnection()` called during `connect()` — if fails → return 422, do not save
- Marketplace integrations also use the delivery queue for their outbound pushes (same `webhook.deliver` job, different handler path)

### Phase D — Seeder + Event Catalog

**Files to create/modify**:
1. `prisma/seeds/10_webhook.ts` — permissions (12) + event catalog (6 entries) + demo webhook endpoint + demo inbound channel
2. `prisma/seed.ts` — import and call `seedWebhook()`

### Phase E — Frontend

**Files to create/modify**:
1. Entity slices: `entities/webhook/`, `entities/integration/` — types + typed Axios calls
2. Feature slices: `webhook-management/`, `inbound-channels/`, `integration-marketplace/`
3. Pages: 4 new pages with `BreadcrumbNav` + permission guards (`Can` component)
4. `app/router.tsx` — 4 new routes
5. `widgets/AppShell/AdminSidebar.tsx` — "Webhooks" section with sub-items
6. `locales/{en,vi,fr}.json` — add `ui.webhook.*` and `ui.integration.*` keys

**UX decisions**:
- Signing secret displayed in a masked input (click to reveal) after creation — shown once with copy button
- Delivery log: status badge (color-coded), attempt count, expandable row for response body
- Marketplace: card grid with connector logo, description, status badge, connect/disconnect button
- ConnectWizard: multi-step form; Step 1 = connector-specific config; Step 2 = event subscriptions; Step 3 = test connection
- WebhookDetailPage: polling delivery log every 5s when any delivery is in `pending` or `retrying` state

### Phase F — Tests

**Unit tests** (`backend/tests/unit/`):
- `webhook.service.test.ts` — create, update, delete, list, resend logic
- `delivery.service.test.ts` — HMAC signing, field exclusion, payload envelope
- `inbound.service.test.ts` — signature validation, rate limit (mock Redis), duplicate detection
- `integration.service.test.ts` — connect/disconnect, adapter selection

**Integration tests** (`backend/tests/integration/`):
- `webhook.routes.test.ts` — all outbound endpoints with real DB, permission enforcement
- `webhook-channels.routes.test.ts` — all inbound channel endpoints
- `inbound.handler.test.ts` — POST `/api/v1/webhooks/inbound/:slug` — valid signature, invalid signature, rate limit (mock Redis), unknown channel

---

## i18n Keys Required

Add to `backend/src/locales/{en,vi,fr}.json` under the `ui` namespace:

```json
{
  "ui": {
    "webhook": {
      "breadcrumb": {
        "list": "Webhooks",
        "detail": "Webhook Detail",
        "channels": "Inbound Channels",
        "integrations": "Integrations"
      },
      "page": {
        "title": "Outbound Webhooks",
        "channelsTitle": "Inbound Channels"
      },
      "form": {
        "name": "Name",
        "targetUrl": "Target URL",
        "eventTypes": "Event Types",
        "fieldExclusions": "Field Exclusions",
        "rateLimit": "Rate Limit (req/min)",
        "slug": "Slug"
      },
      "status": {
        "success": "Delivered",
        "retrying": "Retrying",
        "pending": "Pending",
        "permanentlyFailed": "Failed",
        "active": "Active",
        "inactive": "Inactive"
      },
      "action": {
        "create": "New Webhook",
        "resend": "Resend",
        "rotateSecret": "Rotate Secret",
        "copySecret": "Copy Secret",
        "enable": "Enable",
        "disable": "Disable"
      },
      "secret": {
        "displayNote": "This is the only time this secret will be shown. Copy it now.",
        "rotated": "Secret rotated. Previous requests using the old secret are now rejected."
      }
    },
    "integration": {
      "breadcrumb": {
        "marketplace": "Integration Marketplace"
      },
      "page": {
        "title": "Integration Marketplace"
      },
      "status": {
        "connected": "Connected",
        "disconnected": "Not Connected",
        "error": "Connection Error"
      },
      "action": {
        "connect": "Connect",
        "disconnect": "Disconnect",
        "testConnection": "Test Connection",
        "reconnect": "Reconnect"
      },
      "wizard": {
        "stepConfig": "Configuration",
        "stepEvents": "Select Events",
        "stepTest": "Test Connection"
      }
    }
  }
}
```

---

## Error Codes to Add

In `backend/src/common/constants/error-code.constant.ts`:

```ts
// Webhooks
WEBHOOK_NOT_FOUND: 'WEBHOOK_NOT_FOUND',
WEBHOOK_DELIVERY_NOT_FOUND: 'WEBHOOK_DELIVERY_NOT_FOUND',
WEBHOOK_CHANNEL_NOT_FOUND: 'WEBHOOK_CHANNEL_NOT_FOUND',
WEBHOOK_CHANNEL_SLUG_TAKEN: 'WEBHOOK_CHANNEL_SLUG_TAKEN',
WEBHOOK_SIGNATURE_INVALID: 'WEBHOOK_SIGNATURE_INVALID',
WEBHOOK_PAYLOAD_TOO_LARGE: 'WEBHOOK_PAYLOAD_TOO_LARGE',
WEBHOOK_RATE_LIMIT_EXCEEDED: 'WEBHOOK_RATE_LIMIT_EXCEEDED',
WEBHOOK_IP_BLOCKED: 'WEBHOOK_IP_BLOCKED',
WEBHOOK_DELIVERY_NOT_RESENDABLE: 'WEBHOOK_DELIVERY_NOT_RESENDABLE',
// Integrations
INTEGRATION_NOT_FOUND: 'INTEGRATION_NOT_FOUND',
INTEGRATION_CONNECTION_FAILED: 'INTEGRATION_CONNECTION_FAILED',
INTEGRATION_ALREADY_CONNECTED: 'INTEGRATION_ALREADY_CONNECTED',
```

---

## New Environment Variable

Add to `.env.example`:

```env
# Webhook integration config
WEBHOOK_ENCRYPTION_KEY=        # 32-byte hex key for AES-256-GCM encryption of connector credentials
                               # Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Complexity Tracking

No constitution violations. No new complexity justification needed.

---

## Delivery Timeline Estimate

| Phase | Scope | Est. effort |
|-------|-------|-------------|
| A — Backend Outbound | Module scaffold + delivery engine + routes | Medium (core feature) |
| B — Backend Inbound | Channel management + inbound HTTP handler | Medium |
| C — Backend Marketplace | 3 adapters + integration CRUD | Small-Medium |
| D — Seeder + Event Catalog | Idempotent seeders + domain events | Small |
| E — Frontend | 4 pages + 3 feature slices + 2 entity slices + i18n | Medium-Large |
| F — Tests | Unit + integration coverage to 80% | Medium |
