# Feature Specification: Backend Stability Fixes

**Feature Branch**: `006-backend-stability-fixes`

**Created**: 2026-06-25

**Status**: Draft

**Input**: Engineering audit of backend codebase — 2 critical, 3 high, 6 medium issues found

## Context

A full engineering audit of the Node.js/TypeScript backend (modular monolith) identified 11 issues across event handling, race conditions, cache coherence, type safety, and security flow. This specification defines the remediation work required to make the backend production-stable.

---

## User Scenarios & Testing

### User Story 1 — Critical Reliability: Silent Failures Eliminated (Priority: P1)

Developers and operators can trust that the system either processes events correctly or fails loudly — no more silent failures where listeners silently don't fire.

**Why this priority**: C1 (missing auth listener registration) means email verification welcome emails are never sent — users experience broken onboarding with no visible error. C2 (req.user! assertions) means any mis-wired route crashes the server instead of returning a clean 401.

**Independent Test**: After fix, trigger email verification flow → welcome email job is enqueued (confirm via BullMQ dashboard or log). Remove authMiddleware from a test route → server returns 401 instead of 500.

**Acceptance Scenarios**:

1. **Given** a user verifies their email, **When** the `email.verified` event fires, **Then** the auth listener handles it and queues the welcome email job within 1 second
2. **Given** a request reaches a protected controller without auth token, **When** `req.user` is accessed, **Then** the server returns HTTP 401 — not a 500 crash
3. **Given** any event listener throws an error, **When** the error propagates, **Then** it is caught, logged with context, and does NOT crash the server process

---

### User Story 2 — Race Condition: Duplicate User Prevention (Priority: P1)

Two concurrent registration requests with the same email result in exactly one account being created, and the second request receives a clear conflict error — not a 500 internal server error.

**Why this priority**: H1 race condition on `adminCreateUser` causes unhandled DB constraint errors that expose internal stack traces to API consumers.

**Independent Test**: Send 50 concurrent POST requests with the same email → exactly 1 account created, all others return HTTP 409 Conflict with no 500 errors in logs.

**Acceptance Scenarios**:

1. **Given** two simultaneous registration requests with identical email, **When** both reach the create step, **Then** one succeeds (201) and the other receives 409 Conflict with `EMAIL_ALREADY_EXISTS` error code
2. **Given** any unique constraint violation from the database, **When** it occurs during user creation, **Then** the system translates it to a 409 response — never a 500

---

### User Story 3 — Cache Coherence: Settings Always Consistent (Priority: P2)

Any part of the backend that reads a setting always reads from the same cache layer — there are no split-brain scenarios where two modules see different values for the same key.

**Why this priority**: H2 (storage.factory bypassing settings cache) means storage configuration changes may be picked up by settings module but not by storage factory, causing inconsistent adapter behavior.

**Independent Test**: Update a storage setting via API → verify both `GET /api/v1/settings/storage.provider` and the next file upload operation use the same updated value.

**Acceptance Scenarios**:

1. **Given** a settings key is updated, **When** any module reads that key within 5 minutes, **Then** all modules read the same cached value (or the same fresh DB value after TTL expiry)
2. **Given** the settings cache is invalidated, **When** storage factory resolves an adapter, **Then** it reads from the same cache as the settings repository

---

### User Story 4 — Security: Password Reset Flow Hardened (Priority: P2)

Only users with verified email addresses can request a password reset, preventing unverified accounts from exploiting the reset flow.

**Why this priority**: M5 — unverified users receiving reset links violates the intended security model where email ownership must be proven before account recovery.

**Independent Test**: Create user, do NOT verify email → call `POST /auth/forgot-password` → system returns 202 (same as verified, to prevent enumeration) but no reset email is sent and no reset token is created in DB.

**Acceptance Scenarios**:

1. **Given** a user with unverified email requests password reset, **When** the request is processed, **Then** no reset token is created and no email is sent (response is still 202 to prevent enumeration)
2. **Given** a user with verified email requests password reset, **When** the request is processed, **Then** a reset token is created and email is sent as before

---

### User Story 5 — Resilience: Folder Depth Protection (Priority: P3)

File upload and folder operations cannot hang indefinitely due to corrupted or circular folder hierarchy data in the database.

**Why this priority**: M3 — a single corrupted row could cause a request to hang forever, blocking a worker thread.

**Independent Test**: Insert a circular folder reference directly in DB (folder A.parentId = B, B.parentId = A) → attempt to read folder depth → request returns 400 error within 1 second instead of hanging.

**Acceptance Scenarios**:

1. **Given** a folder hierarchy with circular reference in DB, **When** any operation reads folder depth, **Then** the system returns an error within 100ms — not a hanging request
2. **Given** a folder hierarchy deeper than 50 levels, **When** depth is calculated, **Then** the system caps at the limit and returns an appropriate error

---

### Edge Cases

- What if event bus emits an event before listeners are registered? (startup ordering)
- What if two settings updates race and both try to invalidate cache simultaneously?
- What if `req.user` is present but malformed (missing `sub` field)?
- What if a new module is added and forgets to register listeners — how do we prevent this pattern?

---

## Requirements

### Functional Requirements

- **FR-001**: System MUST register all event listeners at startup before serving requests
- **FR-002**: System MUST NOT crash when an event listener throws an error — errors must be caught and logged
- **FR-003**: Authenticated controllers MUST return HTTP 401 when user identity is missing — not 500
- **FR-004**: Concurrent user creation with duplicate email MUST return HTTP 409 — not 500
- **FR-005**: All modules that read settings MUST go through the same caching layer
- **FR-006**: Password reset tokens MUST NOT be created for unverified email accounts
- **FR-007**: Folder depth calculation MUST have a maximum iteration limit (≤ 50)
- **FR-008**: All event listener errors MUST be logged with module context before being suppressed
- **FR-009**: Audit log failures MUST be logged at WARN level with sufficient context to diagnose

### Key Entities

- **Event Listener Registry**: Ordered list of listener registrations that must complete before server accepts requests
- **Authenticated Request**: Express request with validated, typed user identity (not nullable)
- **Settings Cache**: Single shared cache layer used by all modules reading configuration

---

## Success Criteria

### Measurable Outcomes

- **SC-001**: Zero unhandled promise rejections in server logs during normal operation
- **SC-002**: 100% of concurrent duplicate email registrations return 409 — zero 500 errors in load test (50 concurrent requests, same email)
- **SC-003**: All settings reads across all modules return consistent values within the same cache TTL window
- **SC-004**: Password reset email delivery rate drops to 0% for unverified accounts (was: uncontrolled)
- **SC-005**: No folder depth query takes longer than 200ms regardless of data corruption
- **SC-006**: All event listeners (auth, user, notification) are registered and fire within 100ms of the triggering event

---

## Assumptions

- Existing event bus (`mitt-event-bus`) is retained — no replacement needed
- TypeScript Express augmentation (`req.user` type) already exists or can be added to `types/express/index.d.ts`
- Settings cache TTL (300s) is acceptable — no change to TTL required
- Prisma `P2002` (unique constraint violation) error code is stable across versions
- All fixes are backward-compatible — no API contract changes
- Medium issues (M1 lazy require, M4 stale oldValue, M6 any types) are tracked but deferred to a separate refactor spec to keep this scope tight
