# Feature Specification: Node.js Modular Base Codebase

**Feature Branch**: `001-nodejs-modular-base`

**Created**: 2026-06-16

**Status**: Draft

**Input**: User description: "Tôi cần build codebase cho ngôn ngữ nodejs, kiến trúc thiết kế là modular dạng mô đun, tôi muốn có các module hầu hết các application đều cần có và phải làm như modular auth, profile, role, setting, storage, multi language, auditlog, permission phần quyền, user. Và tạo các common, và thư mục structure dự án."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Developer Bootstraps a New Project (Priority: P1)

A developer joins a new project and needs a production-ready Node.js backend skeleton. They clone the repository, copy `.env.example`, run a single compose command, and the full stack (app, database, cache) starts. They then run database migrations and seeding to get default roles, permissions, and an admin user. Within minutes, the backend is running with auth, RBAC, and user management endpoints fully functional.

**Why this priority**: Without a working foundation (project skeleton + authentication + RBAC), no other business module can be developed. This is the prerequisite for all other stories.

**Independent Test**: Can be tested by cloning the repo, running one setup command, then calling `POST /api/v1/auth/register` and `POST /api/v1/auth/login` and getting back a valid token — before any other business feature is built.

**Acceptance Scenarios**:

1. **Given** an empty project directory, **When** the developer runs the setup command sequence, **Then** the app starts and responds to `GET /api/v1/health` with status 200 within 5 minutes of setup.
2. **Given** the app is running, **When** migrations and seeds are executed, **Then** the system has default roles (SUPER_ADMIN, ADMIN, USER) and all built-in permissions seeded.
3. **Given** seeded data, **When** a developer calls `POST /api/v1/auth/register` with valid credentials, **Then** a new account is created and a verification email is queued.

---

### User Story 2 — End User Registers, Logs In, and Manages Their Profile (Priority: P1)

A new user signs up with their email and password. They receive a verification email and confirm their account. They log in, receive an access token and refresh token. They can view and update their profile, change their password, upload an avatar, and see all active sessions from their devices. When finished, they can log out of one device or all devices at once.

**Why this priority**: Authentication and self-service profile management are core requirements for any user-facing application. All downstream features depend on a logged-in user identity.

**Independent Test**: Fully testable by exercising the auth + user profile endpoints: register → verify email → login → update profile → change password → logout. Delivers a complete user lifecycle with no other features needed.

**Acceptance Scenarios**:

1. **Given** an unregistered email, **When** the user submits valid registration data, **Then** the account is created and an email verification link is sent within 30 seconds.
2. **Given** a registered but unverified account, **When** the user clicks the verification link, **Then** the account becomes active.
3. **Given** a verified account, **When** the user logs in with correct credentials, **Then** they receive an access token (15-minute lifetime) and a refresh token (7-day lifetime).
4. **Given** an expired access token, **When** the user presents their refresh token, **Then** a new token pair is issued and the old refresh token is invalidated.
5. **Given** a logged-in user, **When** they update their profile fields, **Then** changes are persisted and reflected in subsequent GET requests.
6. **Given** multiple active sessions, **When** the user calls logout-all, **Then** all sessions are revoked and subsequent requests with old tokens are rejected.

---

### User Story 3 — Admin Manages Roles and Permissions (Priority: P2)

An administrator creates new roles, assigns permissions to those roles, and assigns roles to users. When a user's role permissions change, the change takes effect within one token refresh cycle (at most 15 minutes). The admin can view all permissions grouped by module and see which roles have which permissions.

**Why this priority**: The RBAC system controls what every user can do. Without it, all protected endpoints are inaccessible, making the system unusable for multi-user scenarios.

**Independent Test**: Testable independently by creating a role, assigning permissions, assigning the role to a user, logging in as that user, and verifying that protected endpoints are accessible or rejected based on the assigned permissions.

**Acceptance Scenarios**:

1. **Given** no custom roles, **When** the admin creates a role and assigns permissions to it, **Then** the role appears in the system with the correct permissions.
2. **Given** a user with an assigned role, **When** the user authenticates, **Then** their access token contains the flattened list of permissions from all their roles.
3. **Given** a permission-protected endpoint, **When** a user without the required permission calls it, **Then** the system returns 403 Forbidden.
4. **Given** a permission-protected endpoint, **When** a user with the required permission calls it, **Then** the system allows the request through.

---

### User Story 4 — Admin Configures Application Settings at Runtime (Priority: P2)

An administrator updates dynamic settings (such as SMTP configuration, feature flags, business rules, or UI labels) through an admin endpoint without redeploying the application. Updated settings take effect within 5 minutes across all running instances.

**Why this priority**: Dynamic settings decouple operational configuration from code deployments. Without this, every config change requires a developer and a deploy pipeline.

**Independent Test**: Testable by setting a value via `PATCH /api/v1/settings/:key`, then reading it back via `GET /api/v1/settings/public` and verifying the updated value is returned.

**Acceptance Scenarios**:

1. **Given** an existing setting, **When** the admin updates the value, **Then** subsequent reads return the new value within the cache TTL window (max 5 minutes).
2. **Given** a public setting, **When** an unauthenticated request calls `GET /api/v1/settings/public`, **Then** the public settings are returned without requiring a token.
3. **Given** a private setting, **When** a non-admin user tries to read or write it, **Then** the system returns 403 Forbidden.

---

### User Story 5 — User Uploads a File and Retrieves It (Priority: P3)

An authenticated user uploads a file (image or document) through the API. The file is stored in the configured storage backend (local for development, cloud for production). The user receives a file ID and a URL to access the file. The file can later be retrieved using the file ID.

**Why this priority**: File storage is a shared infrastructure component used by profile avatars, document attachments, and exports. It must exist before dependent features (avatar upload, PDF export) can be built.

**Independent Test**: Testable independently by calling `POST /api/v1/files/upload` with a valid file, receiving the file ID and URL, then calling `GET /api/v1/files/:id` and receiving the file.

**Acceptance Scenarios**:

1. **Given** a valid image file under 10MB, **When** an authenticated user uploads it, **Then** they receive a file ID and accessible URL within 3 seconds.
2. **Given** an oversized or disallowed file type, **When** a user attempts to upload it, **Then** the system returns 422 with a clear error describing the constraint.
3. **Given** a file ID, **When** any authenticated user requests it, **Then** the file is returned correctly.

---

### User Story 6 — Application Serves Content in Multiple Languages (Priority: P3)

The application detects the user's preferred language from their request header or saved preference, and all error messages and system responses are returned in that language. New language packs can be added without code changes.

**Why this priority**: Internationalization is a cross-cutting concern that is much harder to retrofit after the system is built. Starting with the i18n infrastructure ensures all modules can support multiple languages from the beginning.

**Independent Test**: Testable independently by sending requests with different `Accept-Language` headers and verifying that error messages and API responses use the correct language.

**Acceptance Scenarios**:

1. **Given** a request with `Accept-Language: vi`, **When** a validation error occurs, **Then** the error message is returned in Vietnamese.
2. **Given** a user with saved locale `en`, **When** they make an authenticated request, **Then** their saved preference overrides the Accept-Language header.
3. **Given** an unsupported language code, **When** a request uses it, **Then** the system falls back to the default language without error.

---

### User Story 7 — Audit Log Records Sensitive Operations (Priority: P3)

Every sensitive action (create, update, delete on critical entities; login attempts; permission changes) is automatically recorded with the actor, action, affected entity, before/after values, IP address, and timestamp. Auditors can query the log by user, entity, or date range.

**Why this priority**: Audit logging is a compliance requirement for security-sensitive data and is foundational for incident investigation. Building it in from the start prevents the need to retrofit later.

**Independent Test**: Testable by performing a sensitive operation (e.g., updating a user role) and then querying `GET /api/v1/audit-logs` to verify the record was created with correct metadata.

**Acceptance Scenarios**:

1. **Given** a protected resource, **When** an admin performs a create, update, or delete operation, **Then** an audit log entry is created capturing before/after state, actor ID, IP, and timestamp.
2. **Given** audit log records, **When** an authorized user queries by date range, **Then** only records within the range are returned, paginated.
3. **Given** a failed login attempt, **When** a user submits wrong credentials, **Then** the failed attempt is recorded in the audit log.

---

### Edge Cases

- What happens when a user's refresh token is stolen and both the legitimate user and attacker try to refresh? The system detects reuse of an already-rotated token and revokes all sessions for that user.
- What happens when a file upload starts but the storage backend is unavailable? The upload fails with a clear error; no partial file entry is created.
- What happens when a role is deleted that is currently assigned to users? The delete is blocked or all affected users are notified, depending on the configured policy (assumption: block if users are assigned).
- What happens when the same setting key is written concurrently by two admin sessions? Last-write-wins with optimistic locking; both requests complete without data corruption.
- What happens when a user's account is suspended mid-session? Their existing access tokens continue to work until they expire (max 15 min), then subsequent refresh attempts are rejected.
- What happens when an unsupported locale is set as user preference? Falls back to system default locale without error.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Authentication (auth module)

- **FR-001**: System MUST allow users to register with email and password.
- **FR-002**: System MUST send an email verification link upon registration.
- **FR-003**: System MUST reject login for unverified accounts and return an informative error.
- **FR-004**: System MUST issue a short-lived access token and a long-lived refresh token upon successful login.
- **FR-005**: System MUST rotate refresh tokens on every use; presenting a previously-used refresh token MUST trigger full session revocation for that user.
- **FR-006**: System MUST support logout from the current device and logout from all devices simultaneously.
- **FR-007**: System MUST support password reset via a time-limited email link.
- **FR-008**: System MUST support multi-device sessions; each device has its own independently revocable session.

#### User Profile (user module)

- **FR-009**: Authenticated users MUST be able to view and update their own profile (name, locale, timezone, avatar).
- **FR-010**: Users MUST be able to change their own password by providing the current password first.
- **FR-011**: Users MUST be able to view all their active sessions and revoke individual ones.
- **FR-012**: Avatar uploads MUST be routed through the file storage module.

#### Roles & Permissions / RBAC (rbac module)

- **FR-013**: System MUST enforce permission-based access control; code MUST check permissions, never role names directly.
- **FR-014**: Permissions MUST follow the naming convention `[module].[action]` or `[module].[action].[scope]`.
- **FR-015**: Roles MUST be manageable via admin API (create, update, delete, list); system roles (SUPER_ADMIN, ADMIN, USER) MUST NOT be deletable.
- **FR-016**: Permissions MUST be assigned to roles and roles MUST be assignable to users.
- **FR-017**: On login, the full list of permissions from all of the user's roles MUST be embedded in the access token.
- **FR-018**: System MUST seed default roles (SUPER_ADMIN, ADMIN, USER) and all module permissions on first deploy.

#### Dynamic Settings (settings module)

- **FR-019**: System MUST store runtime-configurable key/value settings in the database.
- **FR-020**: Settings MUST be readable and writable via API (admin-only for writes).
- **FR-021**: Public settings (e.g., app theme, available locales) MUST be accessible without authentication.
- **FR-022**: Settings MUST be cached and cache MUST be invalidated when a setting is updated.
- **FR-023**: Settings MUST support grouping for bulk retrieval by category.

#### File Storage (storage module)

- **FR-024**: System MUST provide a single upload endpoint that stores files via the configured storage backend.
- **FR-025**: Storage backend MUST be switchable between local filesystem, S3-compatible, and GCS without changing application code.
- **FR-026**: File metadata (ID, name, size, MIME type, uploader, created_at) MUST be persisted in the database.
- **FR-027**: System MUST enforce file size limits (max 10 MB) and allowed MIME type lists.

#### Multi-Language / i18n (i18n module)

- **FR-028**: System MUST detect preferred language from the `Accept-Language` request header.
- **FR-029**: Authenticated users' saved locale preference MUST override the header.
- **FR-030**: All system-generated messages (errors, notifications) MUST be translatable via locale files.
- **FR-031**: System MUST fall back to the default locale when a requested locale is not available.
- **FR-032**: Locale files MUST be served to the frontend via a dedicated endpoint.

#### Audit Log (audit module)

- **FR-033**: System MUST record every sensitive mutation (create, update, delete) on critical entities with: actor, action, entity type, entity ID, before-state, after-state, IP address, user agent, and timestamp.
- **FR-034**: Failed authentication attempts MUST be recorded in the audit log.
- **FR-035**: Audit log MUST be queryable by actor, entity type, entity ID, action, and date range with pagination.
- **FR-036**: Audit log records MUST be immutable — no update or delete operations are permitted on audit entries.

#### Common Infrastructure

- **FR-037**: System MUST expose a health check endpoint that reports the status of the app, database, and cache.
- **FR-038**: All protected endpoints MUST require a valid, non-revoked access token; public endpoints MUST be explicitly marked.
- **FR-039**: All request bodies and query parameters MUST be validated; invalid input MUST return 400 with field-level error details.
- **FR-040**: The system MUST apply rate limiting to public endpoints (at minimum authentication endpoints).
- **FR-041**: Background tasks (email sending, notifications) MUST be dispatched to a job queue and MUST NOT block request processing.
- **FR-042**: All error responses MUST follow a uniform structure with an error code, human-readable message, and correlation ID.

#### Social OAuth Login (auth module extension)

- **FR-043**: System MUST allow users to register and login via Google OAuth 2.0 without requiring a password.
- **FR-044**: System MUST allow users to register and login via Facebook OAuth 2.0 without requiring a password.
- **FR-045**: When a social login email matches an existing local account, the OAuth provider MUST be linked to that account — no duplicate user created.
- **FR-046**: After successful OAuth callback, the system MUST issue the same standard JWT TokenPair (access token + refresh token) used by email/password login — no OAuth token is ever exposed to the client.
- **FR-047**: OAuth state parameter MUST be validated via a short-lived signed cookie (30s TTL) to prevent CSRF — no server-side session required.
- **FR-048**: Users authenticated via OAuth MUST be subject to the same RBAC permission system as email/password users.
- **FR-049**: Failed OAuth logins (provider error, email unavailable) MUST redirect the frontend to `/login?error=oauth_failed` with no token issued.

### Key Entities

- **User**: Represents a registered account. Has identity (email, password hash), profile (name, avatar, locale, timezone), status (active, suspended, banned), and associations with roles.
- **Role**: A named collection of permissions. Has a unique code, name, and a system flag that prevents deletion of built-in roles.
- **Permission**: An atomic right to perform one action. Has a unique code (`module.action[.scope]`), module grouping, and description. Managed by developers via migrations/seeds.
- **Session (Refresh Token)**: Represents an active device session. Linked to a user, stores token hash, device info, IP, expiry, and revocation status.
- **OAuthProvider**: Links a user account to an external OAuth identity. Stores provider name (`google` | `facebook`), provider-issued user ID, and token metadata. A user may have multiple providers linked. Unique per (provider, providerId) pair.
- **Setting**: A dynamic configuration entry. Has a key, JSON value, type, group, public flag, and audit metadata.
- **File**: Metadata record for an uploaded file. Stores file ID, original name, storage path/URL, MIME type, size, and uploader reference.
- **AuditLog**: Immutable record of a sensitive operation. Captures actor, action, entity, before/after snapshots, request context, and timestamp.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer with no prior knowledge of the project can have the full backend running locally in under 10 minutes from a fresh clone.
- **SC-002**: End-to-end authentication flow (register → verify email → login → refresh → logout) completes in under 3 seconds under normal conditions.
- **SC-003**: All protected endpoints return 401 for missing/invalid tokens and 403 for valid tokens lacking the required permission — no unauthorized data exposure.
- **SC-004**: Audit log records are created for 100% of sensitive mutations (no missed events).
- **SC-005**: A setting updated via the admin API is reflected in all API responses within 5 minutes (cache TTL boundary).
- **SC-006**: File uploads succeed for all allowed types under 10 MB and are rejected with a clear error for disallowed types or oversized files.
- **SC-007**: The system supports a minimum of 3 simultaneous locales and correctly applies user preference over header-based detection.
- **SC-008**: Backend unit test coverage on business logic (services) meets or exceeds 80%.
- **SC-009**: The RBAC system correctly enforces permissions such that removing a permission from a role takes effect within one token refresh cycle (at most 15 minutes).
- **SC-010**: Refresh token rotation correctly detects stolen token reuse (presenting a previously-rotated token) and revokes all sessions for the affected user.

---

## Clarifications

### Session 2026-06-16

- Q: How many concurrent users must the system support? → A: Medium scale — up to 500–1,000 concurrent users (standard SaaS MVP baseline).

## Assumptions

- The project is a single backend application (modular monolith); microservice extraction is a future concern and is out of scope for this base codebase.
- Frontend is out of scope for this specification; the backend must expose well-documented REST APIs that a future frontend can consume.
- Email delivery in development uses a local mail-catching tool (e.g., Mailhog/Mailpit); production SMTP is configured via dynamic settings.
- The initial deployment targets a Docker Compose environment for local development; cloud deployment configuration (Kubernetes, ECS) is out of scope for this iteration.
- File storage defaults to local filesystem in development and is switchable to S3-compatible storage via environment configuration without code changes.
- The system ships with three built-in roles (SUPER_ADMIN, ADMIN, USER); additional roles are created via the admin API by authorized users.
- All built-in module permissions are seeded automatically on first deploy; no manual permission creation is needed for the base modules.
- Multi-language support starts with English (`en`) and Vietnamese (`vi`) as the two initial locales; adding further languages requires only a new locale file, not code changes.
- Users cannot self-service delete their accounts in this base version; account lifecycle management (deactivation, deletion) is handled by admins.
- Notification channels (email, in-app, push, SMS) are architecturally wired but only email is fully implemented in this base version; other channels are stubbed for future integration.
