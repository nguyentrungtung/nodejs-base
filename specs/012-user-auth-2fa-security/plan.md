# Implementation Plan: User Auth & 2FA Security

**Branch**: `012-user-auth-2fa-security` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)

---

## Summary

Extend the existing auth and user modules with TOTP-based Two-Factor Authentication and system-wide security policy settings. The existing features (registration, login, OAuth, profile, RBAC) are already implemented; this plan covers only the new work: 2FA enrollment/login flow, account lockout, password policy enforcement, and admin security settings panel.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Node.js 20+

**Primary Dependencies** (new, to be added):
- `otplib` — TOTP/HOTP library (RFC 6238), TypeScript-native
- `qrcode` — Server-side QR code generation (PNG/DataURL)
- `@types/qrcode` — Type definitions

**Storage**:
- PostgreSQL: new tables `tbl_user_totp_secrets`, `tbl_totp_backup_codes`, `tbl_login_attempts`; column addition `locked_until` on `tbl_users`
- Redis: ephemeral 2FA challenge tokens (`totp:challenge:{token}`) and setup enforcement tokens (`totp:setup:{token}`)

**Testing**: Jest + Supertest (existing setup)

**Target Platform**: Docker + Node.js 20 (existing infra)

**Environment Variables** (new):
- `TOTP_ENCRYPTION_KEY` — 32-byte base64 key for AES-256-GCM encryption of TOTP secrets

---

## Constitution Check

| Principle | Status | Notes |
|-----------|--------|-------|
| P1 Spec/Plan separation | ✅ | Spec has no tech details; plan has all HOW |
| P2 Modular monolith | ✅ | 2FA logic in `auth` module; admin actions in `user` module; settings in `settings` module |
| P3 Layered architecture | ✅ | Routes→Controller→Service→Repository in each module |
| P4 Frontend feature-sliced | ✅ | New components in `features/auth/` and `features/user/` |
| P5 Repository pattern | ✅ | `totp.repository.ts` in auth module |
| P6 Singleton pattern | ✅ | No new singletons; reuse existing `prisma`, `redis` |
| P7 Cross-module via barrel | ✅ | auth→user via `../user/index.ts`; auth→settings via `../settings/index.ts` |
| P23 No scanning node_modules | ✅ | |

**No constitution violations.**

---

## Architecture Overview

```
POST /auth/login
  ├── [lockout check] → 423 if locked
  ├── [credential verify] → 401 if wrong
  ├── [2FA check]
  │   ├── 2FA enabled → store challengeToken in Redis → return { mfaRequired, challengeToken }
  │   ├── 2FA not enabled, enforcement ON → store setupToken in Redis → return { requires2faSetup, setupToken }
  │   └── 2FA not enabled, enforcement OFF → return full TokenPair (existing flow)
  └── [lockout update] → insert LoginAttempt row; if failed, check threshold → set lockedUntil

POST /auth/2fa/verify
  ├── [load challenge from Redis] → 401 if missing/expired
  ├── [attempt check] → 429 if attempts >= 5
  ├── [TOTP or backup code verify]
  │   ├── backup code: hash input → find matching unused row → mark usedAt → audit log
  │   └── TOTP code: decrypt secret → otplib.verify → check within ±1 window
  ├── success → delete Redis key → return full TokenPair
  └── failure → INCR attempts in Redis → return 401 with attemptsRemaining

POST /users/me/2fa/setup (bearer auth)
  ├── 409 if 2FA already enabled
  ├── generate secret (otplib) → encrypt → upsert UserTotpSecret (enabled=false)
  ├── generate QR DataURL (qrcode package) and otpAuthUrl
  └── return { qrCodeDataUrl, manualEntryCode, issuer }

POST /users/me/2fa/confirm (bearer auth)
  ├── load UserTotpSecret where userId, enabled=false
  ├── decrypt secret → otplib.verify → 422 if invalid
  ├── update enabled=true, enabledAt=now
  ├── generate 10 backup codes → hash each → insert TotpBackupCode rows
  ├── audit log: auth.2fa_enabled
  └── return { enabled, enabledAt, backupCodes[] }

DELETE /users/me/2fa (bearer auth, confirm TOTP)
  ├── verify TOTP or backup code
  ├── delete UserTotpSecret (cascades to TotpBackupCode)
  ├── audit log: auth.2fa_disabled
  └── 204

POST /users/me/2fa/backup-codes/regenerate (bearer auth, confirm TOTP)
  ├── verify current TOTP code (backup codes NOT accepted here)
  ├── delete all TotpBackupCode for user
  ├── generate 10 new backup codes → hash → insert
  ├── audit log: auth.2fa_backup_codes_regenerated
  └── return { backupCodes[] }

DELETE /users/{id}/2fa (admin, permission: user.update.all)
  ├── delete UserTotpSecret for userId
  ├── audit log: auth.2fa_admin_disabled (actorId=admin, entityId=userId)
  └── 204

POST /users/{id}/unlock (admin, permission: user.update.all)
  ├── update lockedUntil = null
  ├── audit log: auth.account_unlocked
  └── 204

GET/PATCH /settings/security (admin, permission: settings.view / settings.edit)
  ├── read/write security.* settings keys from tbl_settings
  └── return SecuritySettings object
```

---

## File Structure (new and modified files only)

### Backend

```
backend/
├── prisma/
│   ├── schema.prisma                               MODIFY — add UserTotpSecret, TotpBackupCode, LoginAttempt models; add lockedUntil to User
│   ├── migrations/
│   │   └── 20260706120000_add_2fa_lockout/
│   │       └── migration.sql                       NEW
│   └── seeds/
│       └── 12_security.ts                          NEW — seed security.* settings + security.manage permission
│
├── src/
│   ├── common/
│   │   └── utils/
│   │       ├── totp-encrypt.util.ts                NEW — AES-256-GCM encrypt/decrypt for TOTP secrets
│   │       └── password-policy.util.ts             NEW — validatePassword(plain, policy) → string[] (violations)
│   │
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.service.ts                     MODIFY — login: add lockout check, 2FA branch, LoginAttempt insert
│   │   │   ├── auth.controller.ts                  MODIFY — add verify2FA handler
│   │   │   ├── auth.routes.ts                      MODIFY — POST /auth/2fa/verify
│   │   │   ├── auth.schema.ts                      MODIFY — add Verify2FASchema
│   │   │   ├── auth.repository.ts                  MODIFY — add createLoginAttempt, countRecentFailures, lockUser methods
│   │   │   └── totp/
│   │   │       ├── totp.service.ts                 NEW — initSetup, confirmSetup, disable, verifyCode, verifyBackupCode, regenerateBackupCodes
│   │   │       ├── totp.repository.ts              NEW — CRUD for UserTotpSecret, TotpBackupCode
│   │   │       └── totp.types.ts                   NEW — TotpSetupResult, TotpConfirmResult
│   │   │
│   │   ├── user/
│   │   │   ├── user.controller.ts                  MODIFY — add 2FA setup/confirm/disable/status, backup-codes regen, admin unlock, admin force-disable 2FA
│   │   │   ├── user.routes.ts                      MODIFY — add all new user security routes
│   │   │   └── user.schema.ts                      MODIFY — add ConfirmTotpSchema, RegenerateTotpSchema, DisableTotpSchema
│   │   │
│   │   └── settings/
│   │       ├── settings.controller.ts              MODIFY — add getSecuritySettings, updateSecuritySettings handlers
│   │       ├── settings.routes.ts                  MODIFY — GET/PATCH /settings/security
│   │       ├── settings.schema.ts                  MODIFY — add SecuritySettingsUpdateSchema
│   │       └── index.ts                            MODIFY — export getSecurityPolicy function
```

### Frontend

```
frontend/src/
├── features/
│   ├── auth/
│   │   ├── api/
│   │   │   └── auth.api.ts                         MODIFY — login: handle mfaRequired + requires2faSetup responses
│   │   ├── TwoFactorChallenge.tsx                  NEW — enter TOTP/backup code after password step
│   │   └── LoginPage.tsx (or existing)             MODIFY — add MFA challenge step to login flow
│   │
│   └── user/
│       ├── SecuritySettings/
│       │   ├── TwoFactorSection.tsx                NEW — 2FA status, setup QR, enable/disable toggle, backup codes
│       │   ├── BackupCodesDialog.tsx               NEW — show backup codes once (modal with copy button)
│       │   └── TwoFactorSetupWizard.tsx            NEW — multi-step: scan QR → verify code → save backup codes
│       └── index.ts                                MODIFY — export new components
│
├── pages/
│   ├── ProfileSecurityPage.tsx                     NEW (or MODIFY SettingsPage) — user 2FA management section
│   └── admin/
│       └── SecuritySettingsPage.tsx                NEW — admin panel: all security.* settings in a form
│
└── entities/
    └── user/
        └── user.types.ts                           MODIFY — add twoFactorEnabled field to UserSummary
```

---

## Database Migrations

### Migration: `20260706120000_add_2fa_lockout/migration.sql`

```sql
-- Add locked_until to users
ALTER TABLE "tbl_users"
  ADD COLUMN "locked_until" TIMESTAMPTZ;

-- TOTP secrets table
CREATE TABLE "tbl_user_totp_secrets" (
  "id"          UUID        NOT NULL DEFAULT gen_random_uuid(),
  "user_id"     UUID        NOT NULL,
  "secret"      TEXT        NOT NULL,
  "enabled"     BOOLEAN     NOT NULL DEFAULT false,
  "enabled_at"  TIMESTAMPTZ,
  "created_at"  TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at"  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "tbl_user_totp_secrets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tbl_user_totp_secrets_user_id_key" UNIQUE ("user_id")
  -- Note: Decoupled relation (relationMode = "prisma"), no physical FK constraint in DB
);

-- Backup codes table
CREATE TABLE "tbl_totp_backup_codes" (
  "id"         UUID        NOT NULL DEFAULT gen_random_uuid(),
  "totp_id"    UUID        NOT NULL,
  "user_id"    UUID        NOT NULL,
  "code_hash"  VARCHAR(64) NOT NULL,
  "used_at"    TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "tbl_totp_backup_codes_pkey" PRIMARY KEY ("id")
  -- Note: Decoupled relation (relationMode = "prisma"), no physical FK constraint in DB
);
CREATE INDEX "tbl_totp_backup_codes_user_id_idx" ON "tbl_totp_backup_codes"("user_id");

-- Login attempts table
CREATE TABLE "tbl_login_attempts" (
  "id"         UUID        NOT NULL DEFAULT gen_random_uuid(),
  "user_id"    UUID        NOT NULL,
  "ip_address" VARCHAR(45),
  "success"    BOOLEAN     NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "tbl_login_attempts_pkey" PRIMARY KEY ("id")
  -- Note: Decoupled relation (relationMode = "prisma"), no physical FK constraint in DB
);
CREATE INDEX "tbl_login_attempts_user_id_created_at_idx"
  ON "tbl_login_attempts"("user_id", "created_at");
```

---

## Key Implementation Details

### Lockout Check in Login Flow

```ts
// auth.service.ts — login(), before credential verification
const user = await findUserByEmail(dto.email);
if (!user) throw new UnauthorizedException('Invalid credentials');

// Check lockout
if (user.lockedUntil && user.lockedUntil > new Date()) {
  throw new LockedException('Account is temporarily locked', {
    code: ErrorCode.ACCOUNT_LOCKED,
    lockedUntil: user.lockedUntil,
  });
}
```

### 2FA Challenge Token (Redis)

```ts
// After successful password verify, if 2FA enabled:
const challengeToken = randomBytes(32).toString('hex');
await redis.setex(
  `totp:challenge:${challengeToken}`,
  300,
  JSON.stringify({ userId: user.id, attempts: 0 })
);
return { mfaRequired: true, challengeToken };
```

### Attempt Tracking on verify2FA

```ts
const raw = await redis.get(`totp:challenge:${challengeToken}`);
if (!raw) throw new UnauthorizedException('Challenge token expired or invalid');

const data = JSON.parse(raw) as { userId: string; attempts: number };
if (data.attempts >= 5) {
  await redis.del(`totp:challenge:${challengeToken}`);
  throw new TooManyRequestsException('Challenge exhausted — please login again');
}

const valid = await totpService.verify(data.userId, dto.totpCode);
if (!valid) {
  data.attempts++;
  await redis.setex(`totp:challenge:${challengeToken}`, 300, JSON.stringify(data));
  throw new UnauthorizedException('Invalid code', { attemptsRemaining: 5 - data.attempts });
}

await redis.del(`totp:challenge:${challengeToken}`);
// → issue full token pair
```

### Password Policy Validation

```ts
// common/utils/password-policy.util.ts
export function validatePassword(
  plain: string,
  policy: { minLength: number; requireUpper: boolean; requireNumber: boolean; requireSpecial: boolean }
): string[] {
  const violations: string[] = [];
  if (plain.length < policy.minLength) violations.push('minLength');
  if (policy.requireUpper && !/[A-Z]/.test(plain)) violations.push('uppercase');
  if (policy.requireNumber && !/[0-9]/.test(plain)) violations.push('number');
  if (policy.requireSpecial && !/[^A-Za-z0-9]/.test(plain)) violations.push('special');
  return violations;
}
```

Policy is loaded from settings before every register/change-password/reset-password call.

### Permissions to Seed

```ts
// 12_security.ts — new permissions
{ code: 'settings.view', name: 'View Settings', module: 'settings' },
{ code: 'settings.edit', name: 'Edit Settings', module: 'settings' },
// Assign both to SUPER_ADMIN and ADMIN roles
```

---

## Frontend Implementation Notes

### Login Flow (TwoFactorChallenge)

1. `LoginPage` calls `POST /auth/login`.
2. If response contains `mfaRequired: true` → render `<TwoFactorChallenge challengeToken={...} />`.
3. If response contains `requires2faSetup: true` → redirect to 2FA setup wizard with `setupToken`.
4. `TwoFactorChallenge` submits to `POST /auth/2fa/verify` → on success, stores tokens and redirects.

### 2FA Setup Wizard (TwoFactorSetupWizard)

Step 1: Call `POST /users/me/2fa/setup` → render QR image (`<img src={qrCodeDataUrl} />`).
Step 2: User enters 6-digit code → `POST /users/me/2fa/confirm` → on success show backup codes.
Step 3: `<BackupCodesDialog>` shows codes with copy-all button. User confirms they saved them.

### Admin Security Settings Page

Single form with all `security.*` settings. On submit: `PATCH /settings/security` with changed fields only.

---

## Test Cases

### Unit Tests

- `totp-encrypt.util.ts`: encrypt → decrypt roundtrip; different IV each call; bad key throws
- `password-policy.util.ts`: each combination of violations; empty violations array for valid password
- `totp.service.ts`: verifyCode with valid/invalid/expired token; verifyBackupCode consumed/unused
- `auth.service.ts` login: lockout 423; wrong password 401; 2FA branch; no-2FA branch

### Integration Tests (Supertest)

- `POST /auth/2fa/verify`: happy path; wrong code × 5 = exhausted; expired challenge
- `POST /users/me/2fa/setup → confirm`: full setup flow; duplicate setup rejected
- `DELETE /users/me/2fa`: requires TOTP; success deletes secret
- `POST /users/me/2fa/backup-codes/regenerate`: success; rejects backup code as confirmation
- `POST /auth/login` lockout: 3 failures → 423; admin unlock → login succeeds
- `PATCH /settings/security`: validation; value persistence; out-of-range rejected
