# Feature Specification: User, Auth & Security Management

**Feature Branch**: `012-user-auth-2fa-security`

**Created**: 2026-07-06

**Status**: Active — Existing features implemented, 2FA + security settings pending

**Scope**: This spec documents the full User & Auth domain (retroactive coverage for what is already built) **plus** new security capabilities: Two-Factor Authentication (TOTP) and system-wide security policy settings.

---

## Clarifications

### Session 2026-07-06

- Q: Khi user có 2FA và đăng nhập bằng email/password, frontend nên gọi API như thế nào? → A: Two endpoints — `POST /auth/login` trả `{ mfaRequired: true, challengeToken }` nếu 2FA required; frontend gọi `POST /auth/2fa/verify` với `{ challengeToken, totpCode }` để nhận token pair đầy đủ.
- Q: Số lần submit TOTP sai tối đa trước khi challenge token bị vô hiệu hóa? → A: 5 attempts — sau 5 lần sai, challenge token bị invalidate và user phải đăng nhập lại từ đầu.
- Q: Cơ chế recovery khi user mất cả authenticator app lẫn backup codes? → A: Admin reset only — chỉ Admin có thể disable 2FA cho user sau khi xác minh danh tính. Không có email self-service recovery để tránh 2FA bị bypass qua email compromise.
- Q: Có cho phép user regenerate backup codes không, và yêu cầu gì? → A: Có — user có thể regenerate backup codes bất cứ lúc nào bằng cách xác nhận TOTP hiện tại; toàn bộ codes cũ bị hủy ngay lập tức.
- Q: Mức độ audit logging cho các sự kiện 2FA và security? → A: Full security events — log: 2FA enabled/disabled by user, backup code used, account lockout triggered, challenge token exhausted (5 failed attempts), admin force-disable 2FA, security settings changed.

---

## Context

The system already has a fully functional auth and user management module spanning across specs `001-nodejs-modular-base` and `005-social-login-oauth2`. This spec consolidates all user/auth/RBAC features into a single reference document and adds the next planned security upgrades: 2FA for end users and an admin-controlled security settings panel.

**Actors**:
- **End User** — a registered person using the product
- **Admin / Super Admin** — a privileged user managing users, roles, and system security settings

---

## User Scenarios & Testing

### User Story 1 — Registration & Email Verification (Priority: P1) ✅ IMPLEMENTED

An unregistered visitor creates an account with email and password. The system sends a verification email. The user clicks the link to verify their address before being allowed to log in.

**Why this priority**: Core entry-point for all authenticated functionality; without it, nothing else works.

**Independent Test**: Can be tested end-to-end: register → check email → verify link → login.

**Acceptance Scenarios**:

1. **Given** a visitor provides a valid email, strong password, first name and last name, **When** they submit registration, **Then** a new account is created, a verification email is dispatched, and the user is told to check their inbox.
2. **Given** a visitor provides an email already in use, **When** they submit registration, **Then** the system returns a "email already registered" error.
3. **Given** a user clicks the email verification link within 24 hours, **When** the system processes it, **Then** the account is marked verified and the user can log in.
4. **Given** a user clicks an expired or already-used verification link, **When** the system processes it, **Then** a clear error message is shown.

---

### User Story 2 — Email/Password Login & Token Management (Priority: P1) ✅ IMPLEMENTED

A verified user logs in with email and password. The system returns an access token and a refresh token. The user can refresh their session or log out from one or all devices.

**Why this priority**: All protected operations depend on a valid session.

**Independent Test**: Login → call authenticated endpoint → refresh → logout.

**Acceptance Scenarios**:

1. **Given** a verified, active user provides correct credentials, **When** they log in, **Then** they receive an access token, a refresh token, and their role permissions.
2. **Given** a user provides wrong credentials, **When** they log in, **Then** access is denied and failed-attempt count increases.
3. **Given** a user presents a valid refresh token, **When** they request a new token pair, **Then** they receive fresh tokens and the old refresh token is invalidated.
4. **Given** a refresh token is presented a second time (reuse detected), **When** the system processes it, **Then** all sessions for that user are immediately revoked.
5. **Given** an authenticated user requests logout, **When** the current device logs out, **Then** only that device's session is revoked.
6. **Given** an authenticated user requests logout-all, **When** confirmed, **Then** all active sessions across all devices are revoked.

---

### User Story 3 — Social Login via Google & Facebook (Priority: P2) ✅ IMPLEMENTED

A user authenticates through Google or Facebook. If no account exists, one is created automatically. The user receives the same token pair as a password-based login.

**Why this priority**: Reduces registration friction; important for conversion but not core functionality.

**Independent Test**: Initiate OAuth flow → callback with profile → receive tokens.

**Acceptance Scenarios**:

1. **Given** a user chooses Google login and grants consent, **When** the OAuth callback completes, **Then** an account is created (if new) or linked, and the user receives tokens.
2. **Given** an email from a social provider already has a password account, **When** the OAuth flow completes, **Then** the existing account is reused (no duplicate account).
3. **Given** an admin has disabled Google OAuth in system settings, **When** a user attempts Google login, **Then** the option is unavailable and a friendly message is shown.
4. **Given** a social-login-only account attempts password login, **When** they try, **Then** they receive a message directing them to use social login instead.

---

### User Story 4 — Password Recovery (Priority: P2) ✅ IMPLEMENTED

A user who forgot their password receives a one-time reset link by email. After setting a new password, all existing sessions are revoked.

**Why this priority**: Essential safety net preventing permanent account lockout.

**Independent Test**: Request reset → receive email → use link → set new password → verify old session revoked.

**Acceptance Scenarios**:

1. **Given** a user submits a registered, verified email for password reset, **When** the request is processed, **Then** a reset link valid for 60 minutes is emailed.
2. **Given** a user submits an unregistered email, **When** the request is processed, **Then** no email is sent but the response looks identical (to prevent email enumeration).
3. **Given** a user clicks a valid, unexpired reset link and sets a new password, **When** submitted, **Then** the password is changed and all active sessions are revoked.
4. **Given** a reset token is already used or expired, **When** someone tries to use it, **Then** an error is returned.

---

### User Story 5 — User Profile & Session Management (Priority: P2) ✅ IMPLEMENTED

An authenticated user can view and update their profile, change their password, and manage their active sessions (view all devices, revoke individual sessions).

**Why this priority**: Fundamental self-service capability expected by any modern application.

**Independent Test**: Log in → view profile → update name → change password → view sessions → revoke one session.

**Acceptance Scenarios**:

1. **Given** an authenticated user, **When** they request their profile, **Then** they see their name, email, locale, timezone, avatar, and verified status.
2. **Given** an authenticated user submits a profile update, **When** saved, **Then** first name, last name, display name, locale, and timezone are updated.
3. **Given** an authenticated user provides their correct current password, **When** they submit a new password, **Then** the password is changed and they remain logged in.
4. **Given** an authenticated user views their sessions, **When** listed, **Then** they see each active device with IP address and device info.
5. **Given** an authenticated user selects a specific session to revoke, **When** confirmed, **Then** that device's refresh token is invalidated.

---

### User Story 6 — Admin: User Management (Priority: P2) ✅ IMPLEMENTED

An admin can browse all users, create new users directly, update user details or roles, change account status (active/suspended/banned), and soft-delete users. Admins can also export the user list to Excel.

**Why this priority**: Operational requirement for managing the user base.

**Independent Test**: Admin logs in → lists users → creates a user → updates status → assigns a role → exports.

**Acceptance Scenarios**:

1. **Given** an admin with `user.view.all` permission, **When** they list users, **Then** they get a paginated, searchable list with status filters.
2. **Given** an admin with `user.create` permission, **When** they create a user with valid data, **Then** the account is created and role assignments can be included.
3. **Given** an admin with `user.update.all` permission, **When** they change a user's status to `suspended`, **Then** that user can no longer log in.
4. **Given** an admin with `user.delete` permission, **When** they delete a user, **Then** the account is soft-deleted and cannot be accessed.
5. **Given** an admin with `user.export` permission, **When** they export up to 1,000 users, **Then** an Excel file is returned immediately; for larger exports, a background job is queued.

---

### User Story 7 — RBAC: Role & Permission Management (Priority: P2) ✅ IMPLEMENTED

An admin manages roles and their permissions. Roles can be created, updated, and deleted (system roles are protected). Permissions are pre-defined and grouped by module. Roles are assigned to users.

**Why this priority**: Authorization infrastructure for all permission-gated features.

**Independent Test**: Create role → list permissions → assign permissions to role → assign role to user → verify access.

**Acceptance Scenarios**:

1. **Given** an admin with `role.view`, **When** they list roles, **Then** they see all roles with their assigned permissions.
2. **Given** an admin with `role.create`, **When** they create a role with a unique code, **Then** the role is created successfully.
3. **Given** an admin tries to delete a system role (e.g., SUPER_ADMIN), **When** they attempt deletion, **Then** the request is rejected with a "system role cannot be deleted" error.
4. **Given** an admin with `role.update`, **When** they assign a set of permissions to a role, **Then** users with that role gain those permissions on next token refresh.
5. **Given** an admin with `user.update.all`, **When** they assign roles to a user, **Then** the user's permissions are updated accordingly.

---

### User Story 8 — Two-Factor Authentication Setup (Priority: P1) 🆕 NEW

An authenticated user who wants to strengthen their account security sets up a TOTP-based authenticator app (e.g., Google Authenticator, Authy). The system provides a QR code and backup codes.

**Why this priority**: Core security upgrade; must come before enforcement settings.

**Independent Test**: Can be tested completely in isolation: setup TOTP → verify code → receive backup codes → confirm 2FA enabled on account.

**Acceptance Scenarios**:

1. **Given** a logged-in user navigates to security settings, **When** they initiate 2FA setup, **Then** a TOTP secret is generated and presented as a QR code and a copyable text code.
2. **Given** a user has scanned the QR code, **When** they submit a valid 6-digit TOTP code to confirm, **Then** 2FA is activated on their account and 10 one-time backup codes are generated and shown once.
3. **Given** a user submits an incorrect TOTP code during setup, **When** processed, **Then** setup fails and the user is asked to try again (the secret is not yet saved).
4. **Given** a user has 2FA enabled, **When** they view their security settings, **Then** they see that 2FA is active and can choose to disable it (requires TOTP confirmation).
5. **Given** a user disables 2FA, **When** confirmed with a valid TOTP code, **Then** 2FA is removed from their account and all backup codes are invalidated.

---

### User Story 9 — Two-Factor Authentication at Login (Priority: P1) 🆕 NEW

After a user with 2FA enabled provides the correct password, the system issues a short-lived challenge token instead of full session tokens. The user must then provide a valid TOTP code to complete login.

**Why this priority**: 2FA has no value unless it's enforced at login; this is the enforcement mechanism.

**Independent Test**: Enable 2FA on test account → login with password → observe challenge step → submit TOTP → receive full tokens.

**Acceptance Scenarios**:

1. **Given** a user with 2FA enabled submits correct email/password to `POST /auth/login`, **When** the login is processed, **Then** they receive `{ mfaRequired: true, challengeToken }` — not a full session token pair.
2. **Given** a user calls `POST /auth/2fa/verify` with a valid challenge token and a correct TOTP code, **When** processed, **Then** they receive a full access and refresh token pair.
3. **Given** a user submits an incorrect TOTP code to `POST /auth/2fa/verify`, **When** processed, **Then** the challenge fails and an error is returned; the challenge token remains valid until it expires.
4. **Given** a user submits a valid backup code instead of TOTP, **When** processed, **Then** the login succeeds and that backup code is consumed (cannot be reused).
5. **Given** a 2FA challenge token has expired (e.g., more than 5 minutes since password step), **When** the TOTP code is submitted, **Then** the user must restart the login flow.

---

### User Story 10 — Admin: Security Settings & Policies (Priority: P2) 🆕 NEW

An admin configures system-wide security policies through a dedicated settings panel: enforce 2FA for all users, set account lockout thresholds, configure password complexity requirements, and control session limits.

**Why this priority**: Provides the organization-level security controls that govern how all other security features behave.

**Independent Test**: Admin opens security settings → enables 2FA enforcement → sets lockout threshold → saves → verify new logins reflect policy.

**Acceptance Scenarios**:

1. **Given** an admin with `settings.security` permission, **When** they view security settings, **Then** they see all configurable security controls with their current values.
2. **Given** an admin enables "Require 2FA for all users", **When** saved, **Then** any user without 2FA configured is redirected to 2FA setup on their next login.
3. **Given** an admin sets account lockout after 5 failed attempts with a 15-minute duration, **When** a user fails login 5 times, **Then** their account is locked for 15 minutes and they see a "try again later" message.
4. **Given** an admin sets password minimum length to 10 characters with complexity requirements, **When** a user sets a new password that does not meet the policy, **Then** the system rejects it with a description of the violated requirement.
5. **Given** an admin sets a maximum of 3 concurrent sessions per user, **When** a user tries to log in from a 4th device, **Then** the oldest session is automatically revoked to stay within the limit.
6. **Given** an admin enables or disables a social login provider (Google/Facebook), **When** the setting is saved, **Then** the OAuth login option is immediately available or unavailable to users.

---

### User Story 11 — Account Lockout & Unlock (Priority: P2) 🆕 NEW

After exceeding the configured failed login threshold, a user account is temporarily locked. The user receives an email alert and can wait for the timeout or request an unlock link. Admins can unlock accounts manually.

**Why this priority**: Protects accounts from brute-force attacks; required for responsible lockout policy.

**Independent Test**: Set lockout threshold to 3 → fail login 3 times → verify lockout → wait for timeout or use admin unlock → verify login works again.

**Acceptance Scenarios**:

1. **Given** account lockout is configured, **When** a user fails login the threshold number of times, **Then** their account is locked and a notification email is sent to them.
2. **Given** a locked account has passed the lockout duration, **When** the user tries to log in again with correct credentials, **Then** the lock is automatically lifted.
3. **Given** a locked user requests an unlock email, **When** they click the link, **Then** their account is unlocked immediately.
4. **Given** an admin with `user.update.all` permission views a locked user, **When** they choose to unlock, **Then** the account is unlocked and the failed-attempt counter is reset.

---

### Edge Cases

- What happens when a user sets up 2FA on one device while already logged in from another device?
- How does the system handle a user who loses their phone and backup codes? → Only an Admin can disable 2FA for that user after offline identity verification (no automated email recovery path).
- What if system-enforced 2FA is on and a user's TOTP app becomes inaccessible? → Same as above — Admin disables 2FA for the user; the user then must re-enroll before next login.
- What happens to currently active sessions when 2FA enforcement is newly turned on?
- What if an admin accidentally locks out all admin accounts?
- How does the password policy apply to OAuth-only users who have no password?

---

## Requirements

### Functional Requirements

**Authentication (Existing)**

- **FR-001**: System MUST allow users to register with email, password, first name, and last name.
- **FR-002**: System MUST verify user email addresses before allowing login.
- **FR-003**: System MUST support email/password login returning a short-lived access token and a longer-lived refresh token.
- **FR-004**: System MUST rotate refresh tokens on every use (revoke old, issue new).
- **FR-005**: System MUST detect and block refresh token reuse by revoking all sessions for that user.
- **FR-006**: System MUST support single-device logout and all-devices logout.
- **FR-007**: System MUST support password reset via a time-limited email link (60 minutes).
- **FR-008**: System MUST never reveal whether an email is registered when processing a forgot-password request.
- **FR-009**: System MUST support Google OAuth and Facebook OAuth as login providers.
- **FR-010**: Social login MUST auto-create an account on first use if no matching email exists.
- **FR-011**: OAuth providers can be individually enabled or disabled by an admin.

**User Profile (Existing)**

- **FR-012**: Authenticated users MUST be able to view their own profile (name, email, locale, timezone, avatar, verified status).
- **FR-013**: Authenticated users MUST be able to update name, display name, locale, and timezone.
- **FR-014**: Authenticated users MUST be able to change their password by providing the current password first.
- **FR-015**: Authenticated users MUST be able to view all active sessions with device and IP information.
- **FR-016**: Authenticated users MUST be able to revoke any individual session.

**Admin User Management (Existing)**

- **FR-017**: Admins MUST be able to list, search, and filter users with pagination.
- **FR-018**: Admins MUST be able to create users directly (bypassing email verification).
- **FR-019**: Admins MUST be able to update user details and role assignments.
- **FR-020**: Admins MUST be able to change user status to `active`, `suspended`, or `banned`.
- **FR-021**: Admins MUST be able to soft-delete users.
- **FR-022**: Admins MUST be able to export the user list to Excel (synchronously for ≤1,000 rows, asynchronously for larger sets).

**RBAC (Existing)**

- **FR-023**: System MUST support role management: create, read, update, delete custom roles. System-defined roles are protected from deletion.
- **FR-024**: System MUST allow admins to view all defined permissions grouped by module.
- **FR-025**: System MUST allow assigning and revoking permissions on roles.
- **FR-026**: System MUST allow assigning one or more roles to a user.
- **FR-027**: Permissions MUST be embedded in the access token so authorization decisions require no database call.

**Two-Factor Authentication (New)**

- **FR-028**: System MUST support TOTP-based two-factor authentication as an opt-in feature for users.
- **FR-029**: 2FA setup MUST provide a QR code and a manual text code for authenticator app pairing.
- **FR-030**: 2FA activation MUST require a valid TOTP code as confirmation before saving.
- **FR-031**: System MUST generate 10 one-time backup codes when 2FA is activated. Backup codes are each single-use.
- **FR-032**: When a user with 2FA enabled logs in, `POST /auth/login` MUST return `{ mfaRequired: true, challengeToken }` instead of a full token pair. The challenge token is short-lived (5 minutes).
- **FR-032b**: A dedicated `POST /auth/2fa/verify` endpoint MUST accept `{ challengeToken, totpCode }` and return a full token pair on success.
- **FR-033**: The 2FA verify endpoint MUST accept either a valid current TOTP code or an unused backup code in the `totpCode` field.
- **FR-034**: Challenge tokens MUST expire after 5 minutes. After expiry the user must restart the login flow from `POST /auth/login`.
- **FR-034b**: After 5 consecutive failed TOTP verification attempts on the same challenge token, the challenge token MUST be immediately invalidated; the user must restart the full login flow.
- **FR-035**: Users MUST be able to disable 2FA by confirming with a current TOTP code.
- **FR-035b**: Admins MUST be able to forcibly disable 2FA for any user (to support account recovery when user has lost both their authenticator app and backup codes). This action MUST be recorded in the audit log. There is no email-based self-service 2FA bypass.
- **FR-035c**: Users MUST be able to regenerate backup codes at any time while 2FA is active by providing a valid current TOTP code. All previously issued backup codes are immediately invalidated upon regeneration. 10 new codes are generated and shown once.

**Security Settings (New)**

- **FR-036**: Admins MUST be able to toggle system-wide enforcement of 2FA for all users.
- **FR-037**: When 2FA enforcement is enabled, users without 2FA configured MUST be redirected to setup on their next login before accessing any other page.
- **FR-038**: Admins MUST be able to configure the number of failed login attempts before account lockout (range: 3–20).
- **FR-039**: Admins MUST be able to configure the lockout duration in minutes (range: 5–1440).
- **FR-040**: Admins MUST be able to configure password minimum length and complexity requirements (uppercase, lowercase, number, special character).
- **FR-041**: System MUST enforce password policy on all password-setting operations (registration, change password, reset password).
- **FR-042**: Admins MUST be able to configure a maximum number of concurrent sessions per user.
- **FR-043**: When a user exceeds the maximum session limit, the oldest session MUST be automatically revoked.
- **FR-050**: The system MUST record audit log entries for the following security events: 2FA enabled by user, 2FA disabled by user, 2FA force-disabled by admin, backup code used for login, backup codes regenerated, account lockout triggered, challenge token exhausted (5 failed TOTP attempts), security settings changed (record old value and new value).

**Account Lockout (New)**

- **FR-044**: System MUST track failed login attempts per user account.
- **FR-045**: System MUST lock an account after the configured threshold of consecutive failures.
- **FR-046**: Locked accounts MUST send a notification email to the user.
- **FR-047**: Locks MUST automatically expire after the configured duration.
- **FR-048**: Users MUST be able to request an unlock email to lift the lock early.
- **FR-049**: Admins MUST be able to manually unlock an account and reset the failed-attempt counter.

### Key Entities

- **User**: Registered person. Key fields: email, password hash (nullable for OAuth-only), first/last name, display name, status (`active`/`suspended`/`banned`), email verified flag, last login timestamp, locale, timezone, avatar.
- **RefreshToken**: Active session record. Links to User. Stores IP address, device info, expiry, revoked timestamp.
- **PasswordResetToken**: Single-use time-limited token for password recovery. Links to User.
- **EmailVerificationToken**: Single-use time-limited token for email confirmation. Links to User.
- **OAuthProvider**: Links a user to a social login provider (Google/Facebook) with provider-specific user ID.
- **Role**: Named set of permissions. Has a code, name, description, and `isSystem` flag. Examples: SUPER_ADMIN, ADMIN, USER.
- **Permission**: Atomic capability. Format: `module.action` (e.g., `user.create`). Pre-seeded.
- **UserTotpSecret**: Stores the encrypted TOTP secret for a user. Has `enabled` flag and `enabledAt` timestamp.
- **TotpBackupCode**: Single-use backup code linked to a user. Has `usedAt` timestamp.
- **LoginAttempt**: Tracks failed login attempts per user for lockout enforcement.
- **SecuritySettings**: System-wide configurable security policies (stored in settings table under `security.*` group).

---

## Success Criteria

### Measurable Outcomes

- **SC-001**: Users complete registration and email verification in under 2 minutes.
- **SC-002**: Login response (including permission loading) completes in under 500 ms for 95% of requests under normal load.
- **SC-003**: 2FA setup (QR code generation to activation confirmation) completes within 2 minutes.
- **SC-004**: A brute-force attempt of 100 consecutive failed logins against a single account triggers lockout within the configured threshold; no tokens are ever issued.
- **SC-005**: Changing a security setting (e.g., enabling lockout) takes effect for new login attempts immediately (within the same request after save).
- **SC-006**: Zero broken sessions after token rotation — a user refreshing their token always receives working new tokens.
- **SC-007**: 100% of password-setting operations (registration, change, reset) are validated against the current active password policy.
- **SC-008**: Admin can list, filter, and export 10,000+ users without the operation blocking the API for other users.

---

## Assumptions

- Email delivery (SMTP/mailgun) is already configured as part of the existing mail module.
- Session tokens use signed JWTs with short expiry (access token) and long-lived refresh tokens stored server-side.
- Existing session storage and refresh-token rotation (token reuse detection) remain unchanged.
- TOTP implementation uses the standard RFC 6238 time-based one-time password algorithm, compatible with Google Authenticator, Authy, and similar apps.
- Backup codes are 10 alphanumeric codes, each 8–12 characters, shown only once and never stored in plain text.
- Security settings are stored in the existing `settings` table under the `security` group and are cached per request (not per process startup).
- Password policy applies only to accounts with passwords (OAuth-only users with no password are exempt from password complexity rules).
- 2FA enforcement grace period: when enforcement is newly enabled, users who are currently logged in are not immediately logged out; the setup requirement is enforced on their next login.
- Mobile phone numbers are not used for 2FA in this spec (SMS-based OTP is out of scope; TOTP app only).
- The frontend already uses the system settings module for reading auth-related configuration (e.g., OAuth provider toggle, registration allowed).
