# Developer Quickstart: Event Calendar

**Feature**: `007-event-calendar`
**Date**: 2026-06-29

---

## Prerequisites

1. PostgreSQL + Redis running: `docker compose up -d db redis`
2. Backend env configured (`.env` from `.env.example`)
3. Prisma migration applied (see below)

---

## Setup Sequence

### 1. Scaffold the backend module

```bash
cd backend
./scripts/scaffold/module.sh event-calendar
```

This creates `src/modules/event-calendar/` with all layer stubs.

### 2. Apply database migration

```bash
cd backend
npx prisma migrate dev --name create_event_calendar_tables
```

Adds `tbl_events`, `tbl_event_notification_settings`, `tbl_event_notifications`.

### 3. Run seeder to add permissions

```bash
cd backend
npx tsx prisma/seed.ts
```

Adds 7 new permissions under the `event` module and assigns them to the `USER` role.

### 4. Register the background job scheduler

In `backend/src/jobs/scheduler.ts`, ensure:
```typescript
dispatcher.schedule(
  'event-calendar.process-notifications',
  '0 0 * * *',   // daily at midnight
  {}
);
```

### 5. Register module routes in `app.ts`

```typescript
import eventCalendarRouter from './modules/event-calendar/event-calendar.routes';
app.use('/api/v1/events', eventCalendarRouter);
```

### 6. Install frontend DnD dependency

```bash
cd frontend
npm install @dnd-kit/core @dnd-kit/utilities
```

### 7. Start dev servers

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

---

## Manual Test Scenarios

### Scenario A — View current month

1. Login as any user
2. Navigate to `/calendar`
3. **Expect**: Current month grid displayed with correct day count and weekday alignment
4. Click "Next Month" → correct next month shown
5. Click "Previous Month" twice → correct previous months shown

---

### Scenario B — Create multiple events on the same day

```bash
TOKEN="<user_jwt>"

# Create event 1
curl -X POST http://localhost:3000/api/v1/events \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Morning Standup", "colorTag": "blue", "eventDate": "2026-07-10", "timeOfDay": "09:00"}'

# Create event 2 on same day
curl -X POST http://localhost:3000/api/v1/events \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Client Call", "colorTag": "green", "eventDate": "2026-07-10", "timeOfDay": "14:00", "description": "Q3 review"}'
```

**Expect**: Both events visible in the July 10 cell. Each displays its color tag.

---

### Scenario C — Drag-and-drop reschedule (via API)

```bash
TOKEN="<user_jwt>"
EVENT_ID="<uuid-from-scenario-b>"

curl -X PATCH http://localhost:3000/api/v1/events/$EVENT_ID \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"eventDate": "2026-07-15"}'
```

**Expect**: `200` response; event now appears on July 15, not July 10.

---

### Scenario D — User isolation

```bash
USER_A_TOKEN="<jwt for user A>"
USER_B_TOKEN="<jwt for user B>"

# User A creates an event
EVENT_ID=$(curl -s -X POST http://localhost:3000/api/v1/events \
  -H "Authorization: Bearer $USER_A_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Private Event", "colorTag": "red", "eventDate": "2026-07-20"}' | jq -r '.data.id')

# User B tries to access it → must fail
curl -X GET http://localhost:3000/api/v1/events/$EVENT_ID \
  -H "Authorization: Bearer $USER_B_TOKEN"
```

**Expect**: `404 Not Found` with `EVENT_NOT_FOUND` error code.
(Information-hiding pattern: a user cannot determine whether an event ID exists if it doesn't belong to them.)

---

### Scenario E — Notification settings + pending notification

```bash
TOKEN="<user_jwt>"

# Set advance days to 5
curl -X PUT http://localhost:3000/api/v1/events/notification-settings \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"advanceDays": 5, "isEnabled": true}'

# Create an event 5 days from now
FUTURE_DATE=$(date -v+5d +%Y-%m-%d 2>/dev/null || date -d "+5 days" +%Y-%m-%d)
curl -X POST http://localhost:3000/api/v1/events \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"title\": \"Important Deadline\", \"colorTag\": \"red\", \"eventDate\": \"$FUTURE_DATE\"}"

# Trigger the background job manually (or wait for daily cron)
# Then fetch pending notifications
curl http://localhost:3000/api/v1/events/notifications \
  -H "Authorization: Bearer $TOKEN"
```

**Expect**: Notification for "Important Deadline" appears with `status: "pending"`.

---

### Scenario F — Dismiss notification

```bash
TOKEN="<user_jwt>"
NOTIF_ID="<uuid from scenario E>"

curl -X PATCH http://localhost:3000/api/v1/events/notifications/$NOTIF_ID/dismiss \
  -H "Authorization: Bearer $TOKEN"
```

**Expect**: `200`. Fetching notifications again returns an empty list (or the notification is no longer `pending`).

---

### Scenario G — Past event remains visible

1. Navigate to any previous month in the calendar
2. **Expect**: Events from past months are still displayed with their original color and title

---

## Running Tests

```bash
# Backend unit + integration
cd backend && npm test

# Coverage check (must be ≥ 80% on src/modules/event-calendar/)
cd backend && npm run test:coverage

# Frontend unit
cd frontend && npm test

# Lint + typecheck
cd backend && npm run lint && npm run typecheck
cd frontend && npm run lint && npm run typecheck
```
