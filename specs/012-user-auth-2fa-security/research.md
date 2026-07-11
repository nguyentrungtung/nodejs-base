# Research: User Auth & 2FA Security

**Feature**: 012-user-auth-2fa-security
**Date**: 2026-07-06

---

## Decision 1: TOTP Library

**Decision**: Use `otplib` (v12+)
**Rationale**: Actively maintained, full TypeScript support, implements RFC 6238 (TOTP) and RFC 4226 (HOTP), zero native dependencies. Generates secrets compatible with Google Authenticator, Authy, Microsoft Authenticator.
**Alternatives considered**:
- `speakeasy` — widely used but development is slow; last major update 2019
- `node-2fa` — minimal wrapper, less configurable

```ts
import { authenticator } from 'otplib';
const secret = authenticator.generateSecret(); // 20-byte base32
const isValid = authenticator.verify({ token, secret });
const otpAuthUrl = authenticator.keyuri(email, issuerName, secret);
```

---

## Decision 2: QR Code Generation

**Decision**: Use `qrcode` npm package (server-side PNG/SVG/DataURL generation)
**Rationale**: Server generates the QR image and returns a base64 DataURL — avoids shipping a QR library to the frontend, keeps the secret off the client until setup is confirmed.
**Alternatives considered**:
- Frontend QR generation — requires shipping secret to client before confirmation; higher XSS exposure
- Separate QR service — overkill for this feature

---

## Decision 3: TOTP Secret Storage (at-rest encryption)

**Decision**: AES-256-GCM encryption with `TOTP_ENCRYPTION_KEY` environment variable (32 bytes, base64-encoded). Store `iv:authTag:ciphertext` as a single string in `tbl_user_totp_secrets.secret`.
**Rationale**: TOTP secrets are high-value credentials (equivalent to a master password). Storing them encrypted means a DB dump alone is not sufficient to generate valid TOTP codes — attacker also needs the app-level key.
**How it works**:
```ts
// common/utils/totp-encrypt.util.ts
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
const ALGO = 'aes-256-gcm';
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const key = Buffer.from(process.env.TOTP_ENCRYPTION_KEY!, 'base64');
  const cipher = createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}
export function decryptSecret(stored: string): string {
  const [ivHex, tagHex, encHex] = stored.split(':');
  const key = Buffer.from(process.env.TOTP_ENCRYPTION_KEY!, 'base64');
  const decipher = createDecipheriv(ALGO, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(Buffer.from(encHex, 'hex')).toString('utf8') + decipher.final('utf8');
}
```
**Alternatives considered**:
- Plaintext storage — unacceptable for secrets of this sensitivity
- Hashing — TOTP secrets must be retrieved in plaintext to verify codes; hashing is one-way

---

## Decision 4: 2FA Challenge Token Storage

**Decision**: Redis key `totp:challenge:{token}` → JSON `{ userId, attempts }`, TTL 300 seconds (5 minutes).
**Rationale**: Challenge tokens are ephemeral (5-min window), high-read, need atomic increment for attempt counting. Redis fits perfectly — no DB table needed, atomic INCR, automatic expiry.
**Token format**: `crypto.randomBytes(32).toString('hex')` — 64 hex chars, cryptographically random.
**Attempt tracking**: After each failed attempt, `HINCRBY totp:challenge:{token} attempts 1`. If attempts ≥ 5, `DEL totp:challenge:{token}`.
**Alternatives considered**:
- DB table — adds write on every TOTP attempt; overkill for ephemeral data
- JWT — would need a separate revocation mechanism for the 5-attempt invalidation

---

## Decision 5: Backup Code Storage

**Decision**: SHA-256 hash stored in `tbl_totp_backup_codes.code_hash`. Plain codes shown once to user and never stored.
**Format**: 10 codes, each 10 alphanumeric chars (uppercase), grouped `XXXXX-XXXXX` for readability.
**Rationale**: Same pattern as password hashing — we never need to recover the plain code, only verify a match. SHA-256 (not bcrypt) because backup codes are long random strings with high entropy (no brute-force risk from rainbow tables).
**Alternatives considered**:
- bcrypt — unnecessary cost for high-entropy random codes; SHA-256 is sufficient
- Plaintext — unacceptable; DB dump would expose all recovery codes

---

## Decision 6: Account Lockout Implementation

**Decision**: Add `locked_until TIMESTAMPTZ` column to `tbl_users`. Track attempts in `tbl_login_attempts` table. On each failed login: insert row → count recent failures → if >= threshold, set `lockedUntil = now + duration`. On successful login: clear `lockedUntil`, insert success row.
**Rationale**: Checking lockout is a single column read on the User row (fast, already loaded for login). The `tbl_login_attempts` table provides an audit trail for security analysis.
**Lockout window**: Count consecutive failures since last success (not rolling time window) — prevents lockout reset attacks.
**Alternatives considered**:
- Redis counter only — no persistent audit trail; lost on Redis flush
- `failedLoginCount` int column — can get out of sync if process crashes mid-update

---

## Decision 7: Password Policy Enforcement

**Decision**: Read policy from settings (`security.*` keys), validate in `auth.service.ts` before `hashPassword()`. Validation function in `common/utils/password-policy.util.ts`.
**Settings keys** (stored in existing `tbl_settings`):
```
security.require_2fa              boolean  false
security.lockout_enabled          boolean  true
security.lockout_threshold        number   5
security.lockout_duration_min     number   15
security.password_min_length      number   8
security.password_require_upper   boolean  false
security.password_require_number  boolean  true
security.password_require_special boolean  false
security.max_sessions_per_user    number   10
```
**Rationale**: Settings-driven allows runtime policy changes without deployment.

---

## Decision 8: Module Placement

| Feature | Module | Rationale |
|---------|--------|-----------|
| TOTP setup/verify/disable | `auth` | Auth concern; extends login flow |
| Challenge token handling | `auth` | Part of login ceremony |
| Backup code regen | `auth` | Auth credential management |
| Admin force-disable 2FA | `user` | Admin user management action |
| Admin account unlock | `user` | Admin user management action |
| Login attempt tracking | `auth` | Auth concern |
| Security settings CRUD | `settings` | Existing settings module |
| Password policy util | `common/utils/` | Shared across register/change/reset |

---

## Decision 9: 2FA Enforcement UX Flow

**Decision**: When `security.require_2fa = true` and a user without 2FA logs in successfully, the login response includes `{ requires2faSetup: true, setupToken: "..." }` instead of a challenge token. The `setupToken` is a Redis key allowing access only to `POST /api/v1/users/me/2fa/setup` and `POST /api/v1/users/me/2fa/confirm`. After 2FA is enabled, a full token pair is issued.
**Rationale**: Enforces setup without locking the user out entirely — they can complete setup in the same session.

---

## Decision 10: Existing Features — No Changes Needed

The following are already fully implemented and require no modification:
- Register, login, refresh, logout, logout-all
- Forgot/reset password  
- Google/Facebook OAuth (toggle already in `oauth.*` settings)
- User profile management
- Session listing and revocation
- Admin user CRUD, status, export
- RBAC roles/permissions management

Only the login flow (adding lockout check + 2FA branch) and user profile routes (2FA setup endpoints) need extension.
