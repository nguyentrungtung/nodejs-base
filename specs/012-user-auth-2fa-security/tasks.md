# Tasks: User Auth & 2FA Security

**Input**: Design documents from `specs/012-user-auth-2fa-security/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/ ✅ | quickstart.md ✅

**Stack**: Node.js 20 / Express / TypeScript / Prisma / Redis / React 18 / Tailwind

**New packages required**: `otplib`, `qrcode`, `@types/qrcode`

---

## Already Implemented (US1–US7) ✅

The following user stories are fully implemented in previous specs. No work required.

- [X] [US1] Registration + email verification — `modules/auth/auth.service.ts`
- [X] [US2] Email/password login + token rotation — `modules/auth/auth.service.ts`
- [X] [US3] Social login Google + Facebook — `modules/auth/auth-oauth.controller.ts`
- [X] [US4] Forgot/reset password — `modules/auth/auth.service.ts`
- [X] [US5] User profile + session management — `modules/user/user.service.ts`
- [X] [US6] Admin user management (CRUD, status, export) — `modules/user/`
- [X] [US7] RBAC roles & permissions — `modules/rbac/`

---

## Phase 1: Setup

**Purpose**: Install new dependencies and create shared utility files used by all new user stories.

- [X] T001 Install `otplib`, `qrcode`, `@types/qrcode` in `backend/package.json` via `npm install otplib qrcode && npm install -D @types/qrcode`
- [X] T002 Add `TOTP_ENCRYPTION_KEY=` to `backend/.env.example` with comment explaining it must be a 32-byte base64 string (generate via `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
- [X] T003 [P] Create `backend/src/common/utils/totp-encrypt.util.ts` — implement `encryptSecret(plain: string): string` and `decryptSecret(stored: string): string` using AES-256-GCM with `process.env.TOTP_ENCRYPTION_KEY`; stored format is `"iv_hex:tag_hex:cipher_hex"`
- [X] T004 [P] Create `backend/src/common/utils/password-policy.util.ts` — implement `validatePassword(plain: string, policy: { minLength: number; requireUpper: boolean; requireNumber: boolean; requireSpecial: boolean }): string[]` returning array of violation keys (`'minLength'`, `'uppercase'`, `'number'`, `'special'`)

---

## Phase 2: Foundational (DB + Schema)

**Purpose**: Database migrations and seed data that all new user stories depend on.

**⚠️ CRITICAL**: No US8–US11 work can begin until this phase is complete.

- [X] T005 Update `backend/prisma/schema.prisma` — add `lockedUntil DateTime? @map("locked_until") @db.Timestamptz` field to `User` model; add relations `loginAttempts LoginAttempt[]` and `totpSecret UserTotpSecret?` to User; add `UserTotpSecret` model (`id`, `userId` unique, `secret` String, `enabled` Boolean default false, `enabledAt` DateTime?, `createdAt`, `updatedAt`, cascade delete, `@@map("tbl_user_totp_secrets")`); add `TotpBackupCode` model (`id`, `totpId`, `userId`, `codeHash` String, `usedAt` DateTime?, `createdAt`, FK to UserTotpSecret cascade, index on userId, `@@map("tbl_totp_backup_codes")`); add `LoginAttempt` model (`id`, `userId`, `ipAddress` String? max 45 chars, `success` Boolean, `createdAt`, FK to User cascade, index on `[userId, createdAt]`, `@@map("tbl_login_attempts")`)
- [X] T006 Create migration file `backend/prisma/migrations/20260706120000_add_2fa_security/migration.sql` with SQL (ALTER TABLE tbl_users ADD COLUMN locked_until; CREATE TABLE tbl_user_totp_secrets; CREATE TABLE tbl_totp_backup_codes; CREATE TABLE tbl_login_attempts with all indexes)
- [X] T007 Run `cd backend && npx prisma migrate deploy` to apply the migration
- [X] T008 Run `cd backend && npx prisma generate` to regenerate Prisma client with new models
- [X] T009 Create `backend/prisma/seeds/12_security.ts` — upsert 9 settings under `group='security'` (`security.require_2fa` boolean false, `security.lockout_enabled` boolean true, `security.lockout_threshold` number 5, `security.lockout_duration_min` number 15, `security.password_min_length` number 8, `security.password_require_upper` boolean false, `security.password_require_number` boolean true, `security.password_require_special` boolean false, `security.max_sessions_per_user` number 10)
- [X] T010 Run `cd backend && npx prisma db seed` to apply all seeders including 12_security — 9 security settings confirmed in DB

**Checkpoint**: DB has 3 new tables + lockedUntil column + 9 security settings. Prisma client regenerated.

---

## Phase 3: US8 — 2FA Setup & Self-Service (Priority: P1) 🎯 MVP

**Goal**: Users can enroll a TOTP authenticator app, receive backup codes, view 2FA status, disable 2FA, and regenerate backup codes.

**Independent Test**: `POST /users/me/2fa/setup` → `POST /users/me/2fa/confirm` with valid TOTP → verify `GET /users/me/2fa/status` returns `enabled: true` and `backupCodesRemaining: 10`.

- [X] T011 [P] [US8] Create `backend/src/modules/auth/totp/totp.types.ts` — export types: `TotpSetupResult { qrCodeDataUrl: string; manualEntryCode: string; issuer: string }`, `TotpConfirmResult { enabled: boolean; enabledAt: Date; backupCodes: string[] }`, `TotpStatusResult { enabled: boolean; enabledAt: Date | null; backupCodesRemaining: number }`
- [X] T012 [P] [US8] Create `backend/src/modules/auth/totp/totp.repository.ts` — implement: `upsertPendingSecret(userId, encryptedSecret)` (upsert UserTotpSecret with enabled=false), `findByUserId(userId)` → UserTotpSecret | null, `enableTotp(userId)` (set enabled=true + enabledAt=now), `deleteTotpByUserId(userId)` (delete UserTotpSecret row), `createBackupCodes(totpId, userId, codeHashes: string[])` (bulk insert TotpBackupCode rows), `findUnusedBackupCode(userId, codeHash)` → TotpBackupCode | null (where usedAt IS NULL), `markBackupCodeUsed(id)` (set usedAt=now), `deleteBackupCodesByUserId(userId)` (deleteMany), `countUnusedBackupCodes(userId)` → number
- [X] T013 [US8] Create `backend/src/modules/auth/totp/totp.service.ts` — implement using `otplib` authenticator, `qrcode` for DataURL, `totp-encrypt.util`, `totp.repository`: `initSetup(userId, issuerName): Promise<TotpSetupResult>` (generate secret, encrypt, upsert pending, generate otpauth URL, generate QR DataURL); `confirmSetup(userId, totpCode): Promise<TotpConfirmResult>` (load pending secret, decrypt, verify code, enable, generate 10 backup codes as plain strings, hash each with SHA-256, insert TotpBackupCode rows, return plain codes); `disableTotpByUser(userId, totpCode): Promise<void>` (verify TOTP, delete UserTotpSecret); `getTotpStatus(userId): Promise<TotpStatusResult>`; `regenerateBackupCodes(userId, totpCode): Promise<string[]>` (verify current TOTP — NOT backup code, delete old backup codes, generate 10 new ones, return plain codes)
- [X] T014 [US8] Update `backend/src/modules/user/user.schema.ts` — add `ConfirmTotpSchema = z.object({ totpCode: z.string().min(6).max(6) })`, `DisableTotpSchema = z.object({ totpCode: z.string().min(6).max(10) })` (accepts both TOTP and backup codes), `RegenerateTotpSchema = z.object({ totpCode: z.string().length(6) })` (6-digit only, no backup codes)
- [X] T015 [US8] Update `backend/src/modules/user/user.controller.ts` — add 5 handlers: `initSetup` (calls totpService.initSetup, returns 200 with TotpSetupResult, 409 if already enabled); `confirmSetup` (validate ConfirmTotpSchema, calls totpService.confirmSetup, returns 200 with backupCodes, 422 on wrong code); `disableTotp` (validate DisableTotpSchema, calls totpService.disableTotpByUser, returns 204); `getTotpStatus` (calls totpService.getTotpStatus, returns 200); `regenerateBackupCodes` (validate RegenerateTotpSchema, calls totpService.regenerateBackupCodes, returns 200 with new codes)
- [X] T016 [US8] Update `backend/src/modules/user/user.routes.ts` — add routes all under `authMiddleware`: `POST /users/me/2fa/setup → initSetup`, `POST /users/me/2fa/confirm → confirmSetup` (validate ConfirmTotpSchema), `DELETE /users/me/2fa → disableTotp` (validate DisableTotpSchema), `GET /users/me/2fa/status → getTotpStatus`, `POST /users/me/2fa/backup-codes/regenerate → regenerateBackupCodes` (validate RegenerateTotpSchema)
- [X] T017 [P] [US8] Create `frontend/src/features/user/SecuritySettings/BackupCodesDialog.tsx` — modal component: props `{ open: boolean; codes: string[]; onClose: () => void }`. Shows 10 backup codes in a grid, "Copy All" button that copies all codes to clipboard, warning message "Store these safely — they will not be shown again", dismiss button. Uses `Dialog` from `shared/ui/dialog.tsx`
- [X] T018 [P] [US8] Create `frontend/src/features/user/SecuritySettings/TwoFactorSetupWizard.tsx` — multi-step wizard: Step 1: call `POST /users/me/2fa/setup` → display QR code image + manual entry code; Step 2: input for 6-digit TOTP code → call `POST /users/me/2fa/confirm` → on success show `<BackupCodesDialog>`; on error show inline validation message. Uses `Dialog` from `shared/ui/`.
- [X] T019 [US8] Create `frontend/src/features/user/SecuritySettings/TwoFactorSection.tsx` — main 2FA UI block: calls `GET /users/me/2fa/status` on mount; if disabled: show "Enable 2FA" button → opens `TwoFactorSetupWizard`; if enabled: show status badge, backup codes remaining count, "Regenerate backup codes" button (calls regen API with TOTP confirm dialog), "Disable 2FA" button (calls DELETE with TOTP confirm dialog). Export from `features/user/index.ts`.

**Checkpoint**: `POST /users/me/2fa/setup` → `POST /users/me/2fa/confirm` → `GET /users/me/2fa/status` returns enabled, 10 backup codes remaining.

---

## Phase 4: US9 — 2FA Login Flow (Priority: P1)

**Goal**: When a user with 2FA enabled logs in, they receive a challenge token and must submit a TOTP or backup code via a second endpoint to receive full session tokens.

**Independent Test**: Enable 2FA on test user → `POST /auth/login` with correct password → get `{ mfaRequired: true, challengeToken }` → `POST /auth/2fa/verify` with correct TOTP → receive full token pair. Verify 5 wrong TOTP codes invalidate the challenge.

- [X] T020 [US9] Update `backend/src/modules/auth/auth.schema.ts` — add `Verify2FASchema = z.object({ challengeToken: z.string().min(1), totpCode: z.string().min(6).max(12) })`
- [X] T021 [US9] Update `backend/src/modules/auth/auth.service.ts` — modify `login()`: after successful credential verify, call `totpService.findByUserId(userId)` (via auth→auth totp module, NOT cross-module import); if `totpSecret?.enabled === true`: generate `challengeToken = randomBytes(32).toString('hex')`, store in Redis as `totp:challenge:{token}` with value `JSON.stringify({ userId, attempts: 0 })` TTL 300s, return `{ mfaRequired: true, challengeToken }` (early return, no TokenPair); add new `verify2FA(dto: Verify2FADto)` method: get Redis key → 401 if missing, check attempts ≥ 5 → 429, determine if dto.totpCode matches backup code format (`/^[A-Z0-9]{5}-[A-Z0-9]{5}$/`) or TOTP digit format, verify accordingly via totpService, on success DEL Redis key → build and return full TokenPair, on failure increment Redis attempts and throw 401 with `attemptsRemaining`
- [X] T022 [US9] Update `backend/src/modules/auth/auth.controller.ts` — add `verify2FA` handler: validate `Verify2FASchema`, call `authService.verify2FA(dto)`, return 200 with token pair
- [X] T023 [US9] Update `backend/src/modules/auth/auth.routes.ts` — add `authRouter.post('/2fa/verify', authRateLimit, validate(Verify2FASchema), authController.verify2FA)` — this is `POST /api/v1/auth/2fa/verify`
- [X] T024 [P] [US9] Create `frontend/src/features/auth/TwoFactorChallenge.tsx` — component props: `{ challengeToken: string; onSuccess: (tokens: TokenPair) => void; onExpired: () => void }`. Renders: heading "Two-factor authentication", input for 6-digit code (also accepts `XXXXX-XXXXX` backup code format), submit button, error message on wrong code showing attempts remaining, back-to-login link. Calls `POST /auth/2fa/verify`.
- [X] T025 [US9] Update `frontend/src/features/auth/` login flow — modify the `login()` API call handler in `auth.api.ts` (or equivalent): after successful `POST /auth/login`, check if response contains `mfaRequired: true`; if so store `challengeToken` in component state and render `<TwoFactorChallenge>` instead of navigating; on `TwoFactorChallenge.onSuccess`, store tokens and navigate normally. Handle `requires2faSetup: true` by redirecting to 2FA setup page with setupToken.

**Checkpoint**: Full 2FA login flow works end-to-end. Wrong TOTP × 5 invalidates challenge. Backup code accepted. Regular (no 2FA) login unchanged.

---

## Phase 5: US10 — Admin Security Settings (Priority: P2)

**Goal**: Admins can view and update system-wide security policies: 2FA enforcement, lockout settings, password policy, and session limits.

**Independent Test**: Admin `PATCH /settings/security` with `{ lockoutThreshold: 3 }` → `GET /settings/security` returns `lockoutThreshold: 3`. Invalid value (e.g., threshold=99) → 422.

- [X] T026 [P] [US10] Update `backend/src/modules/settings/settings.schema.ts` — add `SecuritySettingsUpdateSchema = z.object({ require2fa: z.boolean().optional(), lockoutEnabled: z.boolean().optional(), lockoutThreshold: z.number().int().min(3).max(20).optional(), lockoutDurationMin: z.number().int().min(5).max(1440).optional(), passwordMinLength: z.number().int().min(6).max(128).optional(), passwordRequireUpper: z.boolean().optional(), passwordRequireNumber: z.boolean().optional(), passwordRequireSpecial: z.boolean().optional(), maxSessionsPerUser: z.number().int().min(1).max(100).optional() })`
- [X] T027 [US10] Update `backend/src/modules/settings/settings.service.ts` — add `getSecuritySettings(): Promise<SecuritySettingsDto>` (reads all `security.*` keys from DB, returns typed object); add `updateSecuritySettings(dto: SecuritySettingsUpdateDto): Promise<SecuritySettingsDto>` (upsert each provided key; audit log: auth.security_settings_changed); add `getSecurityPolicy(): Promise<{ minLength: number; requireUpper: boolean; requireNumber: boolean; requireSpecial: boolean; lockoutEnabled: boolean; lockoutThreshold: number; lockoutDurationMin: number; require2fa: boolean; maxSessionsPerUser: number }>` (for use in auth module)
- [X] T028 [US10] Update `backend/src/modules/settings/settings.controller.ts` — add `getSecuritySettings` handler (calls service, returns 200 with SecuritySettingsDto) and `updateSecuritySettings` handler (validates SecuritySettingsUpdateSchema, calls service, returns 200)
- [X] T029 [US10] Update `backend/src/modules/settings/settings.routes.ts` — add `settingsRouter.get('/security', authMiddleware, requirePermission('settings.view'), settingsController.getSecuritySettings)` and `settingsRouter.patch('/security', authMiddleware, requirePermission('settings.edit'), validate(SecuritySettingsUpdateSchema), settingsController.updateSecuritySettings)`
- [X] T030 [US10] Update `backend/src/modules/settings/index.ts` — export `getSecurityPolicy` function from settings.service
- [X] T031 [US10] Update `backend/src/modules/auth/auth.service.ts` — integrate password policy in `register()`, `changePassword()`, and `resetPassword()`: call `getSecurityPolicy()` from `../settings` barrel, call `validatePassword(plain, policy)`, if violations.length > 0 throw `UnprocessableException` with message listing violations
- [X] T032 [US10] Update `backend/src/modules/auth/auth.service.ts` — add 2FA enforcement in `login()`: after credential verify + before 2FA check, call `getSecurityPolicy()` and check `require2fa`; if `require2fa === true` and user has no enabled 2FA: generate `setupToken = randomBytes(32).toString('hex')`, store in Redis `totp:setup:{setupToken}` TTL 300s with `{ userId }`, return `{ requires2faSetup: true, setupToken }` (early return before challengeToken logic)
- [X] T033 [US10] Create `frontend/src/pages/admin/SecuritySettingsPage.tsx` — admin form with all 9 security settings. On mount: `GET /settings/security`. Fields: require2fa toggle, lockout enabled toggle + threshold (3-20) + duration (5-1440), password min length + 3 complexity toggles, max sessions. On save: `PATCH /settings/security` with only changed fields. Show success toast on save. Route: add to admin routing. Requires `settings.edit` permission check (use `<Can>` from `shared/ui`).

**Checkpoint**: Admin can configure all security policies. Password policy applied on next registration/password change.

---

## Phase 6: US11 — Account Lockout & Admin Unlock (Priority: P2)

**Goal**: Failed login attempts are tracked. Accounts lock automatically after threshold. Admins can unlock accounts and force-disable 2FA.

**Independent Test**: Set `lockoutThreshold=3`. Fail login 3 times → next login attempt returns 423 with `lockedUntil`. `POST /users/:id/unlock` (admin) → login succeeds.

- [X] T034 [P] [US11] Update `backend/src/modules/auth/auth.repository.ts` — lockout methods implemented in totp.repository.ts (same module scope) — add `createLoginAttempt(userId: string, success: boolean, ipAddress?: string): Promise<void>`; add `countConsecutiveFailures(userId: string): Promise<number>` (COUNT LoginAttempt WHERE userId AND success=false AND createdAt > last success row's createdAt — if no success row exists, count all failures); add `lockUser(userId: string, lockedUntil: Date): Promise<void>` (update User.lockedUntil); add `clearLock(userId: string): Promise<void>` (update lockedUntil = null)
- [X] T035 [US11] Update `backend/src/modules/auth/auth.service.ts` — modify `login()` to add full lockout workflow: (1) load user → check `user.lockedUntil > now` → throw `LockedException(423)` with `lockedUntil`; (2) after credential verify: on FAILURE: call `authRepository.createLoginAttempt(userId, false, ipAddress)`, load security policy, count `countConsecutiveFailures(userId)`, if count ≥ threshold AND lockoutEnabled: call `lockUser(userId, new Date(now + durationMin * 60000))`, enqueue lockout email via MAIL_QUEUE; (3) on SUCCESS (tokens about to issue): call `authRepository.createLoginAttempt(userId, true, ipAddress)`. Add new error code `ACCOUNT_LOCKED` to `error-code.constant.ts`.
- [X] T036 [US11] Update `backend/src/modules/user/user.controller.ts` — add `adminUnlockUser` handler: validate `id` path param is UUID, call `userService.unlockUser(id)`, return 204; add `adminForceDisable2FA` handler: call `totpService.disableTotpByAdmin(adminId, targetUserId)` (via totp module in auth, imported through user barrel), return 204
- [X] T037 [US11] Update `backend/src/modules/user/user.routes.ts` — add `userRouter.post('/users/:id/unlock', authMiddleware, requirePermission('user.update.all'), userController.adminUnlockUser)` and `userRouter.delete('/users/:id/2fa', authMiddleware, requirePermission('user.update.all'), userController.adminForceDisable2FA)`
- [X] T038 [US11] Update `backend/src/modules/user/user.service.ts` — add `unlockUser(userId: string): Promise<void>` (calls `authRepository.clearLock` via auth barrel — or directly via userRepository since lockedUntil is on User model; prefer calling prisma directly in user.repository to keep it within module boundary); add `forceDisable2FA(adminId: string, userId: string): Promise<void>` (import totpService from auth barrel OR emit domain event; use auth barrel: `import { disableTotpByAdmin } from '../auth'`)

**Checkpoint**: Three wrong logins lock account. Admin unlock works. Admin force-disable 2FA clears user's TOTP.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Audit logging for all security events (FR-050), frontend type updates, and final validation.

- [X] T039 [P] Update `backend/src/modules/auth/totp/totp.service.ts` — add `require('../audit/index').auditLog()` calls after each key operation: `auth.2fa_enabled` on confirmSetup, `auth.2fa_disabled` on disableTotpByUser, `auth.2fa_admin_disabled` (with actorId=adminId) on disableTotpByAdmin, `auth.2fa_backup_code_used` on successful backup code login, `auth.2fa_backup_codes_regenerated` on regenerateBackupCodes
- [X] T040 [P] Update `backend/src/modules/auth/auth.service.ts` — add audit log calls: `auth.account_locked` when lockUser is called (include threshold exceeded count), `auth.account_unlocked` in `userService.unlockUser`
- [X] T041 [P] Update `backend/src/modules/settings/settings.service.ts` — add audit log call in `updateSecuritySettings`: `auth.security_settings_changed` with old value snapshot vs new values in metadata
- [X] T042 [P] Update `frontend/src/entities/user/user.types.ts` — add `twoFactorEnabled: boolean` to `UserSummary` type; update the auth login response mapper to read this field
- [X] T043 Run `cd backend && npx prisma migrate status` — confirm all 15 migrations applied; run `cd backend && npx tsx prisma/seed.ts` — confirm all 12 seeders complete without error
- [X] T044 Run `cd backend && npx tsc --noEmit` — fix any TypeScript errors introduced by new files (common issues: missing exports in index.ts barrel files, wrong return types on new service functions)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 (T001 install packages must complete before T003/T004 can import them)
- **Phase 3 (US8)**: BLOCKS on Phase 2 complete (needs new Prisma models T008)
- **Phase 4 (US9)**: BLOCKS on Phase 3 (needs totp.service.ts for login check)
- **Phase 5 (US10)**: BLOCKS on Phase 2 (needs security settings in DB); can run in parallel with Phase 3
- **Phase 6 (US11)**: BLOCKS on Phase 5 (needs `getSecurityPolicy()` for lockout threshold)
- **Phase 7 (Polish)**: After Phases 3–6 all complete

### User Story Dependencies

- **US8 ← Foundational**: needs new Prisma models
- **US9 ← US8**: needs totp.service.initSetup/verify methods
- **US10 ← Foundational**: needs security settings seeded; can run in parallel with US8
- **US11 ← US10**: reads lockout threshold and duration from settings

### Parallel Opportunities (within a phase)

- T003 ↔ T004 (Phase 1): different files, no deps
- T011 ↔ T012 (Phase 3 US8): types and repository can be written simultaneously
- T017 ↔ T018 (Phase 3 US8): two different frontend components
- T024 (Phase 4 US9): frontend component independent of backend changes
- T026 (Phase 5 US10): schema can be written while service is being implemented
- T034 (Phase 6 US11): repository update independent of service update
- T039 ↔ T040 ↔ T041 ↔ T042 (Phase 7): all different files

---

## Parallel Execution Examples

### Phase 3 (US8) — 2FA Setup

```
Parallel group A (can start immediately):
  T011: Create totp.types.ts
  T012: Create totp.repository.ts (depends on T008 Prisma generate)
  T017: Create BackupCodesDialog.tsx (frontend, no backend dep)
  T018: Create TwoFactorSetupWizard.tsx (frontend)

Sequential after group A:
  T013: Create totp.service.ts (needs T011 types, T012 repo)
  T014: Update user.schema.ts
  T015: Update user.controller.ts (needs T013 service)
  T016: Update user.routes.ts (needs T015 controller)
  T019: TwoFactorSection.tsx (needs T017, T018 components)
```

### Phase 5 (US10) — Security Settings

```
Parallel group:
  T026: Update settings.schema.ts
  T033: Create SecuritySettingsPage.tsx (frontend)

Sequential:
  T027: Update settings.service.ts (needs T026 schema types)
  T028: Update settings.controller.ts (needs T027 service)
  T029: Update settings.routes.ts (needs T028 controller)
  T030: Update settings/index.ts (needs T027 service)
  T031: Update auth.service.ts password policy (needs T030 export)
  T032: Update auth.service.ts 2FA enforcement (needs T030 export)
```

---

## Implementation Strategy

### MVP (Phase 1 + 2 + 3 only)

Users can set up 2FA from their profile — this is independently deployable:

1. Phase 1: Install packages + utils
2. Phase 2: DB migrations + seed
3. Phase 3 (US8): 2FA setup/confirm/disable + backup codes
4. **Deploy and test** — users can enroll 2FA but login is unchanged

### Full Security (add Phase 4)

4. Phase 4 (US9): 2FA challenge at login
5. Now login enforces 2FA for enrolled users

### Admin Controls (add Phase 5 + 6)

6. Phase 5 (US10): Admin security settings + password policy
7. Phase 6 (US11): Account lockout + admin unlock
8. Phase 7: Audit logging + polish

---

## Notes

- `[P]` = different files, no dependencies on incomplete tasks in same phase
- Each phase is independently deployable
- TOTP_ENCRYPTION_KEY must be in `.env` before running any 2FA endpoint
- Prisma generate (T008) must run before any TypeScript file importing new Prisma types
- `totpService` in user.controller must be imported via auth module's `index.ts` barrel (P2 compliance)
- Backup codes: generated as 10-char uppercase alphanumeric, formatted `XXXXX-XXXXX`, hashed with SHA-256 (no salt — high entropy strings)
- Challenge tokens: 64-char hex stored in Redis, auto-expire after 5 min
