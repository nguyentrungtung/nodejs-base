# Data Model: Webhooks & Integration Platform

**Feature**: `010-webhooks-integration` | **Date**: 2026-07-02

---

## Entity Relationship Overview

```
tbl_webhook_endpoints ──< tbl_webhook_subscriptions (event types)
tbl_webhook_endpoints ──< tbl_webhook_delivery_attempts

tbl_webhook_inbound_channels ──< tbl_webhook_inbound_logs

tbl_integration_connectors (marketplace, standalone)

tbl_webhook_event_catalog (reference data — available event types)
```

---

## Prisma Schema Additions

```prisma
// ─────────────────────────────────────────────
// OUTBOUND WEBHOOKS
// ─────────────────────────────────────────────

model WebhookEndpoint {
  id              String    @id @default(uuid()) @db.Uuid
  name            String    @db.VarChar(100)
  targetUrl       String    @map("target_url") @db.VarChar(2048)
  signingSecret   String    @map("signing_secret") @db.VarChar(255)   // SHA-256 hash of actual secret
  isActive        Boolean   @default(true) @map("is_active")
  fieldExclusions Json      @default("[]") @map("field_exclusions") @db.JsonB   // string[]
  createdBy       String    @map("created_by") @db.Uuid
  updatedBy       String    @map("updated_by") @db.Uuid
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")
  deletedAt       DateTime? @map("deleted_at")

  subscriptions     WebhookSubscription[]
  deliveryAttempts  WebhookDeliveryAttempt[]
  creator           User   @relation("WebhookEndpointCreator", fields: [createdBy], references: [id])
  updater           User   @relation("WebhookEndpointUpdater", fields: [updatedBy], references: [id])

  @@index([isActive, deletedAt])
  @@index([createdBy])
  @@map("tbl_webhook_endpoints")
}

model WebhookSubscription {
  id          String   @id @default(uuid()) @db.Uuid
  webhookId   String   @map("webhook_id") @db.Uuid
  eventType   String   @map("event_type") @db.VarChar(100)  // e.g., "order.confirmed"
  eventVersion Int     @default(1) @map("event_version")
  createdAt   DateTime @default(now()) @map("created_at")

  webhook     WebhookEndpoint @relation(fields: [webhookId], references: [id], onDelete: Cascade)

  @@unique([webhookId, eventType])
  @@index([eventType])
  @@map("tbl_webhook_subscriptions")
}

// Delivery status values: pending | retrying | success | permanently_failed
model WebhookDeliveryAttempt {
  id                   String    @id @default(uuid()) @db.Uuid
  webhookId            String    @map("webhook_id") @db.Uuid
  eventId              String    @map("event_id") @db.VarChar(50)    // nanoid from payload
  eventType            String    @map("event_type") @db.VarChar(100)
  payloadSnapshot      Json      @map("payload_snapshot") @db.JsonB   // payload as sent (after field exclusion)
  status               String    @default("pending") @db.VarChar(30)
  httpStatusCode       Int?      @map("http_status_code")
  responseBody         String?   @map("response_body") @db.Text       // first 1KB of response
  attemptCount         Int       @default(0) @map("attempt_count")
  nextRetryAt          DateTime? @map("next_retry_at")
  firstAttemptedAt     DateTime? @map("first_attempted_at")
  lastAttemptedAt      DateTime? @map("last_attempted_at")
  permanentlyFailedAt  DateTime? @map("permanently_failed_at")
  createdAt            DateTime  @default(now()) @map("created_at")
  updatedAt            DateTime  @updatedAt @map("updated_at")

  webhook  WebhookEndpoint @relation(fields: [webhookId], references: [id], onDelete: Cascade)

  @@index([webhookId, status])
  @@index([webhookId, createdAt(sort: Desc)])
  @@index([eventId])
  @@index([status, nextRetryAt])   // for retry scheduler
  @@map("tbl_webhook_delivery_attempts")
}

// ─────────────────────────────────────────────
// INBOUND CHANNELS
// ─────────────────────────────────────────────

// Processing status values: success | failed | rejected | unhandled | duplicate
model WebhookInboundChannel {
  id                  String    @id @default(uuid()) @db.Uuid
  name                String    @db.VarChar(100)
  slug                String    @unique @db.VarChar(100)   // used in /api/v1/webhooks/inbound/{slug}
  signingSecret       String    @map("signing_secret") @db.VarChar(255)  // hashed
  rateLimit           Int       @default(100) @map("rate_limit_per_minute")
  ipAllowlist         Json?     @map("ip_allowlist") @db.JsonB            // string[] of CIDR ranges, null = allow all
  isActive            Boolean   @default(true) @map("is_active")
  createdBy           String    @map("created_by") @db.Uuid
  updatedBy           String    @map("updated_by") @db.Uuid
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  deletedAt           DateTime? @map("deleted_at")

  inboundLogs  WebhookInboundLog[]
  creator      User @relation("InboundChannelCreator", fields: [createdBy], references: [id])
  updater      User @relation("InboundChannelUpdater", fields: [updatedBy], references: [id])

  @@index([slug, deletedAt])
  @@map("tbl_webhook_inbound_channels")
}

model WebhookInboundLog {
  id                String   @id @default(uuid()) @db.Uuid
  channelId         String   @map("channel_id") @db.Uuid
  sourceIp          String   @map("source_ip") @db.VarChar(45)
  eventType         String   @map("event_type") @db.VarChar(100)
  signatureValid    Boolean  @map("signature_valid")
  processingStatus  String   @map("processing_status") @db.VarChar(20)
  processingError   String?  @map("processing_error") @db.Text
  payloadSize       Int      @map("payload_size")          // bytes
  payloadHash       String   @map("payload_hash") @db.VarChar(64)  // SHA-256 for duplicate detection
  receivedAt        DateTime @default(now()) @map("received_at")

  channel  WebhookInboundChannel @relation(fields: [channelId], references: [id], onDelete: Cascade)

  @@index([channelId, receivedAt(sort: Desc)])
  @@index([channelId, payloadHash, receivedAt])  // duplicate detection
  @@map("tbl_webhook_inbound_logs")
}

// ─────────────────────────────────────────────
// INTEGRATION MARKETPLACE
// ─────────────────────────────────────────────

// connector_type values: slack | zapier | woocommerce
// status values: connected | disconnected | error
model IntegrationConnector {
  id                String    @id @default(uuid()) @db.Uuid
  connectorType     String    @map("connector_type") @db.VarChar(50)
  name              String    @db.VarChar(100)                  // user-given name
  config            Json      @db.JsonB                          // encrypted connector-specific config
  status            String    @default("disconnected") @db.VarChar(20)
  lastError         String?   @map("last_error") @db.Text
  lastConnectedAt   DateTime? @map("last_connected_at")
  subscribedEvents  Json      @default("[]") @map("subscribed_events") @db.JsonB  // string[]
  isActive          Boolean   @default(true) @map("is_active")
  createdBy         String    @map("created_by") @db.Uuid
  updatedBy         String    @map("updated_by") @db.Uuid
  createdAt         DateTime  @default(now()) @map("created_at")
  updatedAt         DateTime  @updatedAt @map("updated_at")
  deletedAt         DateTime? @map("deleted_at")

  creator  User @relation("IntegrationConnectorCreator", fields: [createdBy], references: [id])
  updater  User @relation("IntegrationConnectorUpdater", fields: [updatedBy], references: [id])

  @@index([connectorType, deletedAt])
  @@index([status])
  @@map("tbl_integration_connectors")
}

// ─────────────────────────────────────────────
// EVENT CATALOG (reference data)
// ─────────────────────────────────────────────

model WebhookEventCatalog {
  id          String   @id @default(uuid()) @db.Uuid
  eventType   String   @unique @map("event_type") @db.VarChar(100)
  version     Int      @default(1)
  module      String   @db.VarChar(50)             // e.g., "order", "user"
  description String   @db.Text
  schemaJson  Json     @map("schema_json") @db.JsonB  // JSON Schema for the data field
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  @@map("tbl_webhook_event_catalog")
}
```

---

## Migration Script Name

```
20260702200000_add_webhook_tables
```

Migration file: `backend/prisma/migrations/20260702200000_add_webhook_tables/migration.sql`

---

## State Transitions

### OutboundDelivery status

```
                ┌─────────┐
     event ──▶ │ pending │
                └────┬────┘
                     │ job picked up
                     ▼
             ┌──────────────┐
             │   retrying   │ ◀─── HTTP failure + within 24h
             └──────┬───────┘
                    │
          ┌─────────┴──────────┐
          │                    │
          ▼ HTTP 2xx            ▼ 24h elapsed OR max attempts
     ┌─────────┐     ┌───────────────────┐
     │ success │     │ permanently_failed │
     └─────────┘     └───────────────────┘
```

### InboundProcessing status

```
request received
       │
       ├── signature invalid ──▶ rejected (log + 401)
       ├── rate limit hit    ──▶ rejected (log + 429)
       ├── IP not in allowlist ▶ rejected (log + 403)
       │
       ├── handler registered, success ──▶ success
       ├── handler registered, error   ──▶ failed (log error)
       ├── no handler                  ──▶ unhandled (log + 200)
       └── duplicate (hash match < 5m) ──▶ duplicate (log + 200)
```

### IntegrationConnector status

```
disconnected ──▶ connected (on successful connect + test)
connected ──▶ error (on delivery failure / token expiry)
error ──▶ connected (on successful reconnect)
connected ──▶ disconnected (on admin disconnect action)
```

---

## Indexes Summary

Critical indexes for the hot paths:

| Table | Index | Purpose |
|-------|-------|---------|
| `tbl_webhook_subscriptions` | `event_type` | Fan-out: find all webhooks subscribed to an event |
| `tbl_webhook_delivery_attempts` | `(status, next_retry_at)` | Retry scheduler query |
| `tbl_webhook_delivery_attempts` | `(webhook_id, created_at DESC)` | Delivery log pagination |
| `tbl_webhook_inbound_channels` | `(slug, deleted_at)` | Inbound URL routing |
| `tbl_webhook_inbound_logs` | `(channel_id, payload_hash, received_at)` | Duplicate detection |

---

## Seed Data (in `prisma/seeds/10_webhook.ts`)

### Permissions

```ts
[
  { code: 'webhook.view',            module: 'webhook',     description: 'View outbound webhooks and delivery logs' },
  { code: 'webhook.create',          module: 'webhook',     description: 'Create outbound webhook endpoints' },
  { code: 'webhook.update',          module: 'webhook',     description: 'Edit or toggle outbound webhook endpoints' },
  { code: 'webhook.delete',          module: 'webhook',     description: 'Delete outbound webhook endpoints' },
  { code: 'webhook.resend',          module: 'webhook',     description: 'Manually resend a failed webhook delivery' },
  { code: 'webhook.channel.view',    module: 'webhook',     description: 'View inbound channels and event logs' },
  { code: 'webhook.channel.create',  module: 'webhook',     description: 'Create inbound webhook channels' },
  { code: 'webhook.channel.update',  module: 'webhook',     description: 'Edit inbound channels / rotate secrets' },
  { code: 'webhook.channel.delete',  module: 'webhook',     description: 'Delete inbound webhook channels' },
  { code: 'integration.view',        module: 'integration', description: 'View marketplace integrations' },
  { code: 'integration.connect',     module: 'integration', description: 'Connect marketplace integrations' },
  { code: 'integration.disconnect',  module: 'integration', description: 'Disconnect marketplace integrations' },
]
```

### Event Catalog

```ts
[
  { eventType: 'order.confirmed',  version: 1, module: 'order',   description: 'An order was confirmed by the system' },
  { eventType: 'order.shipped',    version: 1, module: 'order',   description: 'An order was marked as shipped' },
  { eventType: 'order.delivered',  version: 1, module: 'order',   description: 'An order was marked as delivered' },
  { eventType: 'order.cancelled',  version: 1, module: 'order',   description: 'An order was cancelled' },
  { eventType: 'user.created',     version: 1, module: 'user',    description: 'A new user account was created' },
  { eventType: 'payment.received', version: 1, module: 'payment', description: 'A payment was successfully received' },
]
```

### Demo webhook endpoint (dev/test only)

```ts
// Dev environment: one demo outbound webhook pointing to a local request-bin
{
  name: 'Demo - Order Events',
  targetUrl: 'https://webhook.site/test-endpoint',
  subscriptions: ['order.confirmed', 'order.shipped'],
  isActive: false,   // disabled by default, admin enables during testing
}

// One demo inbound channel
{
  name: 'Demo - Shopee',
  slug: 'shopee-demo',
  rateLimit: 100,
}
```
