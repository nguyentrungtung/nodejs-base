# Quickstart: Verify Backend Stability Fixes

**Feature**: `006-backend-stability-fixes`

## Prerequisites

```bash
cd backend
docker compose up -d  # postgres + redis
npx prisma migrate deploy
npx tsx prisma/seed.ts
npm run dev
```

---

## Verify FIX-C1 — Auth Listener Registered

**Test**: Trigger email verification and confirm welcome email is enqueued.

```bash
# 1. Register a new user
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test-listener@example.com","password":"Test@1234","firstName":"Test","lastName":"User"}'

# 2. In backend logs, find the verification token (or check DB)
# SELECT token FROM tbl_email_verification_tokens WHERE user_id = '<userId>';

# 3. Verify email
curl -X POST http://localhost:3000/api/v1/auth/verify-email \
  -H "Content-Type: application/json" \
  -d '{"token":"<token>"}'

# Expected: Backend logs show "User registered event received" AND "send-welcome-email" job enqueued
# BEFORE fix: second log line never appears
# AFTER fix: both log lines appear
```

---

## Verify FIX-C2 — requireUser() Returns 401 (not 500)

**Test**: Call a protected endpoint without auth token.

```bash
# Without Authorization header — should return 401, not 500
curl -X GET http://localhost:3000/api/v1/users/me
# Expected: {"status":"error","errorCode":"UNAUTHORIZED"} HTTP 401
# BEFORE fix: HTTP 500 (TypeError: Cannot read property 'sub' of undefined)
# AFTER fix: HTTP 401 UNAUTHORIZED
```

---

## Verify FIX-H1 — No 500 on Concurrent Duplicate Email

**Test**: Send concurrent registration requests with the same email.

```bash
# Run 5 concurrent requests (requires GNU parallel or xargs)
for i in {1..5}; do
  curl -s -o /dev/null -w "%{http_code}\n" \
    -X POST http://localhost:3000/api/v1/auth/register \
    -H "Content-Type: application/json" \
    -d '{"email":"dup@example.com","password":"Test@1234","firstName":"A","lastName":"B"}' &
done
wait

# Expected output: exactly one 201, rest are 409
# BEFORE fix: may see 500 errors alongside 409/201
# AFTER fix: only 201 (first) and 409 (rest) — zero 500s
```

---

## Verify FIX-H2 — Settings Cache Coherence

**Test**: Update storage provider setting and confirm storage factory reads same value.

```bash
# 1. Login as admin
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}' | jq -r '.data.accessToken')

# 2. Update storage.provider setting
curl -X PATCH http://localhost:3000/api/v1/settings/storage.provider \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"value":"local"}'

# 3. Read setting back (should come from cache)
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/v1/settings/storage.provider
# Expected: value "local" — same as what was set

# 4. Check backend logs — no inconsistent adapter log should appear
# BEFORE fix: storage factory may read from DB while settings API reads from Redis — different values
# AFTER fix: both read through same cache layer
```

---

## Verify FIX-H3 — Event Listener Errors Don't Crash Server

**Test**: Simulate a queue failure during email verification.

```bash
# 1. Stop Redis (simulates queue unavailability)
docker compose stop redis

# 2. Trigger email verification (same as C1 test)
curl -X POST http://localhost:3000/api/v1/auth/verify-email \
  -H "Content-Type: application/json" \
  -d '{"token":"<any-valid-token>"}'

# 3. Check server is still running
curl http://localhost:3000/api/v1/health
# Expected: server still responds with 200 OK

# 4. Backend logs should show error entry (not crash):
#   "Failed to enqueue welcome email on verification"

# BEFORE fix: unhandled rejection → server process exits
# AFTER fix: error logged, server stays up

# 5. Restart Redis
docker compose start redis
```

---

## Verify FIX-M3 — Folder Depth Guard

**Test**: Insert a circular folder reference and confirm request fails gracefully.

```bash
# 1. Create two folders
TOKEN=... # admin token from above

FOLDER_A=$(curl -s -X POST http://localhost:3000/api/v1/storage/folders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Folder A"}' | jq -r '.data.id')

FOLDER_B=$(curl -s -X POST http://localhost:3000/api/v1/storage/folders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Folder B","parentId":"'$FOLDER_A'"}' | jq -r '.data.id')

# 2. Manually create circular reference in DB
# (psql or Prisma Studio)
# UPDATE tbl_folders SET parent_id = '<FOLDER_B_ID>' WHERE id = '<FOLDER_A_ID>';

# 3. Try to upload file to Folder A (which triggers getFolderDepth)
curl -X POST http://localhost:3000/api/v1/storage/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/tmp/test.txt" \
  -F "folderId=$FOLDER_A"

# Expected: HTTP 422 FOLDER_DEPTH_EXCEEDED within 200ms
# BEFORE fix: request hangs indefinitely
# AFTER fix: 422 error returned immediately
```

---

## TypeScript Compile Check

```bash
cd backend && npx tsc --noEmit
# Expected: 0 errors in files touched by these fixes
```

---

## Summary Checklist

| Fix | Verify Command | Expected Result |
|-----|---------------|-----------------|
| C1 Auth listener | Email verify flow | welcome email job in queue |
| C2 requireUser | GET /users/me no token | HTTP 401 |
| H1 P2002 catch | 5 concurrent registers | 1×201, 4×409, 0×500 |
| H2 Cache coherence | Update + read setting | consistent value |
| H3 Listener try/catch | Kill Redis, verify email | Server stays up, error logged |
| M3 Depth guard | Circular folder in DB | HTTP 422 in <200ms |
