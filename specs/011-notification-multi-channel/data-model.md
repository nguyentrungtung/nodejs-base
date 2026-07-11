# Data Model: Multi-Channel Notification Enhancements

## Existing Tables (modified)

### `tbl_notifications` — add `deduplication_key` column

**Change**: Add nullable `deduplication_key VARCHAR(255)` column.

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | UUID | NO | PK |
| `user_id` | UUID | NO | Logical Link → tbl_users (relationMode = 'prisma') |
| `type` | VARCHAR | NO | e.g., `event.reminder`, `role.assigned` |
| `title` | TEXT | NO | |
| `body` | TEXT | NO | |
| `payload` | JSONB | YES | Arbitrary extra data |
| `channel` | VARCHAR | NO | `inapp` / `email` / `push` / `sms` |
| `deduplication_key` | VARCHAR(255) | YES | **NEW** — dedup key for idempotent dispatch |
| `read_at` | TIMESTAMPTZ | YES | Set when user marks read |
| `sent_at` | TIMESTAMPTZ | YES | Set when channel handler initiates delivery |
| `created_at` | TIMESTAMPTZ | NO | Default now() |

**Indexes added**: `(user_id, type, deduplication_key, channel, created_at)` — composite for dedup lookup performance.

**Migration name**: `add_deduplication_key_to_tbl_notifications`

---

## New Tables

### `tbl_device_tokens`

Stores FCM registration tokens for push notifications. One user may have multiple tokens (multi-device).

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | UUID | NO | PK, default uuid() |
| `user_id` | UUID | NO | Logical Link → tbl_users (relationMode = 'prisma') |
| `token` | VARCHAR(512) | NO | FCM token — globally unique |
| `platform` | VARCHAR(20) | NO | `web` / `ios` / `android` |
| `device_id` | VARCHAR(255) | YES | Client-assigned device identifier (optional) |
| `created_at` | TIMESTAMPTZ | NO | Default now() |
| `updated_at` | TIMESTAMPTZ | NO | Updated on upsert |
| `created_by` | UUID | YES | |
| `updated_by` | UUID | YES | |

**Unique constraints**:
- `UNIQUE(token)` — FCM tokens are globally unique; upsert on this key

**Indexes**:
- `INDEX(user_id)` — query all tokens for a user during dispatch
- `INDEX(token)` — lookup on upsert

**Prisma model**:
```prisma
model DeviceToken {
  id        String    @id @default(uuid()) @map("id")
  userId    String    @map("user_id")
  token     String    @unique @map("token") @db.VarChar(512)
  platform  String    @map("platform") @db.VarChar(20)
  deviceId  String?   @map("device_id") @db.VarChar(255)
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  createdBy String?   @map("created_by")
  updatedBy String?   @map("updated_by")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("tbl_device_tokens")
}
```

**Migration name**: `create_tbl_device_tokens`

---

### `tbl_broadcast_notifications`

Tracks broadcast notification jobs (admin-sent, fan-out to many users).

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | UUID | NO | PK — also the BullMQ job reference returned to admin |
| `title` | TEXT | NO | |
| `body` | TEXT | NO | |
| `channels` | TEXT[] | NO | Array of channel names |
| `target_scope` | VARCHAR(20) | NO | `all` or `role` |
| `target_role_id` | UUID | YES | NULL when scope = `all` |
| `type` | VARCHAR(100) | NO | Notification type string, e.g., `broadcast.announcement` |
| `status` | VARCHAR(20) | NO | `pending` / `running` / `done` / `failed` |
| `recipient_count` | INTEGER | YES | Total eligible recipients (set when job starts) |
| `sent_count` | INTEGER | NO | Default 0; incremented as batches complete |
| `started_at` | TIMESTAMPTZ | YES | |
| `completed_at` | TIMESTAMPTZ | YES | |
| `created_at` | TIMESTAMPTZ | NO | Default now() |
| `updated_at` | TIMESTAMPTZ | NO | |
| `created_by` | UUID | YES | Admin user ID who created the broadcast |
| `updated_by` | UUID | YES | |

**Indexes**:
- `INDEX(status)` — filter active jobs
- `INDEX(created_at)` — recent broadcasts list

**Prisma model**:
```prisma
model BroadcastNotification {
  id             String    @id @default(uuid()) @map("id")
  title          String    @map("title")
  body           String    @map("body")
  channels       String[]  @map("channels")
  targetScope    String    @map("target_scope") @db.VarChar(20)
  targetRoleId   String?   @map("target_role_id")
  type           String    @map("type") @db.VarChar(100)
  status         String    @default("pending") @map("status") @db.VarChar(20)
  recipientCount Int?      @map("recipient_count")
  sentCount      Int       @default(0) @map("sent_count")
  startedAt      DateTime? @map("started_at") @db.Timestamptz
  completedAt    DateTime? @map("completed_at") @db.Timestamptz
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt      DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  createdBy      String?   @map("created_by")
  updatedBy      String?   @map("updated_by")

  @@index([status])
  @@index([createdAt])
  @@map("tbl_broadcast_notifications")
}
```

**Migration name**: `create_tbl_broadcast_notifications`

---

## Existing Tables (unchanged)

### `tbl_notification_preferences` — no schema change needed

Already correct. Code change only: `dispatch()` will now read this table before sending on each channel.

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | PK |
| `user_id` | UUID | Logical Link → tbl_users (relationMode = 'prisma') |
| `channel` | VARCHAR | `inapp` / `email` / `push` / `sms` |
| `type` | VARCHAR | notification type string |
| `enabled` | BOOLEAN | default true |

**Unique**: `(user_id, channel, type)`

---

## Settings Keys to Seed

New rows in `tbl_settings` (via seeder `11_notification.ts`):

| Key | Default Value | Description |
|-----|---------------|-------------|
| `push.fcm_service_account` | `""` (empty) | Firebase service account JSON blob |
| `sms.twilio_account_sid` | `""` | Twilio account SID |
| `sms.twilio_auth_token` | `""` | Twilio auth token |
| `sms.twilio_from_number` | `""` | Twilio sender number e.g. `+15005550006` |
| `notification.dedup_window_hours` | `"24"` | Deduplication window in hours |
| `notification.retention_days` | `"90"` | Notification retention period in days |

---

## Permissions to Seed

New row in `tbl_permissions` (via seeder update):

| Code | Module | Action | Description |
|------|--------|--------|-------------|
| `notification.manage` | notification | manage | Create broadcasts, manage notification settings |

---

## New npm Dependencies

| Package | Version | Usage |
|---------|---------|-------|
| `firebase-admin` | `^12.x` | Firebase Cloud Messaging push notifications |
| `twilio` | `^5.x` | SMS delivery via Twilio |
