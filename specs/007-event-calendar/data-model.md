# Data Model: Event Calendar

**Feature**: `007-event-calendar`
**Date**: 2026-06-29

---

## New Models

### 1. `Event` (`tbl_events`)

Stores calendar events. Each event is owned by exactly one user and is never shared.

```prisma
model Event {
  id          String    @id @default(uuid()) @map("id")
  userId      String    @map("user_id")
  title       String    @map("title")
  colorTag    String    @map("color_tag")          // one of EVENT_COLORS constant
  eventDate   DateTime  @map("event_date") @db.Date  // date only, no time
  timeOfDay   String?   @map("time_of_day")        // optional HH:MM (24h)
  description String?   @map("description")        // optional short note
  createdAt   DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  deletedAt   DateTime? @map("deleted_at") @db.Timestamptz  // soft delete

  user              User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  eventNotifications EventNotification[]

  @@index([userId, eventDate])   // primary query pattern: user's events by month
  @@index([userId, deletedAt])   // for soft-delete filter
  @@map("tbl_events")
}
```

**Field rules:**
- `title`: max 255 chars, required
- `colorTag`: must be one of `EVENT_COLORS` constant values — validated by Zod at API boundary
- `eventDate`: stored as `DATE` (no time component); Prisma `@db.Date`
- `timeOfDay`: optional string in `HH:MM` 24h format, validated by Zod regex `/^\d{2}:\d{2}$/`
- `description`: max 500 chars, optional
- Soft delete: global Prisma middleware filters `deletedAt IS NULL` by default

---

### 2. `EventNotificationSetting` (`tbl_event_notification_settings`)

Per-user configuration for advance notification lead time. One row per user, lazily created on first write.

```prisma
model EventNotificationSetting {
  id          String   @id @default(uuid()) @map("id")
  userId      String   @unique @map("user_id")     // one setting per user
  advanceDays Int      @default(3) @map("advance_days")  // 3 | 5 | 10
  isEnabled   Boolean  @default(true) @map("is_enabled")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime @updatedAt @map("updated_at") @db.Timestamptz

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("tbl_event_notification_settings")
}
```

**Field rules:**
- `advanceDays`: must be one of `[3, 5, 10]` — validated by Zod `z.enum(['3','5','10'])` coerced to number
- `isEnabled`: allows user to globally disable all event reminders
- Unique on `userId`: enforced at DB and service layer

---

### 3. `EventNotification` (`tbl_event_notifications`)

Tracks the notification state for each user+event pair. Managed entirely by the calendar module.

```prisma
model EventNotification {
  id          String    @id @default(uuid()) @map("id")
  userId      String    @map("user_id")
  eventId     String    @map("event_id")
  triggerType String    @map("trigger_type")   // 'advance' | 'day_of'
  status      String    @default("pending") @map("status")  // 'pending' | 'dismissed'
  triggeredAt DateTime  @map("triggered_at") @db.Timestamptz
  dismissedAt DateTime? @map("dismissed_at") @db.Timestamptz
  createdAt   DateTime  @default(now()) @map("created_at") @db.Timestamptz

  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)
  event Event @relation(fields: [eventId], references: [id], onDelete: Cascade)

  @@unique([eventId, userId, triggerType])  // prevents duplicate notifications per event+type
  @@index([userId, status])                 // primary fetch: user's pending notifications
  @@index([eventId])
  @@map("tbl_event_notifications")
}
```

**Field rules:**
- `triggerType`: `'advance'` (fired N days before) or `'day_of'` (fired on the event date)
- `status`: `'pending'` (shown on next app open) or `'dismissed'` (user closed it)
- Unique constraint on `(eventId, userId, triggerType)` prevents the daily background job from creating duplicate notifications
- Background job auto-deletes `pending` records where `event.eventDate < TODAY` (past event cleanup)

---

## New Constants

### `src/common/constants/event-color.constant.ts`

```typescript
export const EventColor = {
  RED:    'red',
  ORANGE: 'orange',
  YELLOW: 'yellow',
  GREEN:  'green',
  BLUE:   'blue',
  PURPLE: 'purple',
  PINK:   'pink',
  GRAY:   'gray',
} as const;

export type EventColorType = typeof EventColor[keyof typeof EventColor];
export const EVENT_COLOR_VALUES = Object.values(EventColor) as EventColorType[];
```

### `src/common/constants/event-notification-status.constant.ts`

```typescript
export const EventNotificationStatus = {
  PENDING:   'pending',
  DISMISSED: 'dismissed',
} as const;

export type EventNotificationStatusType =
  typeof EventNotificationStatus[keyof typeof EventNotificationStatus];
```

### Additions to `src/common/constants/error-code.constant.ts`

```typescript
// Event Calendar
EVENT_NOT_FOUND:            'EVENT_NOT_FOUND',
EVENT_ACCESS_DENIED:        'EVENT_ACCESS_DENIED',
INVALID_COLOR_TAG:          'INVALID_COLOR_TAG',
INVALID_ADVANCE_DAYS:       'INVALID_ADVANCE_DAYS',
NOTIFICATION_NOT_FOUND:     'NOTIFICATION_NOT_FOUND',
```

---

## New Permissions (seeded via `07_event_calendar.ts`)

| Permission code                    | Module   | Description                        |
|------------------------------------|----------|------------------------------------|
| `event.create`                     | event    | Create own calendar events         |
| `event.view.me`                    | event    | View own calendar events           |
| `event.update.me`                  | event    | Update/reschedule own events       |
| `event.delete.me`                  | event    | Soft-delete own events             |
| `event.notification.view`          | event    | View own pending event notifications |
| `event.notification.dismiss`       | event    | Dismiss event notifications        |
| `event.notification_settings.manage` | event  | Manage notification advance settings |

**Role assignment**: All 7 permissions assigned to the `USER` system role.

---

## Migration

Run via scaffold script:
```bash
cd backend
./scripts/scaffold/migration.sh create_event_calendar_tables
```

This generates `prisma/migrations/YYYYMMDD_create_event_calendar_tables/migration.sql`.

**SQL summary** (generated by `prisma migrate dev`):
```sql
CREATE TABLE tbl_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL, -- Note: Decoupled logical reference (relationMode = "prisma")
  title        VARCHAR(255) NOT NULL,
  color_tag    VARCHAR(20) NOT NULL,
  event_date   DATE NOT NULL,
  time_of_day  VARCHAR(5),
  description  VARCHAR(500),
  created_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  deleted_at   TIMESTAMPTZ
);
CREATE INDEX idx_events_user_date ON tbl_events(user_id, event_date) WHERE deleted_at IS NULL;

CREATE TABLE tbl_event_notification_settings (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL UNIQUE, -- Note: Decoupled logical reference (relationMode = "prisma")
  advance_days SMALLINT NOT NULL DEFAULT 3,
  is_enabled   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE tbl_event_notifications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL, -- Note: Decoupled logical reference (relationMode = "prisma")
  event_id     UUID NOT NULL, -- Note: Decoupled logical reference (relationMode = "prisma")
  trigger_type VARCHAR(10) NOT NULL,
  status       VARCHAR(15) NOT NULL DEFAULT 'pending',
  triggered_at TIMESTAMPTZ NOT NULL,
  dismissed_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (event_id, user_id, trigger_type)
);
CREATE INDEX idx_event_notif_user_status ON tbl_event_notifications(user_id, status);
```
