# Research: Multi-Channel Notification Enhancements

## Decision 1 — Firebase Admin SDK for Push

**Decision**: Use `firebase-admin` npm package (official Google SDK).

**Rationale**: Single-import SDK that handles FCM HTTP v1 API, token management, and credential caching. `sendEachForMulticast()` batches up to 500 tokens in one call and returns per-token success/failure so invalid tokens can be identified and removed.

**Key API**:
```ts
import * as admin from 'firebase-admin';
const app = admin.initializeApp({ credential: admin.credential.cert(serviceAccountJson) });
const result = await admin.messaging(app).sendEachForMulticast({
  tokens: ['token1', 'token2'],
  notification: { title, body },
  data: { type, payload: JSON.stringify(payload) },
});
// result.responses[i].error?.code === 'messaging/registration-token-not-registered' → delete token
```

**Singleton concern**: `firebase-admin` must be initialized once and reused. Initialization reads `push.fcm_service_account` from `tbl_settings` via `getSetting()` at app startup. A module-level singleton (`let app: admin.App | null = null`) guards against double-init.

**Alternatives considered**:
- Raw FCM HTTP v1 REST: same result but requires manual OAuth2 token refresh — more code for same outcome
- `fcm-node` (unofficial): unmaintained, no longer recommended

---

## Decision 2 — Twilio for SMS

**Decision**: Use `twilio` npm package for SMS delivery.

**Rationale**: Most widely deployed SMS provider. Node.js SDK is official and actively maintained. Twilio error codes are well-documented; permanent errors (21211 invalid number, 21610 unsubscribed) can be distinguished from transient ones.

**Key API**:
```ts
import Twilio from 'twilio';
const client = new Twilio(accountSid, authToken);
await client.messages.create({ body: text, from: fromNumber, to: toNumber });
```

**Retry classification**:
- Permanent (no retry): code 21211 (invalid number), 21610 (blacklisted), 21614 (not a mobile number)
- Transient (retry up to 3x): HTTP 429, 500, network timeout

**Alternatives considered**:
- AWS SNS: additional AWS dependency; credential management more complex
- Vonage/Nexmo: comparable but less common in Node.js ecosystem

---

## Decision 3 — BullMQ Retry for SMS

**Decision**: Wrap SMS delivery in a BullMQ job when a transient error occurs; use the existing `jobDispatcher.enqueue()` from spec 009.

**Rationale**: Constitution P7 decision tree: "External call, can timeout/fail → use Queue." This matches the pattern for email. The notification channel handler enqueues a retry job on transient failure rather than throwing synchronously.

**Job payload**:
```json
{ "notificationId": "uuid", "to": "+84xxx", "text": "...", "attempt": 1 }
```

**Max attempts**: 3 (configurable via BullMQ `defaultJobOptions`). Exponential backoff: 1s, 2s, 4s.

---

## Decision 4 — Deduplication via Prisma Query

**Decision**: DB-level check using `prisma.notification.findFirst({ where: { userId, type, deduplicationKey, channel, createdAt: { gte: windowStart } } })` before each `create`.

**Rationale**: Per the clarification session, dedup is per-channel-record. A `findFirst` before create is sufficient for v1 volume. The deduplication key is stored in a new nullable `deduplication_key` column on `tbl_notifications`.

**Race condition**: Two concurrent dispatches with the same key could both pass the `findFirst` check and both create rows. This is acceptable for v1 (extremely rare in practice; a DB unique constraint could be added later if needed). Redis-based atomic locking is deferred.

---

## Decision 5 — FCM Credential Storage and Caching

**Decision**: Store full service account JSON as a single `TEXT` value in `tbl_settings` under key `push.fcm_service_account`. Parse and initialize `firebase-admin` at app startup; re-initialize on `setting.updated` event for that key.

**Rationale**: One setting key, mirrors Firebase's own distribution format, no key sprawl. The `setting.updated` event already exists in `domain-events.ts` — the push channel listener can subscribe to it and reinitialize the FCM app when `push.fcm_service_account` changes.

**Caching**: The `firebase-admin` app instance is a module-level singleton. Re-initialization replaces it atomically.

---

## Decision 6 — DeviceToken Uniqueness

**Decision**: `token` string is **globally unique** (FCM guarantees token global uniqueness). Registration is an upsert on `token`: update `userId`, `platform`, `deviceId`, `updatedAt` if the token already exists.

**Edge case**: Same token transferred to a different user (e.g., shared device factory reset). The upsert re-associates the token to the new user — the previous user loses push delivery to that device, which is correct behavior.

---

## Decision 7 — User Contact Info Access (P2 Compliance)

**Decision**: Add `getUserContactInfo(userId: string): Promise<{ email: string; phone: string | null }>` to `modules/user/index.ts`. Email and SMS channel handlers import via `modules/user` barrel — never access `User` table directly.

**Rationale**: P2 mandates cross-module access only via `index.ts` barrel. The email channel currently violates P2 by using `dto.userId` as an email address (a bug). This function resolves both the bug and the P2 violation in one change.

---

## Decision 8 — Broadcast Job Architecture

**Decision**: Broadcast creates a `tbl_broadcast_notifications` record (new table), enqueues a BullMQ job with the broadcast ID, and the job fan-fans out by processing users in batches of 100.

**Status tracking**: The broadcast record holds `status` (pending/running/done/failed), `recipientCount`, `sentCount`, `startedAt`, `completedAt`. The `GET /api/v1/notifications/broadcast/:id` endpoint reads this record — no polling of BullMQ internals needed.

---

## Decision 9 — SSE Heartbeat Timeout

**Decision**: `SseManager.push()` tracks `lastWriteAt` per connection. A module-level `setInterval` (every 30s) scans all connections; any connection with `lastWriteAt` older than 90 seconds is proactively closed and removed.

**Rationale**: Current implementation only closes on `req.on('close')`. If the browser dies without sending a TCP FIN (mobile network switch, long tunnel), the connection lingers in the Map forever. This fix bounds maximum stale connections to (90s / 25s heartbeat interval) = ~3.6 heartbeat cycles.

---

## Decision 10 — Permissions

**New permission**: `notification.manage` — required for broadcast creation and broadcast status queries. To be seeded alongside existing `notification.view`.

**No new permission for device tokens**: Device token registration/deregistration is self-service (authenticated user manages their own tokens) — no additional permission gate beyond `authMiddleware`.
