# Quickstart & Integration Test Scenarios

## Prerequisites

```bash
# Install new dependencies
cd backend
npm install firebase-admin twilio

# Run migrations
npx prisma migrate dev --name add_deduplication_key_to_tbl_notifications
npx prisma migrate dev --name create_tbl_device_tokens
npx prisma migrate dev --name create_tbl_broadcast_notifications

# Run new seeder for settings keys and permissions
npx tsx prisma/seeds/11_notification.ts

# Start backend
npm run dev
```

---

## Scenario 1 — Email Channel Fix (US1)

**Objective**: Confirm welcome email goes to the user's real address, not their UUID.

```bash
# Register a new user
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test@123","firstName":"Test","lastName":"User"}'

# Expected: welcome email arrives at test@example.com (check mail catcher / Mailtrap)
# Logs should show: "Email sent to test@example.com" NOT "Email sent to <uuid>"
```

---

## Scenario 2 — Notification Preferences (US2)

```bash
# Login
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}' | jq -r '.data.accessToken')

# Get current preferences (should be empty — defaults to all enabled)
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/v1/notifications/preferences

# Opt out of email for role.assigned
curl -X PUT http://localhost:3000/api/v1/notifications/preferences \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"preferences":[{"channel":"email","type":"role.assigned","enabled":false}]}'

# Assign a role to admin user (should trigger role.assigned event)
# → inapp notification should appear in bell, email should NOT be sent
curl http://localhost:3000/api/v1/notifications?page=1&size=5 \
  -H "Authorization: Bearer $TOKEN"
# Expected: inapp notification present, no email notification in tbl_notifications for channel=email
```

---

## Scenario 3 — Device Token Registration (US3 prerequisite)

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}' | jq -r '.data.accessToken')

# Register a device token
curl -X POST http://localhost:3000/api/v1/device-tokens \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"token":"test-fcm-token-abc123","platform":"web","deviceId":"browser-1"}'
# Expected: 200 with token record

# Re-register same token (upsert test)
curl -X POST http://localhost:3000/api/v1/device-tokens \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"token":"test-fcm-token-abc123","platform":"web","deviceId":"browser-2"}'
# Expected: 200 — same token, deviceId updated, NO duplicate row

# Verify only 1 row exists
curl http://localhost:3000/api/v1/device-tokens -H "Authorization: Bearer $TOKEN"
# Expected: array with 1 item

# Deregister
curl -X DELETE http://localhost:3000/api/v1/device-tokens/test-fcm-token-abc123 \
  -H "Authorization: Bearer $TOKEN"
# Expected: 204
```

---

## Scenario 4 — Deduplication (US5)

```bash
TOKEN=$(...)

# Trigger the calendar notification scan twice in quick succession
curl http://localhost:3000/api/v1/events/notifications -H "Authorization: Bearer $TOKEN"
curl http://localhost:3000/api/v1/events/notifications -H "Authorization: Bearer $TOKEN"

# Check general notifications — should have exactly 1 event.reminder, not 2
curl "http://localhost:3000/api/v1/notifications?page=1&size=20" \
  -H "Authorization: Bearer $TOKEN" | jq '[.data[] | select(.type == "event.reminder")] | length'
# Expected: 1
```

---

## Scenario 5 — Broadcast (US6)

```bash
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}' | jq -r '.data.accessToken')

# Create a broadcast to all users
BROADCAST=$(curl -s -X POST http://localhost:3000/api/v1/notifications/broadcast \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title":"System maintenance",
    "body":"System will be down Sunday 2am-4am UTC.",
    "channels":["inapp"],
    "targetScope":"all"
  }')

BROADCAST_ID=$(echo $BROADCAST | jq -r '.data.id')
echo "Broadcast ID: $BROADCAST_ID"
# Expected: 201 with status=pending

# Poll status (job should complete quickly with test data)
curl "http://localhost:3000/api/v1/notifications/broadcast/$BROADCAST_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.data.status'
# Expected: "done" after job runs

# Verify all users received the notification
curl "http://localhost:3000/api/v1/notifications?page=1&size=20" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '[.data[] | select(.type == "broadcast.announcement")] | length'
# Expected: >= 1
```

---

## Scenario 6 — Notification Cleanup Job (US7)

```bash
# Manually trigger the cleanup job (via admin "Run Now" in scheduled jobs UI)
# Or via API:
ADMIN_TOKEN=$(...)

# Find the cleanup scheduled job ID
curl http://localhost:3000/api/v1/admin/scheduled-jobs \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.data[] | select(.jobName == "notification.cleanup") | .id'

# Trigger it
curl -X POST "http://localhost:3000/api/v1/admin/scheduled-jobs/{id}/trigger" \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Check execution logs
curl "http://localhost:3000/api/v1/admin/scheduled-jobs/{id}/execution-logs" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.data[0]'
# Expected: success=true, shows rows deleted count in result
```

---

## Scenario 7 — `sentAt` Tracking

```bash
# After any dispatch, check that sentAt is populated
curl "http://localhost:3000/api/v1/notifications?page=1&size=5" \
  -H "Authorization: Bearer $TOKEN" | jq '.data[0].sentAt'
# Expected: ISO timestamp (not null) for channels that successfully dispatched
```

---

## Negative Scenarios

### Email with no SMTP config
```bash
# With mail service returning error → notification.service catches error,
# logs it, continues other channels. Bell icon still shows inapp notification.
```

### Push with no FCM config
```bash
# push.fcm_service_account is empty → push channel logs warning and skips gracefully
# No 500 error thrown
```

### SMS — user has no phone number
```bash
# Dispatch with channels: ['sms'] for user with null phoneNumber
# Expected: SMS channel skips with warning log, 200 response
```

### Broadcast — non-admin
```bash
curl -X POST http://localhost:3000/api/v1/notifications/broadcast \
  -H "Authorization: Bearer $REGULAR_USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Test","body":"Test","channels":["inapp"],"targetScope":"all"}'
# Expected: 403 Forbidden
```
