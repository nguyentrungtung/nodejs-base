# Tasks: Webhooks & Integration Platform

**Input**: Design documents from `specs/010-webhooks-integration/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/api-additions.yaml ✅ | quickstart.md ✅

**Organization**: Tasks are grouped by user story to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to user story (US1–US5) from spec.md
- Paths assume web-app layout per plan.md: `backend/` + `frontend/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Scaffold the module, configure environment, add error codes and constants so all subsequent tasks have a clean starting point.

- [ ] T001 Run `./scripts/scaffold/module.sh webhook` in `backend/` to generate module boilerplate (controller, service, repository, routes, schema, types, events, jobs, index)
- [ ] T002 Run `./scripts/scaffold/seeder.sh 10_webhook` in `backend/` to generate `prisma/seeds/10_webhook.ts` stub
- [ ] T003 [P] Add `WEBHOOK_ENCRYPTION_KEY=` to `backend/.env.example` with generation instructions comment
- [ ] T004 [P] Add 12 error codes to `backend/src/common/constants/error-code.constant.ts`: `WEBHOOK_NOT_FOUND`, `WEBHOOK_DELIVERY_NOT_FOUND`, `WEBHOOK_CHANNEL_NOT_FOUND`, `WEBHOOK_CHANNEL_SLUG_TAKEN`, `WEBHOOK_SIGNATURE_INVALID`, `WEBHOOK_PAYLOAD_TOO_LARGE`, `WEBHOOK_RATE_LIMIT_EXCEEDED`, `WEBHOOK_IP_BLOCKED`, `WEBHOOK_DELIVERY_NOT_RESENDABLE`, `INTEGRATION_NOT_FOUND`, `INTEGRATION_CONNECTION_FAILED`, `INTEGRATION_ALREADY_CONNECTED`
- [ ] T005 [P] Add 6 new domain event types to `backend/src/common/events/domain-events.ts`: `OrderConfirmed`, `OrderShipped`, `OrderDelivered`, `OrderCancelled`, `UserCreated`, `PaymentReceived`
- [ ] T006 [P] Create `backend/src/modules/webhook/adapters/` directory; create `integration-adapter.ts` interface with `connect()`, `disconnect()`, `send()`, `testConnection()` methods

**Checkpoint**: Scaffold done — module skeleton + constants + domain events in place.

---

## Phase 2: Foundational (Database + RBAC + Event Catalog)

**Purpose**: Core DB schema and seeder that ALL user stories depend on. No story work until this phase is complete.

**⚠️ CRITICAL**: All user stories block on migration + seeder completion.

- [ ] T007 Add 7 Prisma models to `backend/prisma/schema.prisma`: `WebhookEndpoint`, `WebhookSubscription`, `WebhookDeliveryAttempt`, `WebhookInboundChannel`, `WebhookInboundLog`, `IntegrationConnector`, `WebhookEventCatalog` (exact schema per `data-model.md`)
- [ ] T008 Run `./scripts/scaffold/migration.sh add_webhook_tables` to generate `backend/prisma/migrations/20260702200000_add_webhook_tables/migration.sql`
- [ ] T009 Implement `backend/prisma/seeds/10_webhook.ts`: upsert 12 permissions, 6 event catalog entries, demo webhook endpoint (disabled), demo inbound channel; all idempotent via `upsert`
- [ ] T010 Register `seedWebhook()` call in `backend/prisma/seed.ts` after existing seeders
- [ ] T011 Add webhook types to `backend/src/modules/webhook/webhook.types.ts`: `WebhookEndpointDto`, `DeliveryAttemptDto`, `WebhookStatus`, `DeliveryStatus`, `ConnectorType`, `InboundEventHandler`, `IntegrationAdapterConfig`

**Checkpoint**: `npx prisma migrate dev` passes. `npx prisma db seed` inserts 12 permissions and 6 event catalog entries idempotently.

---

## Phase 3: User Story 1 — Outbound Webhook Delivery Engine (Priority: P1) 🎯 MVP

**Goal**: Administrators can register an outbound webhook endpoint, subscribe it to one or more business events, and the system delivers a signed JSON POST to the target URL within 5 seconds when an event fires. Failed deliveries retry for up to 24 hours.

**Independent Test**: Quickstart Scenario A — create endpoint, trigger event, verify delivery log shows `success`.

### Implementation

- [ ] T012 [US1] Implement `backend/src/modules/webhook/delivery.service.ts`: build JSON envelope `{ event, version, id (nanoid), timestamp, data }`, apply field exclusions (dot-notation strip), compute HMAC-SHA256 signature, call target URL with 5s timeout + circuit breaker (`cockatiel` per `webhookId`); return `{ statusCode, body, latencyMs }`
- [ ] T013 [US1] Implement `backend/src/modules/webhook/webhook.repository.ts`: `findById()`, `findAll()`, `create()`, `update()`, `softDelete()`, `findSubscribersByEventType()`, `createDeliveryAttempt()`, `updateDeliveryAttempt()`, `listDeliveryAttempts()`, `findDeliveryAttemptById()`
- [ ] T014 [US1] Implement `backend/src/modules/webhook/webhook.jobs.ts`: register `webhook.deliver` BullMQ job handler — load endpoint + payload from DB, call `deliveryService.deliver()`, update `tbl_webhook_delivery_attempts` status; if `Date.now() - firstAttemptedAt > 24h` mark `permanently_failed`, skip retry; emit in-app notification on permanent failure
- [ ] T015 [US1] Implement `backend/src/modules/webhook/webhook.events.ts`: subscribe to 6 domain events via `eventBus`; for each event, query `findSubscribersByEventType(eventType)`, enqueue `webhook.deliver` job for each subscriber with `priority: 'high'`; pass only IDs in job payload
- [ ] T016 [US1] Implement `backend/src/modules/webhook/webhook.service.ts`: `createEndpoint()` (generate 32-byte hex secret, store SHA-256 hash, return plaintext once), `updateEndpoint()`, `deleteEndpoint()`, `listEndpoints()`, `getEndpointById()`, `listDeliveries()`, `resendDelivery()` (re-enqueue job, reset status to `pending`)
- [ ] T017 [US1] Implement `backend/src/modules/webhook/webhook.schema.ts`: Zod schemas for `CreateWebhookEndpointSchema` (name, targetUrl HTTPS-only, eventTypes min-1, fieldExclusions), `UpdateWebhookEndpointSchema` (all optional), `ResendDeliverySchema`
- [ ] T018 [US1] Implement `backend/src/modules/webhook/webhook.controller.ts`: `list()`, `create()`, `getById()`, `update()`, `remove()`, `listDeliveries()`, `resendDelivery()`; thin — validate via Zod middleware, call service, format with `responseHelper`
- [ ] T019 [US1] Implement `backend/src/modules/webhook/webhook.routes.ts`: mount all 7 outbound routes under `/api/v1/webhooks` with `requireAuth` + `requirePermission('webhook.view'|'webhook.create'|'webhook.update'|'webhook.delete'|'webhook.resend')`; add GET `/api/v1/webhook-events` guarded by `webhook.view`
- [ ] T020 [US1] Register webhook routes + inbound handler in `backend/src/app.ts` via `safeRegister`; register `webhook.deliver` job handler in `backend/src/common/queue/worker.ts`
- [ ] T021 [US1] Write integration tests in `backend/tests/integration/webhook.routes.test.ts`: CRUD endpoints, permission enforcement (403 on missing permission), resend flow; use Supertest + test DB

**Checkpoint**: `GET /api/v1/webhooks`, `POST /api/v1/webhooks`, delivery log, resend — all work with correct permissions. Quickstart Scenario A passes.

---

## Phase 4: User Story 2 — Inbound Webhook Reception (Priority: P2)

**Goal**: External partners can POST signed events to a unique per-channel URL. The system validates the signature, enforces rate limits, routes to a handler, logs the event, and responds within 3 seconds.

**Independent Test**: Quickstart Scenario B — create channel, send signed event, verify log shows `success`.

### Implementation

- [ ] T022 [US2] Implement `backend/src/modules/webhook/channel.repository.ts`: `findBySlug()`, `findById()`, `findAll()`, `create()`, `update()`, `softDelete()`, `rotateSecret()` (generate new secret, hash it, invalidate old); `createInboundLog()`, `listInboundLogs()`
- [ ] T023 [US2] Implement `backend/src/modules/webhook/channel.service.ts`: `createChannel()` (generate slug-safe secret, store hash, return plaintext once), `updateChannel()`, `deleteChannel()`, `rotateSecret()`, `listChannels()`, `getChannelById()`, `listLogs()`
- [ ] T024 [US2] Implement `backend/src/modules/webhook/inbound.service.ts`: `validateRequest(slug, headers, rawBody, sourceIp)` — lookup channel by slug, validate HMAC-SHA256 signature against stored hash, check rate limit (Redis `INCR webhook:ratelimit:{channelId}:{minuteEpoch}` + `EXPIRE 60`), check IP allowlist, check payload size ≤ 1 MB, detect duplicate via SHA-256 hash of `(channelId + rawBody)` checked in last 5 min; `processEvent(channel, eventType, payload)` — lookup handler from registry, execute async, log result
- [ ] T025 [US2] Implement inbound handler registry in `inbound.service.ts`: `Map<string, InboundEventHandler>` with handlers for `payment.completed` → mark order paid, `inventory.updated` → stub; fallback: log as `unhandled` + return `{ received: true }`
- [ ] T026 [US2] Implement `backend/src/modules/webhook/inbound.handler.ts`: public Express handler for `POST /api/v1/webhooks/inbound/:slug` — call `inboundService.validateRequest()`, send `{ received: true }` immediately (within 3s), then call `inboundService.processEvent()` via `setImmediate`; return 401/403/413/429 on validation failures
- [ ] T027 [US2] Implement `backend/src/modules/webhook/channel.schema.ts` + `channel.controller.ts` + `channel.routes.ts`: CRUD for `/api/v1/webhook-channels` + `POST /api/v1/webhook-channels/:id/rotate-secret` + `GET /api/v1/webhook-channels/:id/logs`; permission guards per `webhook.channel.*`
- [ ] T028 [US2] Register inbound public route BEFORE `requireAuth` middleware in `backend/src/app.ts`; register channel routes after `requireAuth`
- [ ] T029 [US2] Write integration tests in `backend/tests/integration/webhook-channels.routes.test.ts` and `backend/tests/integration/inbound.handler.test.ts`: valid signature → 200, invalid signature → 401, rate limit → 429, IP blocked → 403, payload too large → 413, duplicate → 200 (log as duplicate), unknown channel → 404

**Checkpoint**: Quickstart Scenarios B and D pass. Rate limiting verified via Scenario E.

---

## Phase 5: User Story 3 — Admin Management Dashboard (Priority: P3)

**Goal**: Admin can view, create, edit, disable outbound webhooks, inspect the last 50 delivery attempts with status badges, and resend any failed delivery in 2 clicks.

**Independent Test**: Open browser → `/webhooks` → create webhook → trigger event → view delivery log → click Resend on a failed entry. All UI interactions work without backend errors.

### Implementation

- [ ] T030 [P] [US3] Create `frontend/src/entities/webhook/model/webhook.types.ts`: TypeScript types `WebhookEndpoint`, `DeliveryAttempt`, `WebhookSubscription`, `CreateWebhookEndpointDto`, `UpdateWebhookEndpointDto` (matching OpenAPI schemas)
- [ ] T031 [P] [US3] Create `frontend/src/entities/webhook/api/webhook.api.ts`: typed Axios calls for all 7 outbound endpoints + delivery resend (use shared Axios singleton from `shared/api/`)
- [ ] T032 [US3] Create `frontend/src/features/webhook-management/model/useWebhooks.ts`: TanStack Query hooks — `useWebhookList()`, `useWebhookDetail(id)`, `useDeliveryLog(webhookId, filters)` (poll every 5s when any delivery is `pending`|`retrying`), `useCreateWebhook()`, `useUpdateWebhook()`, `useDeleteWebhook()`, `useResendDelivery()`
- [ ] T033 [US3] Create `frontend/src/features/webhook-management/ui/WebhookForm.tsx`: React Hook Form + Zod — fields: name, targetUrl (HTTPS validation), eventTypes (multi-select from event catalog), fieldExclusions (tag input); on create, show secret in masked reveal input with copy button and display note: `t('ui.webhook.secret.displayNote')`
- [ ] T034 [US3] Create `frontend/src/features/webhook-management/ui/WebhookList.tsx`: table of endpoints with name, URL (truncated), subscribed events (badges), active toggle, status of last delivery, Edit + Delete actions; `Can` permission guard on create/edit/delete buttons
- [ ] T035 [US3] Create `frontend/src/features/webhook-management/ui/DeliveryLogTable.tsx`: table of delivery attempts with color-coded status badge (`success`=green, `retrying`=yellow, `permanently_failed`=red), attempt count, HTTP status code, timestamp; expandable row shows response body preview; Resend button on failed rows (guarded by `webhook.resend` permission)
- [ ] T036 [US3] Create `frontend/src/pages/WebhookDashboardPage.tsx`: route `/webhooks` — BreadcrumbNav (`Home > Webhooks`), page title `t('ui.webhook.page.title')`, `WebhookList`, "New Webhook" button guarded by `webhook.create`
- [ ] T037 [US3] Create `frontend/src/pages/WebhookDetailPage.tsx`: route `/webhooks/:id` — BreadcrumbNav (`Home > Webhooks > <name>`), endpoint detail card (URL, subscriptions, field exclusions, active toggle), `DeliveryLogTable` with status filter tabs (All / Success / Retrying / Failed)
- [ ] T038 [US3] Add `ui.webhook.*` i18n keys to `backend/src/locales/en.json`, `vi.json`, `fr.json` per plan.md i18n keys section; all breadcrumb, page title, form label, status, action, and secret keys
- [ ] T039 [US3] Add routes `/webhooks` and `/webhooks/:id` to `frontend/src/app/router.tsx` with lazy imports; add "Webhooks" section to `frontend/src/widgets/AppShell/AdminSidebar.tsx` with `webhook.view` permission guard

**Checkpoint**: Navigate to `/webhooks` in browser — list loads, create webhook form opens, delivery log displays with correct status badges, Resend works.

---

## Phase 6: User Story 4 — Integration Marketplace (Priority: P4)

**Goal**: Non-technical admin can browse Slack, Zapier, and WooCommerce connectors, connect one with a ≤5-field wizard, and receive a Slack message when `order.shipped` fires.

**Independent Test**: Quickstart Scenario C — connect Slack, trigger order.shipped event, verify Slack message appears within 30 seconds.

### Implementation

- [ ] T040 [P] [US4] Create `backend/src/modules/webhook/adapters/slack.adapter.ts`: implements `IntegrationAdapter`; `send()` POSTs formatted Slack message block to `config.webhookUrl`; `testConnection()` sends test message; 5s timeout + P28 resilience; `connect()` validates `webhookUrl` and `channel` presence
- [ ] T041 [P] [US4] Create `backend/src/modules/webhook/adapters/zapier.adapter.ts`: implements `IntegrationAdapter`; `send()` POSTs full event envelope to `config.hookUrl`; `testConnection()` sends test POST; 5s timeout
- [ ] T042 [P] [US4] Create `backend/src/modules/webhook/adapters/woocommerce.adapter.ts`: implements `IntegrationAdapter`; `send()` signs and POSTs to WooCommerce REST endpoint; `testConnection()` calls `GET /wp-json/wc/v3/` with Basic Auth; 10s timeout (WC can be slow)
- [ ] T043 [US4] Create `backend/src/modules/webhook/integration.repository.ts`: `findByType()`, `findById()`, `findAll()`, `create()`, `update()`, `softDelete()`; encrypt `config` field with AES-256-GCM using `WEBHOOK_ENCRYPTION_KEY` on write, decrypt on read
- [ ] T044 [US4] Create `backend/src/modules/webhook/integration.service.ts`: `getAdapterForType(connectorType)` factory (selects Slack/Zapier/WooCommerce adapter); `connect()` — decrypt config, call `adapter.testConnection()`, if fails throw 422; save connector with `status: 'connected'`; `disconnect()` — set `status: 'disconnected'`; `testConnection()` — call adapter live; integration connectors also use `webhook.deliver` job for their event fan-out
- [ ] T045 [US4] Create `backend/src/modules/webhook/integration.schema.ts` + `integration.controller.ts` + `integration.routes.ts`: 5 marketplace endpoints per API contract; mount under `/api/v1/integrations`; guard with `integration.view|connect|disconnect`
- [ ] T046 [US4] Extend `webhook.events.ts`: on domain event, also fan-out to active integration connectors subscribed to that event type; enqueue `webhook.deliver` jobs for each active connector
- [ ] T047 [P] [US4] Create `frontend/src/entities/integration/model/integration.types.ts` + `frontend/src/entities/integration/api/integration.api.ts`: types and Axios calls for 5 integration endpoints
- [ ] T048 [US4] Create `frontend/src/features/integration-marketplace/model/useIntegrations.ts`: TanStack Query hooks — `useIntegrationList()`, `useIntegrationDetail(type)`, `useConnectIntegration()`, `useDisconnectIntegration()`, `useTestConnection()`
- [ ] T049 [US4] Create `frontend/src/features/integration-marketplace/ui/ConnectorCard.tsx`: card with connector logo, display name, description, status badge (Connected/Disconnected/Error), Connect/Disconnect/Reconnect button; guarded by `integration.connect|disconnect`
- [ ] T050 [US4] Create `frontend/src/features/integration-marketplace/ui/ConnectWizard.tsx`: 3-step modal — Step 1: connector-specific config fields (Slack: webhookUrl + channel; Zapier: hookUrl; WooCommerce: siteUrl + consumerKey + consumerSecret); Step 2: event subscription multi-select from catalog; Step 3: test connection result with latency; submit on success
- [ ] T051 [US4] Create `frontend/src/pages/IntegrationMarketplacePage.tsx`: route `/integrations` — BreadcrumbNav (`Home > Integration Marketplace`), `ConnectorCard` grid (3 connectors), "Reconnect" alert banner when any integration has `status: 'error'`
- [ ] T052 [US4] Add `ui.integration.*` i18n keys to all 3 locale files per plan.md; add `/integrations` route to `frontend/src/app/router.tsx`; add "Integrations" sub-item to AdminSidebar under Webhooks section
- [ ] T053 [US4] Write integration tests in `backend/tests/integration/integration.routes.test.ts`: connect Slack (mock adapter), disconnect, test connection (success + 422 on failure); permission enforcement

**Checkpoint**: Quickstart Scenario C passes. Integration marketplace page shows 3 connector cards with correct status badges.

---

## Phase 7: User Story 5 — Inbound Channel Isolation (Priority: P5)

**Goal**: Each partner gets a unique inbound URL. Revoking/rotating one channel's secret immediately invalidates it without affecting other channels. IP allowlisting filters unauthorized sources.

**Independent Test**: Quickstart Scenario D — rotate secret, verify old secret → 401, new secret → 200.

### Implementation

- [ ] T054 [US5] Implement `POST /api/v1/webhook-channels/:id/rotate-secret` in `channel.controller.ts` + `channel.routes.ts` (already scaffolded in T027 — verify rotate-secret endpoint is wired and returns new plaintext secret + endpoint URL only)
- [ ] T055 [US5] Implement IP allowlist enforcement in `inbound.service.ts` `validateRequest()`: parse `request.ip`, compare against channel `ipAllowlist` CIDR ranges using `ipaddr.js`; if `ipAllowlist` is null → allow all; if non-empty array → reject non-matching IPs with 403 + log as `rejected`
- [ ] T056 [US5] Create `frontend/src/features/inbound-channels/model/useChannels.ts`: TanStack Query hooks — `useChannelList()`, `useChannelDetail(id)`, `useCreateChannel()`, `useUpdateChannel()`, `useDeleteChannel()`, `useRotateSecret()`, `useInboundLogs(channelId, filters)`
- [ ] T057 [US5] Create `frontend/src/features/inbound-channels/ui/ChannelForm.tsx`: React Hook Form + Zod — fields: name, slug (pattern `^[a-z0-9-]+$`), rateLimit (number input), ipAllowlist (tag input for CIDR ranges, optional); display generated `endpointUrl` after creation
- [ ] T058 [US5] Create `frontend/src/features/inbound-channels/ui/ChannelList.tsx`: table with name, slug, endpoint URL (copy button), rate limit, active status, last event timestamp, Edit + Delete + Rotate Secret actions; `Can` permission guard
- [ ] T059 [US5] Create `frontend/src/features/inbound-channels/ui/InboundLogTable.tsx`: table of inbound events with source IP, event type, signature valid badge, processing status badge, payload size, received timestamp; filter by status
- [ ] T060 [US5] Create `frontend/src/pages/InboundChannelsPage.tsx`: route `/webhook-channels` — BreadcrumbNav (`Home > Inbound Channels`), `ChannelList`, `ChannelForm` in a slide-over panel; "Rotate Secret" shows new secret once in a modal with copy button + warning that old secret is now invalid
- [ ] T061 [US5] Add `/webhook-channels` route to `frontend/src/app/router.tsx`; add "Inbound Channels" sub-item to AdminSidebar Webhooks section with `webhook.channel.view` permission guard

**Checkpoint**: Quickstart Scenario D passes (rotate + old secret rejected). Quickstart Scenario E (rate limiting) passes.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Delivery cleanup job, error hardening, logging, CHANGELOG, final integration test run.

- [ ] T062 [P] Add `webhook.cleanup-deliveries` scheduled cron job to `backend/src/jobs/scheduler.ts`: soft-delete `tbl_webhook_delivery_attempts` where `created_at < NOW() - INTERVAL '30 days'`; runs nightly at 02:00; idempotent
- [ ] T063 [P] Add webhook module barrel export to `backend/src/modules/webhook/index.ts`: only expose what other modules might need (none in v1, so export empty or type-only); register `webhook.events.ts` listener boot via side-effect import in module init
- [ ] T064 [P] Add structured logging in `delivery.service.ts`: log every delivery attempt with `{ webhookId, eventId, eventType, targetUrl, statusCode, latencyMs, attemptCount }` using the pino logger singleton
- [ ] T065 [P] Write unit tests in `backend/tests/unit/webhook.service.test.ts`: mock repository, test create (secret hashing), resend (state validation), listDeliveries (pagination)
- [ ] T066 [P] Write unit tests in `backend/tests/unit/delivery.service.test.ts`: field exclusion (dot notation), HMAC signing, payload envelope structure, 24h expiry check
- [ ] T067 [P] Write unit tests in `backend/tests/unit/inbound.service.test.ts`: signature validation (valid/invalid), rate limit logic (mock Redis), duplicate detection, IP allowlist check
- [ ] T068 Run quickstart.md all 6 scenarios manually and confirm each expected response matches
- [ ] T069 Add `docs/CHANGELOG.md` entry under Unreleased: `- [feat] (webhook) Outbound webhook engine with at-least-once delivery, 24h retry, HMAC signing, circuit breaker (#010)`; `- [feat] (webhook) Inbound channel management with per-channel rate limiting, signature validation, IP allowlisting (#010)`; `- [feat] (integration) Marketplace integrations: Slack, Zapier, WooCommerce (#010)`

**Checkpoint**: All unit tests pass. All integration tests pass. Coverage ≥ 80% on `modules/webhook/`. All 6 quickstart scenarios verified.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundation)**: Requires Phase 1 scaffold completion — BLOCKS Phases 3–7
- **Phase 3 (US1 — Outbound Engine)**: Requires Phase 2; blocks Phase 5 (dashboard needs delivery data)
- **Phase 4 (US2 — Inbound)**: Requires Phase 2; independent of Phase 3
- **Phase 5 (US3 — Dashboard)**: Requires Phase 3 (delivery log exists); frontend only
- **Phase 6 (US4 — Marketplace)**: Requires Phase 2; extends Phase 3 (reuses delivery job)
- **Phase 7 (US5 — Channel Isolation)**: Requires Phase 4 (extends inbound channels)
- **Phase 8 (Polish)**: Requires Phases 3–7 complete

### User Story Dependencies

| User Story | Priority | Depends On | Can Start After |
|------------|----------|------------|-----------------|
| US1 — Outbound Engine | P1 | Phase 2 | Foundation done |
| US2 — Inbound Reception | P2 | Phase 2 | Foundation done |
| US3 — Admin Dashboard | P3 | US1 backend | T021 complete |
| US4 — Marketplace | P4 | Phase 2 | Foundation done |
| US5 — Channel Isolation | P5 | US2 | T029 complete |

### Parallel Opportunities

Within Phase 3: T012, T013 can run in parallel (different files).
Within Phase 5: T030, T031, T038 can run in parallel.
Within Phase 6: T040, T041, T042, T047 can run in parallel.
Within Phase 8: T062–T067 can all run in parallel.

---

## Parallel Example: Phase 6 (Marketplace Integrations)

```
# All 3 adapter files can be written simultaneously:
T040 — slack.adapter.ts        (Slack HTTP integration)
T041 — zapier.adapter.ts       (Zapier HTTP integration)
T042 — woocommerce.adapter.ts  (WooCommerce REST integration)

# Then, sequentially:
T043 → T044 → T045 → T046 (repository → service → routes → event fan-out)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only — Outbound Delivery)

1. Complete Phase 1: Setup (T001–T006)
2. Complete Phase 2: Foundation (T007–T011) — migrate + seed
3. Complete Phase 3: US1 Outbound Engine (T012–T021)
4. **STOP and VALIDATE**: Run Quickstart Scenario A — webhook delivers signed JSON to target URL
5. Demo: Outbound webhook creation → event trigger → delivery log

### Incremental Delivery

1. Phase 1 + 2 → Foundation ready for all stories
2. Phase 3 (US1) → Outbound delivery works → **MVP deliverable**
3. Phase 4 (US2) → Inbound channels work → Two-way integration
4. Phase 5 (US3) → Admin dashboard → Self-service management
5. Phase 6 (US4) → Marketplace → One-click Slack/Zapier
6. Phase 7 (US5) → Channel isolation → Production-grade security
7. Phase 8 → Polish + tests → Ship-ready

### Parallel Team Strategy

With 2+ developers after Foundation:
- Dev A: Phase 3 (US1 Backend) → Phase 5 (Frontend Dashboard)
- Dev B: Phase 4 (US2 Inbound) → Phase 7 (US5 Isolation)
- Dev C (if available): Phase 6 (US4 Marketplace)

---

## Notes

- `[P]` tasks work on different files — safe to run simultaneously
- Each phase ends with a **Checkpoint** — stop to validate before proceeding
- Signing secrets: never log plaintext secret; only return on creation; store SHA-256 hash in DB
- Inbound endpoint (`/api/v1/webhooks/inbound/:slug`) MUST be registered BEFORE the global `requireAuth` middleware in `app.ts`
- Circuit breaker state is in-memory per process — resets on restart; acceptable for v1
- `nanoid()` used for event ID: `import { nanoid } from 'nanoid'` — small, URL-safe, collision-resistant
- All `config` JSONB in `tbl_integration_connectors` must be encrypted/decrypted via `integration.repository.ts` — never expose in API response
