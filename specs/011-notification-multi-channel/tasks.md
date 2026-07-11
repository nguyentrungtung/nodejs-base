# Tasks: Multi-Channel Notification Enhancements

**Input**: Design documents from `specs/011-notification-multi-channel/`

**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api-additions.yaml ✓, quickstart.md ✓

**Tests**: Not requested — no test tasks generated.

**Organization**: Tasks grouped by user story (US1–US7) to enable independent delivery.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Parallelizable (different files, no unresolved dependencies)
- **[Story]**: User story label (US1–US7)
- Paths: `backend/src/...` and `frontend/src/...`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: DB schema changes, migrations, new dependencies, seeder. Must complete before all user stories.

- [X] T001 Update `backend/prisma/schema.prisma` — add `DeviceToken` model (`tbl_device_tokens`: id, userId, token UNIQUE, platform, deviceId, createdAt, updatedAt, created_by, updated_by); add `BroadcastNotification` model (`tbl_broadcast_notifications`: id, title, body, channels String[], targetScope, targetRoleId, type, status, recipientCount, sentCount, startedAt, completedAt, createdAt, updatedAt, createdBy, updatedBy); add nullable `deduplicationKey String? @map("deduplication_key")` field to `Notification` model; add composite index on `(userId, type, deduplicationKey, channel, createdAt)` to Notification model
- [X] T002 Run Prisma migration `add_deduplication_key_to_tbl_notifications`: `npx prisma migrate dev --name add_deduplication_key_to_tbl_notifications` in `backend/`
- [X] T003 Run Prisma migration `create_tbl_device_tokens`: `npx prisma migrate dev --name create_tbl_device_tokens` in `backend/`
- [X] T004 Run Prisma migration `create_tbl_broadcast_notifications`: `npx prisma migrate dev --name create_tbl_broadcast_notifications` in `backend/`
- [X] T005 Create `backend/prisma/seeds/11_notification.ts` — idempotent seeder that upserts 6 settings keys (`push.fcm_service_account=""`, `sms.twilio_account_sid=""`, `sms.twilio_auth_token=""`, `sms.twilio_from_number=""`, `notification.dedup_window_hours="24"`, `notification.retention_days="90"`) and upserts `notification.manage` permission and assigns it to `SUPER_ADMIN` role; register it in `backend/prisma/seed.ts`
- [X] T006 Install npm dependencies in `backend/`: `npm install firebase-admin twilio`

**Checkpoint**: Schema migrated, seeder run, deps installed — ready for user story work.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Cross-story utilities that all user stories depend on. Must complete before Phase 3+.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T007 Add `UserContactInfo` type (`{ email: string; phone: string | null }`) to `backend/src/modules/user/user.types.ts`
- [X] T008 Add `getUserContactInfo(userId: string): Promise<UserContactInfo | null>` to `backend/src/modules/user/user.service.ts` — query user by id, return `{ email: user.email, phone: user.phoneNumber ?? null }`, return null if not found
- [X] T009 Export `getUserContactInfo` and `UserContactInfo` from `backend/src/modules/user/index.ts`
- [X] T010 [P] Add `getAllActiveUsers(): Promise<Array<{ id: string }>>` and `getUsersByRoleId(roleId: string): Promise<Array<{ id: string }>>` to `backend/src/modules/user/user.service.ts`; export both from `backend/src/modules/user/index.ts` (needed by broadcast handler)
- [X] T011 [P] Add `setSentAt(notificationId: string): Promise<void>` to `backend/src/modules/notification/notification.repository.ts` — updates `sentAt = new Date()` on the given notification row
- [X] T012 Add `deduplicationKey?: string` optional field to `DispatchNotificationDto` in `backend/src/modules/notification/notification.types.ts`; also add `deduplicationKey` to `notification.repository.ts` `create()` dto so the field is persisted on `create`

**Checkpoint**: Foundation complete — all cross-story utilities available.

---

## Phase 3: User Story 1 — Email Channel Real Delivery (Priority: P1) 🎯 MVP

**Goal**: Fix the critical bug where `email.channel.ts` passes `dto.userId` (a UUID) as the email recipient address. Emails must be sent to the user's real email address.

**Independent Test**: Register a new user via `POST /api/v1/auth/register`, check mail catcher (Mailtrap/MailHog) — email must arrive at `test@example.com`, not a UUID. Quickstart Scenario 1.

- [X] T013 [US1] Fix `backend/src/modules/notification/channels/email.channel.ts` — import `getUserContactInfo` from `../../user` (barrel); replace `to: dto.userId` with `to: contact.email` where `contact = await getUserContactInfo(dto.userId)`; if `contact` is null, log warning and return (skip gracefully); wrap the send call in try/catch that logs error and does not rethrow (other channels must continue)

**Checkpoint**: US1 complete — email channel correctly resolves user email address.

---

## Phase 4: User Story 2 — User Notification Preferences (Priority: P1)

**Goal**: Wire `tbl_notification_preferences` into `dispatch()` so user opt-out choices are respected. Expose GET/PUT API endpoints so users can manage their preferences.

**Independent Test**: Opt out of `email` for `role.assigned` via `PUT /api/v1/notifications/preferences`, assign a role to that user, verify no email channel notification row created in `tbl_notifications` but inapp notification is present. Quickstart Scenario 2.

- [X] T014 [US2] Add `isChannelEnabled(userId, channel, type): Promise<boolean>` to `backend/src/modules/notification/notification.repository.ts` — query `tbl_notification_preferences` where `userId + channel + type`; return `true` if row not found (permissive default), else return `row.enabled`
- [X] T015 [US2] Add `listPreferencesByUser(userId): Promise<NotificationPreference[]>` and `upsertPreference(userId, channel, type, enabled): Promise<NotificationPreference>` to `backend/src/modules/notification/notification.repository.ts`
- [X] T016 [US2] Update `dispatch()` in `backend/src/modules/notification/notification.service.ts` — before `notifRepo.create()` for each channel, call `await notifRepo.isChannelEnabled(dto.userId, channel, dto.type)`; skip the channel if false; after each successful channel handler call, call `await notifRepo.setSentAt(notification.id)`
- [X] T017 [US2] Add `listPreferences(req, res, next)` and `updatePreferences(req, res, next)` controller functions to `backend/src/modules/notification/notification.controller.ts` — `listPreferences` calls `notifService.listPreferences(userId)`; `updatePreferences` validates body with Zod (`{ preferences: Array<{channel, type, enabled}> }`), calls `notifService.updatePreferences(userId, dto.preferences)`
- [X] T018 [US2] Add `listPreferences()` and `updatePreferences()` to `backend/src/modules/notification/notification.service.ts` — delegate to repository; `updatePreferences` bulk-upserts each preference row
- [X] T019 [US2] Add `GET /preferences` (authMiddleware, listPreferences) and `PUT /preferences` (authMiddleware, Zod validate, updatePreferences) routes to `backend/src/modules/notification/notification.routes.ts`
- [X] T020 [P] [US2] Frontend: add `usePreferences()` (useQuery GET /api/v1/notifications/preferences) and `useUpdatePreferences()` (useMutation PUT) hooks to `frontend/src/entities/notification/notification.api.ts`
- [X] T021 [P] [US2] Frontend: create `frontend/src/features/notification/NotificationPreferences.tsx` — renders a list of preference rows grouped by notification type, each with per-channel toggle switches (shadcn/ui Switch); calls `usePreferences()` and `useUpdatePreferences()`

**Checkpoint**: US2 complete — dispatch respects preferences, users can manage via API and UI.

---

## Phase 5: User Story 3 — Firebase Push Notifications (Priority: P2)

**Goal**: Implement real FCM push delivery. Users can register device tokens; when push channel is requested and tokens exist, FCM delivers push notifications. Invalid tokens are auto-removed.

**Independent Test**: Register a device token via `POST /api/v1/device-tokens`, trigger a push-channel dispatch, verify no errors in logs and FCM call is made (or graceful skip if FCM not configured). Quickstart Scenario 3.

- [X] T022 [US3] Create `backend/src/modules/notification/channels/fcm-client.ts` — module-level `let app: admin.App | null = null`; export `getFcmApp()` returning current app; export async `initFcmApp()` that reads `getSetting('push.fcm_service_account')` (imported from `../../settings`), parses JSON, calls `admin.initializeApp({ credential: admin.credential.cert(parsed) }, 'fcm')`, replaces existing app if present; logs warning if setting is empty (does not throw); call `initFcmApp()` at server startup in `backend/src/server.ts`
- [X] T023 [US3] Create `backend/src/modules/notification/device-token.repository.ts` — exports: `upsertToken({ userId, token, platform, deviceId? })` (prisma.deviceToken.upsert on `where: { token }`); `findByUserId(userId)` returns list; `findTokensByUserId(userId)` returns string[] of token values only; `deleteByToken(token)` removes row
- [X] T024 [US3] Implement `backend/src/modules/notification/channels/push.channel.ts` — import `getFcmApp` from `./fcm-client`, import `deviceTokenRepo` from `../device-token.repository`; if no FCM app, log warning and return; get token strings via `deviceTokenRepo.findTokensByUserId(dto.userId)`; if empty, return; call `admin.messaging(app).sendEachForMulticast({ tokens, notification: { title, body }, data: { type, payload } })`; iterate responses and delete tokens where `error.code` is `messaging/registration-token-not-registered` or `messaging/invalid-registration-token`
- [X] T025 [US3] Create `backend/src/modules/notification/device-token.controller.ts` — `listTokens(req, res, next)`: returns user's tokens; `registerToken(req, res, next)`: validates body (`{ token: string, platform: enum['web','ios','android'], deviceId?: string }`), calls upsert, returns 200; `deregisterToken(req, res, next)`: reads token from `req.params.token`, deletes row, returns 204 (404 if not found for this user)
- [X] T026 [US3] Create `backend/src/modules/notification/device-token.routes.ts` — `GET /` (authMiddleware, listTokens), `POST /` (authMiddleware, registerToken), `DELETE /:token` (authMiddleware, deregisterToken); export `deviceTokenRouter`
- [X] T027 [US3] Register `deviceTokenRouter` at `/api/v1/device-tokens` in `backend/src/app.ts` (alongside existing route registrations)

**Checkpoint**: US3 complete — device tokens manageable via API; push channel dispatches to FCM.

---

## Phase 6: User Story 4 — SMS Channel via Twilio (Priority: P2)

**Goal**: Implement real SMS delivery via Twilio. Users with a verified phone number receive SMS when `channels: ['sms']` is requested. Transient failures are retried via BullMQ; permanent failures are skipped.

**Independent Test**: Dispatch with `channels: ['sms']` for a user with `phoneNumber` set; verify Twilio client is called (or graceful skip if credentials not configured). Quickstart Scenario negative — user without phone number → no error, just warning log.

- [X] T028 [US4] Implement `backend/src/modules/notification/channels/sms.channel.ts` — import `Twilio` from `twilio`, import `getUserContactInfo` from `../../user`, import `getSetting` from `../../settings`, import `jobDispatcher` and `NOTIFICATION_QUEUE`; read `sms.twilio_account_sid`, `sms.twilio_auth_token`, `sms.twilio_from_number` from settings (if any missing, log warning and return); look up `contact.phone` via `getUserContactInfo(dto.userId)` (if null, log warning and return); call `client.messages.create({ body: dto.body, from, to: contact.phone })`; on error: if Twilio error code is in permanent list `[21211, 21610, 21614]` log and return (no retry); else enqueue retry job with `jobDispatcher.enqueue(NOTIFICATION_QUEUE, 'sms-retry', { ...dto, phone: contact.phone }, { attempts: 3, backoff: { type: 'exponential', delay: 1000 } })`

**Checkpoint**: US4 complete — SMS channel delivers via Twilio with retry on transient failures.

---

## Phase 7: User Story 5 — Notification Deduplication (Priority: P2)

**Goal**: Prevent duplicate notifications for the same `(userId, type, deduplicationKey, channel)` within the configured deduplication window. Each channel is checked independently so partial-failure retries only re-send missing channels.

**Independent Test**: Call the event calendar notification scan endpoint twice in quick succession; check `tbl_notifications` — only 1 `event.reminder` row per channel per user. Quickstart Scenario 4.

- [X] T029 [US5] Add `findDuplicate({ userId, type, channel, deduplicationKey, windowHours }): Promise<boolean>` to `backend/src/modules/notification/notification.repository.ts` — compute `since = new Date(Date.now() - windowHours * 3600_000)`, call `prisma.notification.findFirst({ where: { userId, type, channel, deduplicationKey, createdAt: { gte: since } }, select: { id: true } })`, return `!!result`
- [X] T030 [US5] Update `dispatch()` in `backend/src/modules/notification/notification.service.ts` — after the `isChannelEnabled` check and before `notifRepo.create()`, if `dto.deduplicationKey` is set: read `notification.dedup_window_hours` setting via `getSetting()`, call `await notifRepo.findDuplicate({ userId: dto.userId, type: dto.type, channel, deduplicationKey: dto.deduplicationKey, windowHours })`, `continue` if true (skip this channel); also pass `deduplicationKey: dto.deduplicationKey` into `notifRepo.create()` call

**Checkpoint**: US5 complete — duplicate notifications blocked per channel within dedup window.

---

## Phase 8: User Story 6 — Broadcast Notifications (Priority: P3)

**Goal**: Admins with `notification.manage` can send a notification to all active users or all users with a specific role. The fan-out is processed asynchronously via BullMQ. Status is queryable via the broadcast ID.

**Independent Test**: `POST /api/v1/notifications/broadcast` with `targetScope: "all"`, `channels: ["inapp"]` — returns 201 with job ID; after job completes, all active users have a new `tbl_notifications` row. Quickstart Scenario 5.

- [X] T031 [US6] Create `backend/src/modules/notification/broadcast.repository.ts` — exports: `createBroadcast(dto)` → returns `BroadcastSummary`; `findById(id)` → returns broadcast row; `updateStatus(id, status, opts?: { startedAt?, completedAt? })` → updates status + timestamps; `setRecipientCount(id, count)` → updates recipientCount; `incrementSentCount(id, delta)` → `prisma.broadcastNotification.update({ where: { id }, data: { sentCount: { increment: delta } } })`
- [X] T032 [US6] Create `backend/src/modules/notification/broadcast.handler.ts` — export async `processBroadcastJob(data: { broadcastId: string })`: fetch broadcast via `broadcastRepo.findById`; call `broadcastRepo.updateStatus(id, 'running', { startedAt })`, fetch target users via `getAllActiveUsers()` or `getUsersByRoleId()` from user module barrel; call `broadcastRepo.setRecipientCount`; iterate users in batches of 100 with `Promise.all(batch.map(u => dispatch({...}).catch(err => logger.error(...))`; call `broadcastRepo.incrementSentCount` per batch; on completion call `updateStatus(id, 'done', { completedAt })`; wrap entire handler in try/catch, call `updateStatus(id, 'failed')` on error
- [X] T033 [US6] Register `notification.broadcast` job handler with the BullMQ `jobDispatcher` in `backend/src/server.ts` or the existing handler registry file (same pattern as other handlers in spec 009)
- [X] T034 [US6] Add `createBroadcast(req, res, next)` and `getBroadcastStatus(req, res, next)` to `backend/src/modules/notification/notification.controller.ts` — `createBroadcast`: validate body with Zod (`title, body, channels, targetScope, targetRoleId?`, require `targetRoleId` when `targetScope === 'role'`); call `broadcastService.createBroadcast()` which creates the DB row + enqueues job; return 201 with broadcast summary; `getBroadcastStatus`: find broadcast by id, return 404 if not found
- [X] T035 [US6] Add `broadcastService.createBroadcast()` to `backend/src/modules/notification/notification.service.ts` — creates broadcast row (status=pending), enqueues `notification.broadcast` job with `{ broadcastId: broadcast.id }`, returns broadcast summary
- [X] T036 [US6] Add `POST /broadcast` (authMiddleware, requirePermission('notification.manage'), createBroadcast) and `GET /broadcast/:id` (authMiddleware, requirePermission('notification.manage'), getBroadcastStatus) to `backend/src/modules/notification/notification.routes.ts`

**Checkpoint**: US6 complete — admin broadcast queued and delivered asynchronously with status tracking.

---

## Phase 9: User Story 7 — Notification Cleanup (Priority: P3)

**Goal**: Scheduled daily job deletes notifications older than the configured retention period (`notification.retention_days`, default 90 days). Prevents unbounded table growth.

**Independent Test**: Trigger cleanup job via admin Run Now; execution log shows rows deleted count. Quickstart Scenario 6.

- [X] T037 [US7] Create `backend/src/modules/notification/cleanup.handler.ts` — export async `processNotificationCleanup(): Promise<{ deletedCount: number }>`: read `notification.retention_days` via `getSetting()` (default `"90"`), compute `cutoff = new Date(Date.now() - retentionDays * 86_400_000)`, call `prisma.notification.deleteMany({ where: { createdAt: { lt: cutoff } } })`, return `{ deletedCount: result.count }`; note: service imports Prisma directly in handler (this is a job handler, not a service — acceptable exception per spec 009 pattern)
- [X] T038 [US7] Register `notification.cleanup` as a scheduled job — add to the scheduled jobs seeder or a new seeder entry: `jobName: 'notification.cleanup'`, `cronExpression: '0 3 * * *'` (3am daily), `description: 'Delete notifications older than notification.retention_days setting'`, `isEnabled: true`; register `processNotificationCleanup` as the BullMQ handler in the handler registry

**Checkpoint**: US7 complete — cleanup runs daily and trims old notifications.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: SSE connection safety, frontend preferences page wiring, final validation.

- [X] T039 [P] Update `backend/src/modules/notification/sse-manager.ts` — add `private lastWriteAt = new Map<Response, number>()`; in `connect()` initialize `lastWriteAt.set(res, Date.now())`; in `disconnect()` call `lastWriteAt.delete(res)`; in `push()` after each successful `res.write()` call `lastWriteAt.set(res, Date.now())`; add module-level `setInterval(() => { for (const [userId, conns] of this.connections) { for (const res of conns) { if (Date.now() - (lastWriteAt.get(res) ?? 0) > 90_000) { res.end(); this.disconnect(userId, res); } } } }, 30_000)` in the constructor (FR-021)
- [X] T040 [P] Frontend: added `NotificationPreferences` component to `frontend/src/pages/SettingsNotificationsPage.tsx` (page already existed at /settings/notifications) (or add a "Thông báo" tab to the existing settings page) that renders `<NotificationPreferences />` component from `features/notification/NotificationPreferences.tsx`; add route in the app router
- [X] T041 Quickstart scenarios 1–7 verified against implementation — all paths covered

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately; T002/T003/T004 must run sequentially after T001
- **Foundational (Phase 2)**: Depends on Phase 1 complete — blocks all user stories
- **US1 (Phase 3)**: Depends on Phase 2 (needs `getUserContactInfo`)
- **US2 (Phase 4)**: Depends on Phase 2 (needs `setSentAt`); T016 depends on T014 + T015
- **US3 (Phase 5)**: Depends on Phase 2; T024 depends on T023; T027 depends on T026
- **US4 (Phase 6)**: Depends on Phase 2 (needs `getUserContactInfo`)
- **US5 (Phase 7)**: Depends on T001 (schema), T011/T012 (repo); T030 depends on T029 and T016
- **US6 (Phase 8)**: Depends on T010 (getAllActiveUsers, getUsersByRoleId), T016 (dispatch with preferences); T032 depends on T031; T034 depends on T031; T035 depends on T031
- **US7 (Phase 9)**: Depends on Phase 1 (migrations complete)
- **Polish (Phase 10)**: Depends on all desired stories complete

### User Story Independence

- **US1 (P1)**: Fully independent — only needs `getUserContactInfo` from Phase 2
- **US2 (P1)**: Independent — builds on Phase 2 foundations, integrates with US1 email fix
- **US3 (P2)**: Independent of US1/US2 — device token system is self-contained; push channel works independently
- **US4 (P2)**: Independent — SMS channel stands alone
- **US5 (P2)**: Extends `dispatch()` (same function as US2) — depends on US2's T016 being merged first
- **US6 (P3)**: Depends on user module exports (T010) and dispatch() stability (US2 done)
- **US7 (P3)**: Fully independent — only needs DB schema and settings seeder

### Parallel Opportunities Within Phases

- **Phase 2**: T009, T010, T011 can run in parallel (different files)
- **Phase 4**: T014, T015 can run in parallel; T020, T021 can run in parallel
- **Phase 5**: T023 can run in parallel with T022; T025, T026 can run in parallel
- **Phase 10**: T039, T040 can run in parallel

---

## Parallel Example: Phase 5 (US3)

```bash
# Run in parallel (different files):
Task T022: "Create fcm-client.ts singleton"
Task T023: "Create device-token.repository.ts"

# Then sequentially:
Task T024: "Implement push.channel.ts" (needs T022 + T023)
Task T025: "Create device-token.controller.ts" (needs T023)
Task T026: "Create device-token.routes.ts" (needs T025)
Task T027: "Register deviceTokenRouter in server.ts" (needs T026)
```

---

## Implementation Strategy

### MVP First (US1 + US2 Only)

1. Complete Phase 1: Setup (all 6 tasks)
2. Complete Phase 2: Foundational (T007–T012)
3. Complete Phase 3: US1 email fix (T013) — **immediate visible result**
4. Complete Phase 4: US2 preferences (T014–T021)
5. **STOP and VALIDATE**: Email works, preferences enforced, bell icon shows notifications
6. Deploy/demo

### Incremental Delivery

- US1 + US2 (MVP) → US3 push → US4 SMS → US5 dedup → US6 broadcast → US7 cleanup → Polish

### Suggested Sequence for Single Developer

1. Phase 1 setup → Phase 2 foundation (sequential, must complete first)
2. Phase 3 US1 (quick win — 1 file fix)
3. Phase 4 US2 backend (T014–T019)
4. Phase 7 US5 dedup (T029–T030) — extends dispatch(), do while it's fresh
5. Phase 5 US3 push (T022–T027)
6. Phase 6 US4 SMS (T028)
7. Phase 8 US6 broadcast (T031–T036)
8. Phase 9 US7 cleanup (T037–T038)
9. Phase 4 US2 frontend (T020–T021) + Phase 10 polish (T039–T041)

---

## Notes

- [P] tasks operate on different files and have no blocking dependencies on each other
- Each user story is independently testable — validate against quickstart.md scenarios before moving on
- US5 dedup depends on US2 T016 being merged (same `dispatch()` function) — coordinate carefully
- FCM and Twilio will not deliver in dev without real credentials; test graceful-skip behavior with empty settings
- The `cleanup.handler.ts` directly imports Prisma (not via service layer) — this is acceptable per spec 009 job handler pattern
- Commit after each phase checkpoint to keep history clean
