# Data Model: User Auth & 2FA Security

**Feature**: 012-user-auth-2fa-security
**Date**: 2026-07-06

---

## Existing Models (No Schema Changes)

These models exist and remain unchanged:

| Model | Table | Purpose |
|-------|-------|---------|
| `User` | `tbl_users` | Core user entity |
| `RefreshToken` | `tbl_refresh_tokens` | Active sessions |
| `PasswordReset` | `tbl_password_resets` | Password recovery tokens |
| `EmailVerification` | `tbl_email_verifications` | Email confirm tokens |
| `OAuthProvider` | `tbl_oauth_providers` | Google/Facebook link |
| `Role` | `tbl_roles` | Named permission sets |
| `Permission` | `tbl_permissions` | Atomic capabilities |
| `RolePermission` | `tbl_role_permissions` | Role→Permission join |
| `UserRole` | `tbl_user_roles` | User→Role join |
| `AuditLog` | `tbl_audit_logs` | Immutable audit trail |
| `Setting` | `tbl_settings` | Key/value config store |

---

## Modified Model: User

Add two columns to `tbl_users` for account lockout:

```prisma
model User {
  // ... existing fields ...

  // NEW: account lockout
  lockedUntil   DateTime? @map("locked_until") @db.Timestamptz

  // ... existing relations ...
  loginAttempts  LoginAttempt[]
  totpSecret     UserTotpSecret?
}
```

**Migration SQL**:
```sql
ALTER TABLE "tbl_users"
  ADD COLUMN "locked_until" TIMESTAMPTZ;
```

---

## New Model: UserTotpSecret

Stores the per-user TOTP secret (AES-256-GCM encrypted).

```prisma
model UserTotpSecret {
  id          String    @id @default(uuid())
  userId      String    @unique @map("user_id")
  secret      String    @map("secret")      // AES-256-GCM: "iv:tag:ciphertext"
  enabled     Boolean   @default(false) @map("enabled")
  enabledAt   DateTime? @map("enabled_at") @db.Timestamptz
  createdAt   DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  user        User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  backupCodes TotpBackupCode[]

  @@map("tbl_user_totp_secrets")
}
```

**Key rules**:
- `secret` is NEVER stored plaintext. Always encrypt before write, decrypt before verify.
- A row is created with `enabled = false` during setup initiation.
- `enabled` flips to `true` only after the user successfully verifies the first TOTP code.
- Deleting this row disables 2FA for the user.

---

## New Model: TotpBackupCode

Ten single-use backup codes per user. Hashed with SHA-256.

```prisma
model TotpBackupCode {
  id        String    @id @default(uuid())
  totpId    String    @map("totp_id")
  userId    String    @map("user_id")
  codeHash  String    @map("code_hash")    // SHA-256 of plain backup code (no salt needed — high entropy)
  usedAt    DateTime? @map("used_at") @db.Timestamptz
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz

  totp      UserTotpSecret @relation(fields: [totpId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("tbl_totp_backup_codes")
}
```

**Key rules**:
- 10 codes created per 2FA activation or regeneration event.
- Each code is 10 uppercase alphanumeric chars, formatted `XXXXX-XXXXX` for display.
- Plain codes shown to user ONCE and never stored.
- `usedAt IS NOT NULL` means code is consumed; attempting to reuse returns 401.
- Regenerating backup codes: DELETE all existing rows for user → INSERT 10 new rows.

---

## New Model: LoginAttempt

Audit trail for login attempts. Used to enforce account lockout thresholds.

```prisma
model LoginAttempt {
  id         String   @id @default(uuid())
  userId     String   @map("user_id")
  ipAddress  String?  @map("ip_address") @db.VarChar(45)
  success    Boolean  @map("success")
  createdAt  DateTime @default(now()) @map("created_at") @db.Timestamptz

  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, createdAt])
  @@map("tbl_login_attempts")
}
```

**Lockout algorithm** (runs in `auth.service.ts` after each failed login):
1. Insert failure row into `tbl_login_attempts`.
2. Query: count rows where `userId = ?` AND `success = false` AND `createdAt > lastSuccessAt` (i.e., consecutive failures since last success).
3. If count ≥ `security.lockout_threshold` AND `security.lockout_enabled = true`:
   - Set `tbl_users.locked_until = NOW() + lockout_duration_min * interval '1 minute'`.
   - Dispatch notification email (lockout alert).

**Successful login** (after tokens issued):
1. Insert success row.
2. (Lockout was already checked at login start; if user logged in, lockout was either lifted or not applicable.)

---

## New Settings Keys (in existing `tbl_settings`)

Seed into `tbl_settings` under `group = 'security'`:

| Key | Type | Default | isPublic | Description |
|-----|------|---------|----------|-------------|
| `security.require_2fa` | boolean | `false` | false | Require all users to enroll 2FA |
| `security.lockout_enabled` | boolean | `true` | false | Enable account lockout on failures |
| `security.lockout_threshold` | number | `5` | false | Failed attempts before lockout (3–20) |
| `security.lockout_duration_min` | number | `15` | false | Lockout duration in minutes (5–1440) |
| `security.password_min_length` | number | `8` | false | Minimum password length |
| `security.password_require_upper` | boolean | `false` | false | Require uppercase letter |
| `security.password_require_number` | boolean | `true` | false | Require at least one number |
| `security.password_require_special` | boolean | `false` | false | Require special character |
| `security.max_sessions_per_user` | number | `10` | false | Max concurrent refresh tokens per user |

---

## Redis Keys (ephemeral, no DB)

| Key pattern | TTL | Value | Purpose |
|-------------|-----|-------|---------|
| `totp:challenge:{token}` | 300s | `{ userId, attempts }` (JSON Hash) | 2FA login challenge |
| `totp:setup:{token}` | 300s | `{ userId }` | 2FA enrollment enforcement token |

---

## State Transitions

### UserTotpSecret.enabled
```
[not exist] --initiate setup--> [exist, enabled=false]
            --confirm TOTP--> [exist, enabled=true]
[exist, enabled=true] --user disable (confirm TOTP)--> [deleted]
[exist, enabled=true] --admin force disable--> [deleted]
[exist, enabled=true] --regenerate backup codes--> [same row, new TotpBackupCodes]
```

### User.lockedUntil
```
null --threshold failures--> DateTime (future)
DateTime (future) --time passes--> effectively null (checked at login)
DateTime (past or null) --admin unlock--> null
```

### TotpBackupCode.usedAt
```
null --used for login--> DateTime (consumed, rejected on reuse)
[all codes] --regenerate triggered--> [DELETE all, INSERT 10 new]
```
