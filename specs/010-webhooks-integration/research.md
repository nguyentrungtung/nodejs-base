# Research: Webhooks & Integration Platform

**Feature**: `010-webhooks-integration` | **Date**: 2026-07-02

---

## Decision 1 — Delivery Engine

**Decision**: Use the existing BullMQ adapter (`common/queue/jobDispatcher`) inherited from feature 009.

**Rationale**: The queue infrastructure is already production-ready with exponential backoff, DLQ, priority levels, and adapter pattern. Webhook delivery fits precisely the P29 "webhook dispatch" use-case. No new queue backend needed.

**Alternatives considered**:
- In-process retry loop (rejected: blocks memory, no persistence across restarts)
- New Redis-based delivery tracker (rejected: duplicates BullMQ functionality)

**Implementation detail**: Delivery job named `webhook.deliver`. Priority `high`. Max attempts 10. BullMQ's exponential backoff (1s initial). Job handler checks elapsed time since `first_attempted_at`; if > 24h, marks permanently failed regardless of remaining attempts.

---

## Decision 2 — At-Least-Once Delivery & Idempotency

**Decision**: At-least-once delivery guaranteed by BullMQ retry. Each outbound payload includes a unique `id` field (nanoid) in the JSON envelope. External consumers use this ID to deduplicate if needed.

**Rationale**: This is the industry standard (Stripe, GitHub, Shopify). Exactly-once is prohibitively expensive at the infrastructure level. The `id` field in the envelope gives consumers a reliable deduplication key.

**Delivery log**: Every delivery attempt is recorded in `tbl_webhook_delivery_attempts` with attempt number, HTTP response, and timestamps. The `event_id` column links all attempts for the same logical event.

---

## Decision 3 — Request Signing (Outbound & Inbound)

**Decision**: HMAC-SHA256, signature in `X-Webhook-Signature: sha256=<hex>` header.

**Rationale**: Industry standard (Stripe, GitHub, Shopify all use this exact header name and format). Verifiable without roundtrip to server. Node.js `crypto.createHmac('sha256', secret)` is built-in.

**Outbound**: Signing secret generated per endpoint (32-byte random hex via `crypto.randomBytes(32).toString('hex')`). Secret shown once on creation; stored hashed (SHA-256 of secret) in DB. Displayed as `wh_sec_****` truncated in UI after creation.

**Inbound**: Each channel has its own signing secret. Inbound HTTP handler validates `X-Webhook-Signature` header before routing. Secret regeneration immediately invalidates old signatures.

**Field exclusion**: Applied to `data` payload BEFORE signing. Stripped fields never appear in signature input or delivery log snapshot.

---

## Decision 4 — Payload Envelope Format

**Decision**: JSON envelope `{ event, version, id, timestamp, data }`.

```json
{
  "event": "order.confirmed",
  "version": 1,
  "id": "wh_evt_01HX3K2M9PQAB",
  "timestamp": "2026-07-02T10:30:00.000Z",
  "data": {
    "orderId": "...",
    "status": "confirmed"
  }
}
```

**Rationale**: Standard envelope pattern (Stripe uses identical structure). `version` allows breaking schema changes without breaking existing consumers — increment version, keep old version available during migration window. `id` enables idempotency. `event` enables client-side routing.

**Breaking change policy**: Increment `version` in `tbl_webhook_event_catalog`. Consumers subscribed to an event type continue receiving whichever version they were configured for (stored in subscription record) until they explicitly upgrade.

---

## Decision 5 — Inbound Rate Limiting

**Decision**: Per-channel Redis counter with 60-second sliding window. Key: `webhook:ratelimit:{channelId}:{minuteEpoch}`. Default limit: 100 req/min. Configurable per channel. Excess → 429 with `Retry-After: 60` header.

**Rationale**: Redis INCR + TTL is O(1) and doesn't add latency to the inbound path. Per-channel isolation means one misbehaving partner cannot affect others. Default 100 req/min is generous for most e-commerce webhooks.

**Alternatives considered**:
- `express-rate-limit` (rejected: uses IP-based limiting by default, not per-channel)
- Database counter (rejected: adds DB roundtrip to the inbound hot path)

---

## Decision 6 — Marketplace Integration Adapters

**Decision**: Strategy pattern per P8. `IntegrationAdapter` interface with `connect(config)`, `disconnect()`, `send(event, payload)`, `testConnection()`. Implementations in `modules/webhook/adapters/`.

| Connector | Type | v1 Scope |
|-----------|------|----------|
| Slack | Outbound push (POST to Slack webhook URL) | Full |
| Zapier | Outbound push (POST to Zapier hook URL) | Full |
| WooCommerce | Outbound push (POST to WC endpoint, receive from WC) | Outbound only |

**Config storage**: `tbl_integration_connectors.config` JSONB column. Connector-specific fields only (e.g., Slack: `{ webhookUrl, channel }`). Sensitive values (tokens, secrets) encrypted at rest using `crypto.createCipheriv(AES-256-GCM)` with `WEBHOOK_ENCRYPTION_KEY` env var.

**Alternatives considered**:
- Storing credentials in Dynamic Settings (rejected: settings are per-system, not per-integration instance)
- Hardcoded adapters as simple functions (rejected: breaks extensibility; can't add connector without modifying core)

---

## Decision 7 — Circuit Breaker for Outbound HTTP

**Decision**: Apply P28 resilience pattern in `WebhookHttpClient` (adapter layer). Each outbound webhook endpoint gets its own circuit breaker instance, keyed by `webhookId`. Uses `cockatiel` (already available in the codebase from previous feature planning).

**Behavior**: 5 consecutive failures → OPEN (fail fast, no HTTP call). After 60s → HALF-OPEN (one test request). Success → CLOSE. This prevents hammering a dead endpoint during the 24h retry window.

**Logging**: Circuit state transitions logged as structured events with `webhookId`, `state`, `timestamp`. Surfaced in delivery log.

---

## Decision 8 — Module Boundary

**Decision**: Single `modules/webhook/` module handles: outbound webhook management, inbound channel management, marketplace integrations. Delivery job handler lives in `webhook.jobs.ts`. Domain event subscriptions in `webhook.events.ts`.

**Rationale**: Outbound, inbound, and marketplace are all "webhook infrastructure" concerns. Splitting them would create cross-module coupling (e.g., inbound handler needs to know about marketplace connector config). Single module is the simpler choice at this scale.

**Cross-module interaction**:
- `webhook.events.ts` subscribes to domain events (EventBus) from `order`, `user`, `payment` modules via their barrels → no direct import into those modules
- Domain events that trigger webhook delivery: `OrderConfirmed`, `OrderShipped`, `OrderDelivered`, `OrderCancelled`, `UserCreated`, `PaymentReceived` (extend `DomainEvents` interface in `common/events/domain-events.ts`)

---

## Decision 9 — RBAC Permissions

**Decision**: 12 permissions under `webhook.*` and `integration.*` namespaces:

| Permission code | Description |
|----------------|-------------|
| `webhook.view` | View outbound webhook endpoints and delivery logs |
| `webhook.create` | Create outbound webhook endpoints |
| `webhook.update` | Edit / enable / disable outbound webhook endpoints |
| `webhook.delete` | Soft-delete outbound webhook endpoints |
| `webhook.resend` | Manually resend a failed delivery |
| `webhook.channel.view` | View inbound channels and event logs |
| `webhook.channel.create` | Create inbound channels |
| `webhook.channel.update` | Edit inbound channels / rotate secrets |
| `webhook.channel.delete` | Soft-delete inbound channels |
| `integration.view` | View marketplace integrations and their status |
| `integration.connect` | Connect / configure marketplace integrations |
| `integration.disconnect` | Disconnect marketplace integrations |

**Role assignment** (seeded in `10_webhook.ts`):
- `SUPER_ADMIN` / `ADMIN` → all 12 permissions
- `USER` → no webhook permissions by default

---

## Decision 10 — Frontend Architecture

**Decision**: Feature-Sliced Design per P4. 4 pages, 3 feature slices, 2 entity slices.

**Pages**: `WebhookDashboardPage`, `WebhookDetailPage`, `InboundChannelsPage`, `IntegrationMarketplacePage`

**Feature slices**: `webhook-management` (outbound CRUD + delivery log), `inbound-channels` (channel CRUD + log), `integration-marketplace` (connector list + connect wizard)

**Entity slices**: `entities/webhook` (Webhook, DeliveryAttempt types + API client), `entities/integration` (Channel, InboundLog, Connector types + API client)

**Real-time delivery log**: TanStack Query polling (5s interval) on the WebhookDetailPage while deliveries are in `retrying` state. No WebSocket needed for v1.

---

## Decision 11 — New Domain Events Required

The following events must be added to `common/events/domain-events.ts` so the webhook module can subscribe to them. These events may already be partially declared; verify and extend:

```ts
export interface DomainEvents {
  // ... existing events ...
  OrderConfirmed:    { orderId: string; userId: string; amount: number };
  OrderShipped:      { orderId: string; trackingNumber?: string };
  OrderDelivered:    { orderId: string };
  OrderCancelled:    { orderId: string; reason?: string };
  UserCreated:       { userId: string; email: string };
  PaymentReceived:   { paymentId: string; orderId: string; amount: number };
}
```

If these events are not yet emitted in the relevant service files, stub listeners will be registered but no deliveries will fire until the source modules emit them.

---

## Decision 12 — Inbound Event Routing

**Decision**: Handler registry pattern. A `Map<string, InboundEventHandler>` in `inbound.service.ts` maps `event_type` strings to handler functions. Registered at module startup.

```ts
type InboundEventHandler = (channelId: string, payload: unknown) => Promise<void>;

const handlers = new Map<string, InboundEventHandler>();
handlers.set('payment.completed', handlePaymentCompleted);
handlers.set('inventory.updated', handleInventoryUpdated);
```

**Unhandled events**: If no handler registered → acknowledge (200) + log as `processing_status: 'unhandled'`. Never 404 — external systems should not get errors for events we choose not to handle.

**Duplicate prevention**: Inbound log stores a content hash of `(channel_id + event_type + payload_hash)`. Duplicates received within 5 minutes → acknowledged + log as `processing_status: 'duplicate'`.
