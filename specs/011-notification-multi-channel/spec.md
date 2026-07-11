# Feature Specification: Multi-Channel Notification Enhancements

**Feature Branch**: `011-notification-multi-channel`

**Created**: 2026-07-06

**Status**: Draft

---

## Current State Analysis

The notification module exists with the following architecture:
- **In-App (inapp)**: Fully working — writes to `tbl_notifications`, pushes via SSE to the header bell icon
- **Email**: Stub with a critical bug — passes `userId` (UUID) as email address instead of looking up the user's actual email
- **Push**: Stub — logs a warning, does nothing
- **SMS**: Stub — logs a warning, does nothing
- **`tbl_notification_preferences`**: Table exists in schema but is **never read** — user preferences are completely ignored
- **`sentAt` field**: Exists in DB but is **never populated**
- **Deduplication**: No mechanism to prevent duplicate notifications of same type to same user
- **Cleanup**: No age-based cleanup; `tbl_notifications` grows unbounded
- **Device tokens**: No storage for Firebase/FCM device tokens

**Critical Risks Identified:**
1. Email channel sends to UUID, not email address → all email notifications silently fail or go to wrong recipient
2. Push/SMS stubs do nothing → users who expect push/SMS notifications receive nothing with no error surfaced
3. User preferences table exists but is ignored → opt-out is impossible even if the UI were built
4. No deduplication → same event firing twice sends duplicate notifications
5. No cleanup → table grows forever; unread count becomes unreliable over time
6. SSE connections have no server-side TTL → dead connections may linger if browser silently disconnects

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Email Channel: Real Delivery (Priority: P1)

A user who has been assigned a role, registered, or received any notification dispatched with `channels: ['email']` receives an actual email at their registered address. Currently all email notifications silently fail because the channel handler passes the `userId` UUID as the recipient address.

**Why this priority**: Email is the most visible external-facing channel. Broken email delivery undermines user trust and is a correctness bug, not a future feature.

**Independent Test**: Trigger any event that dispatches with `channels: ['email']` (e.g., user registration), check that the email arrives at the user's registered email address.

**Acceptance Scenarios**:

1. **Given** a new user registers, **When** the `user.registered` event fires and dispatches to `channels: ['email']`, **Then** a welcome email arrives at the user's real email address within 30 seconds
2. **Given** a user has no email on file, **When** the system tries to send to email channel, **Then** the channel handler logs a warning and skips gracefully without crashing
3. **Given** the mail service is unavailable, **When** email dispatch is attempted, **Then** the error is caught, logged, and other channels proceed normally (email failure is isolated)

---

### User Story 2 — User Notification Preferences (Priority: P1)

A logged-in user can view which notification types they are subscribed to and on which channels (inapp, email, push, SMS). They can opt out of specific channel/type combinations. The system respects these preferences before dispatching.

**Why this priority**: The `tbl_notification_preferences` table already exists but is never read. This is a data-model-level promise to users that has not been kept. Respecting preferences is foundational to user trust.

**Independent Test**: User opts out of `email` for `role.assigned` type. Assign a role to that user. Verify no email is sent, but inapp notification still appears.

**Acceptance Scenarios**:

1. **Given** user has not set any preferences, **When** the system dispatches a notification, **Then** all channels requested by the event are used (default-allow)
2. **Given** user has disabled `email` channel for `role.assigned`, **When** a role is assigned to that user, **Then** the email channel is skipped and inapp notification still appears
3. **Given** user disables all channels for a notification type, **When** that event fires, **Then** no notification is created for that user for that type
4. **Given** user re-enables a channel, **When** the next event fires, **Then** the channel is used again

---

### User Story 3 — Firebase Push Notifications (Priority: P2)

A user who has granted push notification permission on their device registers their device token with the system. When events are dispatched with `channels: ['push']`, the system delivers a native push notification to the user's registered device(s) via Firebase Cloud Messaging (FCM).

**Why this priority**: Push is the highest-engagement delivery channel for mobile and PWA users. It requires device token management (a new sub-system) and FCM integration.

**Independent Test**: Register a device token, trigger an event dispatching to push channel, verify FCM delivery receipt is returned without error.

**Acceptance Scenarios**:

1. **Given** user has registered a device token, **When** a notification is dispatched with `channels: ['push']`, **Then** a push notification appears on the registered device within 5 seconds
2. **Given** user has multiple devices registered, **When** a push notification is dispatched, **Then** all registered devices receive the notification
3. **Given** a device token is expired or invalid, **When** FCM returns a token error, **Then** the expired token is automatically removed from the database and the error is logged (not surfaced to the caller)
4. **Given** user has no registered device tokens, **When** push channel is requested, **Then** the push handler skips gracefully without error

---

### User Story 4 — SMS Channel via Provider (Priority: P2)

A user with a verified mobile phone number on their profile can receive SMS notifications for important events (e.g., security alerts, role changes). The system delivers these via a configured SMS provider.

**Why this priority**: SMS is a fallback channel when push is not available and provides an out-of-band delivery path. Phone number lookup mirrors the email channel fix pattern.

**Independent Test**: Trigger an event with `channels: ['sms']`, verify the SMS is received at the user's registered phone number.

**Acceptance Scenarios**:

1. **Given** user has a verified phone number, **When** an event dispatches with `channels: ['sms']`, **Then** an SMS is delivered to that number within 60 seconds
2. **Given** user has no phone number on file, **When** SMS channel is requested, **Then** the handler skips gracefully and logs a warning
3. **Given** the SMS provider is unavailable, **When** SMS dispatch is attempted, **Then** the error is caught, logged, and delivery to other channels proceeds

---

### User Story 5 — Notification Deduplication (Priority: P2)

When the same event fires multiple times in a short window (e.g., due to retry, concurrent requests, or cron overlap), the user receives only one notification — not duplicates in their inbox.

**Why this priority**: Without deduplication, any retry or concurrent trigger creates notification spam and inflates unread counts, degrading trust.

**Independent Test**: Call the same dispatch with identical `type + userId + deduplicationKey` twice within 60 seconds, verify only one notification record exists.

**Acceptance Scenarios**:

1. **Given** an inapp notification with `deduplicationKey = "event-abc-day_of"` for user X was created within the last 24 hours, **When** the same dispatch is called again for the inapp channel, **Then** no duplicate inapp record is created
2. **Given** the inapp channel succeeded but email failed on the first dispatch, **When** the same dispatch is retried, **Then** only the email channel is retried — the inapp channel is skipped (already exists); no duplicate inapp record appears
3. **Given** the deduplication window has expired, **When** the same event fires, **Then** a new notification is created normally for all channels
4. **Given** two different users receive the same deduplication key and type, **When** both events fire, **Then** both users receive their notification (deduplication is per-user, not global)

---

### User Story 6 — Broadcast Notifications (Priority: P3)

An administrator can send a notification to all users of the system, or to all users with a specific role, from the admin panel. The broadcast creates individual notification records per recipient and delivers via the background queue.

**Why this priority**: Useful for system announcements. Low user impact if deferred.

**Independent Test**: Admin sends broadcast to role `SUPER_ADMIN` with `channels: ['inapp']`. Verify all SUPER_ADMIN users have a new inapp notification.

**Acceptance Scenarios**:

1. **Given** admin sends broadcast to all users, **When** the broadcast completes, **Then** every active user has a new notification in their inbox
2. **Given** admin sends broadcast to role `EDITOR`, **When** the broadcast completes, **Then** only users with EDITOR role receive the notification
3. **Given** broadcast targets 5,000 users, **When** dispatched, **Then** processing is queued and does not block the HTTP response (returns a job ID for tracking)

---

### User Story 7 — Notification Cleanup (Priority: P3)

Read notifications older than a configurable threshold (default: 90 days) are automatically deleted by a scheduled job, keeping `tbl_notifications` table size bounded.

**Why this priority**: Prevents unbounded table growth. Low urgency until volume is significant, but important to spec before the system reaches production.

**Independent Test**: Create notifications dated 91 days ago, run the cleanup job manually, verify those records are deleted and newer ones are retained.

**Acceptance Scenarios**:

1. **Given** a notification is older than 90 days and has been read, **When** the cleanup job runs, **Then** that notification is deleted
2. **Given** a notification is unread and older than 90 days, **When** the cleanup job runs, **Then** that notification is also deleted (age takes priority over read status)
3. **Given** retention period is configurable in system settings, **When** admin changes it to 30 days, **Then** the next cleanup run uses the new threshold

---

### Edge Cases

- What happens when a user account is deleted? → All their notifications are cleaned up logically by the user deletion pipeline (P34)
- What happens when FCM is rate-limited? → Implement exponential backoff retry, not immediate failure
- What happens when SMS body exceeds 160 characters? → Split into multiple SMS segments or truncate with ellipsis (provider-dependent)
- What happens when a broadcast fires and the user count changes mid-run? → Snapshot user list at broadcast start; new users who joined during run are not included
- What happens when notification preferences are missing for a type? → Default to all requested channels allowed (permissive default)
- What happens when `sentAt` is not set? → All channel handlers must set `sentAt` to the delivery request timestamp upon successful send attempt

---

## Requirements *(mandatory)*

### Functional Requirements

**Email Channel Fix (corrects existing bug)**
- **FR-001**: The email channel handler MUST resolve the recipient's email address by looking up the `User` record for `dto.userId` before sending — it MUST NOT use `dto.userId` as the address

**User Preferences**
- **FR-002**: The `dispatch()` function MUST query `tbl_notification_preferences` before sending on each channel; if a user has explicitly disabled a `(channel, type)` combination, that channel MUST be skipped
- **FR-003**: Users MUST be able to retrieve their current notification preferences via a read endpoint
- **FR-004**: Users MUST be able to update their notification preferences (enable or disable per channel per type)
- **FR-005**: If no preference row exists for a `(userId, channel, type)` combination, the system MUST default to **enabled**

**Firebase Push Channel**
- **FR-006**: Users MUST be able to register one or more FCM device tokens via an authenticated API endpoint
- **FR-007**: Users MUST be able to deregister a specific device token (on logout or app uninstall)
- **FR-008**: The push channel handler MUST send to all registered device tokens for the user via Firebase Cloud Messaging
- **FR-009**: If FCM returns a token-invalid or token-not-registered error, the system MUST automatically delete that token from storage
- **FR-010**: The push handler MUST NOT error or crash if the user has no registered tokens

**SMS Channel**
- **FR-011**: The SMS channel handler MUST resolve the recipient's phone number from the `User` record before sending
- **FR-012**: If the user has no verified phone number, the SMS handler MUST skip gracefully with a warning log
- **FR-013**: SMS delivery MUST use a configurable provider; provider credentials MUST be stored in system settings (`tbl_settings`), not hardcoded or in environment variables
- **FR-013a**: If SMS delivery fails (provider timeout, transient error, rate limit), the system MUST enqueue a retry job via BullMQ with exponential backoff, up to 3 total attempts; permanent failures (invalid number, provider rejection) MUST NOT retry

**`sentAt` Tracking**
- **FR-014**: For every channel handler that successfully initiates delivery (email queued, FCM request made, SMS sent), the `sentAt` field on the `tbl_notifications` row MUST be updated to the delivery timestamp

**Deduplication**
- **FR-015**: The `dispatch()` function MUST support an optional `deduplicationKey` string in the DTO; when provided, deduplication is checked **per channel** — a channel is skipped only if a notification record with the same `(userId, type, deduplicationKey, channel)` already exists within the configured deduplication window (default: 24 hours, configurable via `notification.dedup_window_hours` in `tbl_settings`). This allows partial-failure retries: if one channel failed on a prior attempt, a retry can still create the missing channel record without duplicating channels that succeeded

**Broadcast Notifications**
- **FR-016**: Users with `notification.manage` permission MUST be able to create a broadcast specifying: target scope (all active users | users with a specific role), title, body, and channels
- **FR-017**: Broadcast delivery MUST be processed asynchronously via the background job queue — the HTTP response returns a job reference ID, not the completed result
- **FR-017a**: The broadcast job status endpoint MUST expose: status (pending / running / done / failed), total recipient count, and completion timestamp; real-time per-row progress is out of scope
- **FR-018**: The broadcast job MUST respect user notification preferences (users who opted out of a channel for that type are skipped)

**Notification Cleanup**
- **FR-019**: A scheduled job MUST delete notifications older than the configured retention period (default: 90 days, key: `notification.retention_days` in `tbl_settings`)
- **FR-020**: The cleanup job MUST log execution results (rows deleted, duration) in the job execution log table

**SSE Connection Safety**
- **FR-021**: The SSE manager MUST implement a server-side heartbeat timeout: if no data has been written to a connection in 90 seconds (3 missed heartbeats), the connection MUST be proactively closed and removed from the connection map

### Key Entities

- **Notification**: A single delivered message to one user on one channel — immutable after creation; only `readAt` and `sentAt` are mutable
- **NotificationPreference**: A user's opt-in/opt-out setting for a specific (channel, type) combination — defaults to enabled when row is absent
- **DeviceToken** *(new)*: Stores an FCM registration token for a user — multiple tokens per user allowed (multi-device support); registration is an **upsert** on `(userId, token)` — if the same token is submitted again, its metadata (platform, updatedAt) is refreshed and no duplicate row is created
- **NotificationDispatchDto** *(updated)*: Adds optional `deduplicationKey: string` field to the existing shape

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Email notifications reach the user's real email address within 30 seconds of the triggering event, with ≥ 95% delivery success rate (measured by absence of SMTP errors in logs)
- **SC-002**: Push notifications appear on registered devices within 5 seconds of dispatch for users with active FCM tokens
- **SC-003**: SMS messages are delivered within 60 seconds of the triggering event for users with verified phone numbers
- **SC-004**: A user who opts out of a channel for a notification type receives zero notifications on that channel for that type in all subsequent events
- **SC-005**: Zero duplicate notifications exist for the same `(userId, type, deduplicationKey, channel)` within the configured deduplication window — verifiable by DB count query per channel
- **SC-006**: Broadcast to 1,000 users: HTTP response returns job ID within 2 seconds; all users notified within 5 minutes
- **SC-007**: The cleanup job removes 100% of notifications older than the retention threshold on each scheduled run
- **SC-008**: Channel handler failures (email bounce, FCM error, SMS provider timeout) do not prevent delivery to other channels in the same dispatch call

---

## Assumptions

- The existing `tbl_notification_preferences` schema (userId, channel, type, enabled, unique on userId+channel+type) requires no migration — only code to read and write it
- Firebase/FCM credentials are stored as a **single JSON blob** in `tbl_settings` under the key `push.fcm_service_account`; this mirrors the format Firebase distributes service accounts and avoids key sprawl; the push channel reads this key at startup (cached) and on settings-change events
- SMS provider for v1 is Twilio; the `ChannelHandler` interface remains unchanged so the provider can be swapped by replacing the implementation class
- A `phone` field on the User model either already exists or will be added as part of user profile enhancement; this spec does not own that migration
- The existing background job queue (spec 009 — BullMQ) is used for broadcast job processing
- "Active users" for broadcast scope means users with `status = 'active'` at the time the broadcast job begins
- Device token deregistration happens explicitly (user logout API call) and implicitly (FCM returns invalid-token error); no expiry TTL is required
- Mobile/PWA client integration with FCM (requesting permission, obtaining tokens) is out of scope — only the server-side FCM dispatch is in scope for this spec
- Notification `type` values remain free-form strings; no central type registry is required
- The deduplication check uses a DB query with a time-window filter; Redis-based atomic locking is not required for v1

---

## Clarifications

### Session 2026-07-06

- Q: When a user registers a device token that already exists in the database, what should the system do? → A: Upsert — refresh metadata (platform, updatedAt) on the existing row; no duplicate rows created
- Q: When an SMS delivery attempt fails, how should the system handle retries? → A: Queue retry via BullMQ background job, up to 3 attempts with exponential backoff; permanent failures (invalid number, provider rejection) do not retry
- Q: Should deduplication block the whole dispatch or only per-channel records? → A: Per-channel record — dedup key is (userId, type, deduplicationKey, channel); allows partial-failure retry without duplicating successful channels
- Q: What level of progress visibility should the broadcast job expose? → A: Completion state only — status (pending/running/done/failed) + total recipient count + completion timestamp; no real-time row-count progress
- Q: How should FCM service account credentials be stored in tbl_settings? → A: Single JSON blob under key `push.fcm_service_account`; cached at startup and refreshed on settings-change events
