# Quickstart & Test Scenarios: User Auth & 2FA Security

**Feature**: 012-user-auth-2fa-security
**Date**: 2026-07-06

---

## Prerequisites

```bash
# Install new backend dependencies
cd backend
npm install otplib qrcode

# Generate TOTP encryption key (run once, add to .env)
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# Add to .env: TOTP_ENCRYPTION_KEY=<output>

# Run new migrations
npx prisma migrate deploy

# Re-seed settings (adds security.* keys)
npx tsx prisma/seeds/12_security.ts
```

---

## Scenario 1 — 2FA Setup & Enable

```bash
# Step 1: Login (no 2FA yet)
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Password1"}' \
  | jq '.data.accessToken'
# → saves ACCESS_TOKEN

# Step 2: Initiate 2FA setup
curl -X POST http://localhost:4000/api/v1/users/me/2fa/setup \
  -H "Authorization: Bearer $ACCESS_TOKEN"
# → { qrCodeDataUrl, manualEntryCode, issuer }
# Scan the QR or enter manualEntryCode in Google Authenticator

# Step 3: Confirm with first TOTP code
curl -X POST http://localhost:4000/api/v1/users/me/2fa/confirm \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"totpCode":"<6-digit code from app>"}'
# → { enabled: true, enabledAt, backupCodes: ["ABCDE-12345",...] }
# SAVE THE BACKUP CODES
```

---

## Scenario 2 — Login with 2FA Enabled

```bash
# Step 1: Password login → receives challenge
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Password1"}'
# → { data: { mfaRequired: true, challengeToken: "abc123..." } }

export CHALLENGE_TOKEN="abc123..."

# Step 2: Submit TOTP code
curl -X POST http://localhost:4000/api/v1/auth/2fa/verify \
  -H "Content-Type: application/json" \
  -d "{\"challengeToken\":\"$CHALLENGE_TOKEN\",\"totpCode\":\"<6-digit>\"}"
# → { data: { accessToken, refreshToken, expiresIn, permissions, user } }

# Verify: wrong code 5 times = challenge invalidated
for i in 1 2 3 4 5; do
  curl -X POST http://localhost:4000/api/v1/auth/2fa/verify \
    -H "Content-Type: application/json" \
    -d "{\"challengeToken\":\"$CHALLENGE_TOKEN\",\"totpCode\":\"000000\"}"
done
# 5th attempt → 429 (or 401 with CHALLENGE_EXHAUSTED)
```

---

## Scenario 3 — Login with Backup Code

```bash
# Use one of the backup codes received during setup
curl -X POST http://localhost:4000/api/v1/auth/2fa/verify \
  -H "Content-Type: application/json" \
  -d "{\"challengeToken\":\"$CHALLENGE_TOKEN\",\"totpCode\":\"ABCDE-12345\"}"
# → full token pair (backup code now consumed)

# Attempt to reuse same backup code
curl -X POST http://localhost:4000/api/v1/auth/2fa/verify \
  -H "Content-Type: application/json" \
  -d "{\"challengeToken\":\"$CHALLENGE_TOKEN_2\",\"totpCode\":\"ABCDE-12345\"}"
# → 401 (backup code already used)
```

---

## Scenario 4 — Backup Code Regeneration

```bash
curl -X POST http://localhost:4000/api/v1/users/me/2fa/backup-codes/regenerate \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"totpCode":"<current 6-digit>"}'
# → { backupCodes: ["NEW1-CODES", ...] }
# All old codes are now invalid
```

---

## Scenario 5 — Account Lockout

```bash
# Enable lockout with threshold=3 (via admin settings)
curl -X PATCH http://localhost:4000/api/v1/settings/security \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"lockoutEnabled":true,"lockoutThreshold":3,"lockoutDurationMin":5}'

# Fail login 3 times
for i in 1 2 3; do
  curl -X POST http://localhost:4000/api/v1/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"user@example.com","password":"WrongPassword"}'
done
# 3rd attempt → 423 { lockedUntil: "2026-07-06T..." }

# Try correct password while locked
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Password1"}'
# → 423 (still locked)

# Admin unlock
curl -X POST http://localhost:4000/api/v1/users/$USER_ID/unlock \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# → 204

# Login now succeeds
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Password1"}'
# → 200 with tokens
```

---

## Scenario 6 — Password Policy Enforcement

```bash
# Set policy
curl -X PATCH http://localhost:4000/api/v1/settings/security \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"passwordMinLength":12,"passwordRequireUpper":true,"passwordRequireSpecial":true}'

# Register with weak password
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"new@example.com","password":"simple","firstName":"Test","lastName":"User"}'
# → 422 { violations: ["minLength", "uppercase", "special"] }

# Register with strong password
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"new@example.com","password":"StrongPass1!","firstName":"Test","lastName":"User"}'
# → 201
```

---

## Scenario 7 — Enforce 2FA System-Wide

```bash
# Admin enables enforcement
curl -X PATCH http://localhost:4000/api/v1/settings/security \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"require2fa":true}'

# User without 2FA logs in
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user-no-2fa@example.com","password":"Password1"}'
# → { requires2faSetup: true, setupToken: "..." }
# User must now complete /users/me/2fa/setup and /users/me/2fa/confirm before getting full tokens
```

---

## Scenario 8 — Admin Force-Disable 2FA (Recovery)

```bash
# User reports they've lost phone AND backup codes
# Admin disables 2FA for them
curl -X DELETE http://localhost:4000/api/v1/users/$USER_ID/2fa \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# → 204

# Audit log records: auth.2fa_admin_disabled for userId
# User can now log in without 2FA challenge and re-enroll
```

---

## Scenario 9 — Max Sessions Enforcement

```bash
# Set max sessions to 2
curl -X PATCH http://localhost:4000/api/v1/settings/security \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"maxSessionsPerUser":2}'

# Login 3 times (3 devices)
for i in 1 2 3; do
  curl -X POST http://localhost:4000/api/v1/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"user@example.com","password":"Password1"}'
done
# 3rd login succeeds, but oldest refresh token is auto-revoked
# User's sessions list shows only 2 active sessions
```
