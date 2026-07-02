# Quickstart & Verification Guide: Webhooks & Integration Platform

**Feature**: `010-webhooks-integration` | **Date**: 2026-07-02

---

## Prerequisites

```bash
# Services required: PostgreSQL, Redis (Docker Compose)
docker compose up -d db redis

# Run migrations
cd backend && npx prisma migrate dev --name add_webhook_tables

# Run seeders (includes permissions + event catalog + demo data)
npx prisma db seed

# Start backend
npm run dev

# Start frontend (separate terminal)
cd ../frontend && npm run dev
```

---

## Scenario A — Create an Outbound Webhook and Receive a Delivery

### Step 1: Login and get a token

```bash
curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}' \
  | jq '.data.accessToken'
```

Set `TOKEN=<value from above>`.

### Step 2: Create a webhook endpoint

```bash
curl -s -X POST http://localhost:3000/api/v1/webhooks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My E-commerce Sync",
    "targetUrl": "https://webhook.site/your-unique-url",
    "eventTypes": ["order.confirmed", "order.shipped"],
    "fieldExclusions": ["data.customer.email"]
  }' | jq .
```

**Expected response (201)**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "My E-commerce Sync",
    "targetUrl": "https://webhook.site/your-unique-url",
    "isActive": true,
    "subscriptions": ["order.confirmed", "order.shipped"],
    "signingSecret": "wh_sec_abc123...",
    "fieldExclusions": ["data.customer.email"],
    "createdAt": "2026-07-02T..."
  }
}
```

> **Save the `signingSecret`** — it is returned only once. Use it to verify signature on the receiving end.

### Step 3: Simulate an event (trigger delivery)

```bash
# POST to test trigger endpoint (dev only)
curl -s -X POST http://localhost:3000/api/v1/webhooks/dev/trigger \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "eventType": "order.confirmed", "data": { "orderId": "ord-123", "status": "confirmed" } }' \
  | jq .
```

### Step 4: Check delivery log

```bash
WEBHOOK_ID="<id from Step 2>"
curl -s "http://localhost:3000/api/v1/webhooks/$WEBHOOK_ID/deliveries" \
  -H "Authorization: Bearer $TOKEN" | jq '.data[0]'
```

**Expected response**:
```json
{
  "id": "uuid",
  "eventType": "order.confirmed",
  "status": "success",
  "httpStatusCode": 200,
  "attemptCount": 1
}
```

---

## Scenario B — Create an Inbound Channel and Send an Event

### Step 1: Create an inbound channel

```bash
curl -s -X POST http://localhost:3000/api/v1/webhook-channels \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Shopee Orders",
    "slug": "shopee-orders",
    "rateLimit": 200
  }' | jq .
```

**Expected response (201)**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Shopee Orders",
    "slug": "shopee-orders",
    "endpointUrl": "http://localhost:3000/api/v1/webhooks/inbound/shopee-orders",
    "rateLimit": 200,
    "secret": "wh_sec_xyz789..."
  }
}
```

### Step 2: Send a signed inbound event

```bash
PAYLOAD='{"event_type":"payment.completed","order_id":"shopee-123","amount":150000}'
SECRET="wh_sec_xyz789..."
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" -hex | awk '{print "sha256="$2}')

curl -s -X POST http://localhost:3000/api/v1/webhooks/inbound/shopee-orders \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: $SIGNATURE" \
  -d "$PAYLOAD" | jq .
```

**Expected response (200)**:
```json
{ "received": true }
```

### Step 3: View inbound log

```bash
CHANNEL_ID="<id from Step 1>"
curl -s "http://localhost:3000/api/v1/webhook-channels/$CHANNEL_ID/logs" \
  -H "Authorization: Bearer $TOKEN" | jq '.data[0]'
```

**Expected**:
```json
{
  "eventType": "payment.completed",
  "signatureValid": true,
  "processingStatus": "success"
}
```

---

## Scenario C — Connect Slack Integration

### Step 1: Get your Slack Incoming Webhook URL

Go to [https://api.slack.com/apps](https://api.slack.com/apps) → create an app → Incoming Webhooks → copy the URL.

### Step 2: Connect the integration

```bash
curl -s -X POST http://localhost:3000/api/v1/integrations/slack/connect \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Order Notifications",
    "subscribedEvents": ["order.confirmed", "order.shipped"],
    "config": {
      "webhookUrl": "https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK",
      "channel": "#orders"
    }
  }' | jq .
```

**Expected response (200)**:
```json
{
  "success": true,
  "data": {
    "connectorType": "slack",
    "status": "connected",
    "lastConnectedAt": "2026-07-02T..."
  }
}
```

### Step 3: Trigger an event and verify Slack message

Trigger an `order.confirmed` event (same as Scenario A Step 3). Verify a message appears in the configured Slack channel within 30 seconds.

---

## Scenario D — Rotate Inbound Channel Secret

```bash
CHANNEL_ID="<id from Scenario B>"
curl -s -X POST http://localhost:3000/api/v1/webhook-channels/$CHANNEL_ID/rotate-secret \
  -H "Authorization: Bearer $TOKEN" | jq .
```

**Expected response (200)**:
```json
{
  "success": true,
  "data": {
    "secret": "wh_sec_newvalue...",
    "endpointUrl": "http://localhost:3000/api/v1/webhooks/inbound/shopee-orders"
  }
}
```

Verify old secret now rejected:

```bash
OLD_SECRET="wh_sec_xyz789..."
OLD_SIG=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$OLD_SECRET" -hex | awk '{print "sha256="$2}')
curl -s -X POST http://localhost:3000/api/v1/webhooks/inbound/shopee-orders \
  -H "X-Webhook-Signature: $OLD_SIG" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD" | jq .
```

**Expected response (401)**: Signature invalid — old secret rejected immediately.

---

## Scenario E — Verify Rate Limiting

```bash
# Send 101 requests to the inbound channel rapidly
for i in $(seq 1 101); do
  curl -s -X POST http://localhost:3000/api/v1/webhooks/inbound/shopee-orders \
    -H "X-Webhook-Signature: $SIGNATURE" \
    -H "Content-Type: application/json" \
    -d "$PAYLOAD" -w " → %{http_code}\n" -o /dev/null
done
```

**Expected**: First 100 requests return `200`. The 101st returns `429` with `Retry-After` header.

---

## Scenario F — Re-send a Failed Delivery

```bash
# Get a failed delivery attempt ID
WEBHOOK_ID="<id>"
FAILED_DELIVERY=$(curl -s "http://localhost:3000/api/v1/webhooks/$WEBHOOK_ID/deliveries?status=permanently_failed" \
  -H "Authorization: Bearer $TOKEN" | jq -r '.data[0].id')

# Re-send
curl -s -X POST "http://localhost:3000/api/v1/webhooks/$WEBHOOK_ID/deliveries/$FAILED_DELIVERY/resend" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

**Expected (200)**: Delivery re-enqueued; `status` reset to `pending`.

---

## Running Tests

```bash
cd backend

# Unit tests
npm test -- --testPathPattern="webhook"

# Integration tests
npm test -- --testPathPattern="webhook.routes"

# Coverage check
npm run test:coverage
```

Expected: All tests pass. Coverage ≥ 80% on `modules/webhook/`.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|-------------|-----|
| 401 on inbound | Wrong HMAC secret or wrong payload encoding | Ensure you're signing raw request body, not parsed JSON |
| 429 immediately | Rate limit too low on channel | `PATCH /api/v1/webhook-channels/:id` to increase `rateLimit` |
| Delivery stuck in `retrying` | Target URL unreachable | Check BullMQ DLQ via `GET /api/v1/admin/queues` |
| Slack not notified | Integration not connected or event not subscribed | Check `GET /api/v1/integrations/slack` — `status` must be `connected` |
| Signature mismatch | Field exclusion applied before signing | Strip excluded fields first, THEN compute signature — match server behavior |
