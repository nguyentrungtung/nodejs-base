# Bug Analysis: Unexpected Session Logout After 2–3 Minutes

**Reported**: 2026-06-22  
**Severity**: CRITICAL — user cannot stay logged in  
**Status**: FIXED (see solution section)

---

## Symptom

After logging in successfully, the user is redirected to the `/login` page after approximately 2–3 minutes with no explicit logout action.

---

## Root Cause Analysis (3 compounding bugs)

### Bug 1 — Refresh token is never stored (PRIMARY CAUSE)

**Where**: `backend/src/modules/auth/auth.controller.ts` · `login` handler  
**What**: The backend returns `{ accessToken, refreshToken, ... }` as JSON. The controller never calls `res.cookie(...)` — so the `refreshToken` is **never set as an HttpOnly cookie**.  
**Effect**: The frontend receives the refresh token in the response body but `useAuth.login()` only reads `accessToken`, `user`, `permissions`. The `refreshToken` is silently discarded. There is no way to renew the session.

```
Login response body → includes refreshToken ✓
Cookie header set?  → NO ✗
Frontend stores refreshToken anywhere? → NO ✗
```

### Bug 2 — `hydrate()` always fails (SECONDARY CAUSE)

**Where**: `frontend/src/shared/hooks/useAuth.ts` · `hydrate()` + `backend/src/modules/auth/auth.routes.ts` · `POST /refresh`  
**What**: On every page load / HMR reload, `AuthProvider` calls `hydrate()` which sends `POST /api/v1/auth/refresh` with an **empty body** `{}`. The backend route has `validate(refreshSchema)` middleware which requires `{ refreshToken: string }` in the body — this fails with **422 Unprocessable Entity** on every call.  
**Effect**: `hydrate()` always throws → `catch` block sets `isAuthenticated = false` → `ProtectedRoute` redirects to `/login`.

```
Frontend sends:  POST /api/v1/auth/refresh  body: {}
Backend expects: body.refreshToken = required string
Result:          422 Validation Error → hydrate() throws → redirect to /login
```

### Bug 3 — Vite HMR resets in-memory access token (TRIGGER)

**Where**: `frontend/src/shared/api/client.ts`  
**What**: The access token is stored as a module-level variable `let _accessToken: string | null = null`. When Vite's Hot Module Replacement re-evaluates the module (triggered by any file change during development), this variable resets to `null`.  
**Effect**: After ~2–3 minutes (the first file save after login), `_accessToken` becomes `null` → every API call returns 401 → 401 interceptor tries to refresh → refresh fails (Bug 2) → `clearAuth()` + `window.location.href = '/login'`.

```
HMR fires (file save) → module re-evaluated → _accessToken = null
Next API call → 401 → interceptor calls POST /refresh with empty body
→ 422 → clearAuth() → window.location.href = '/login'
```

### Bug 4 — `logout()` also silently fails (ADDITIONAL)

**Where**: `frontend/src/shared/hooks/useAuth.ts` · `logout()` calls `/auth/logout` with no body  
**What**: The logout route has `validate(refreshSchema, 'body')` requiring `refreshToken` in body. Frontend sends empty body → 422. The `finally` block still clears auth state so the user APPEARS logged out, but the refresh token is never revoked in the database — it remains valid for 7 days.  
**Effect**: Security hole — old refresh tokens accumulate and are never invalidated.

---

## Test Cases

### TC-001: Session persists after page reload
```
GIVEN  user has logged in successfully
WHEN   user reloads the page (F5)
THEN   user remains on the authenticated page (not redirected to /login)
AND    user data and permissions are restored
```

### TC-002: Session persists after Vite HMR
```
GIVEN  user is logged in on dev server
WHEN   any source file is saved triggering HMR
THEN   user remains authenticated
AND    no redirect to /login occurs
```

### TC-003: Access token auto-refreshes on 401
```
GIVEN  user is logged in with an expired access token
WHEN   any authenticated API request is made
THEN   the 401 interceptor silently obtains a new access token
AND    the original request is retried and succeeds
AND    the user is NOT redirected to /login
```

### TC-004: Refresh token rotated after refresh
```
GIVEN  user refreshes the token (via interceptor or hydrate)
WHEN   POST /api/v1/auth/refresh is called
THEN   old refresh token is revoked in DB
AND    a new HttpOnly cookie with new refresh token is set
AND    response body contains new accessToken (no refreshToken in body)
```

### TC-005: Logout revokes refresh token
```
GIVEN  user is logged in
WHEN   user clicks logout
THEN   POST /api/v1/auth/logout succeeds (200)
AND    refresh_token cookie is cleared
AND    refresh token is revoked in DB (cannot be reused)
AND    user is redirected to /login
```

### TC-006: Cookie is HttpOnly and Secure in production
```
GIVEN  NODE_ENV=production
WHEN   user logs in
THEN   Set-Cookie: refresh_token; HttpOnly; Secure; SameSite=Lax
```

### TC-007: Stolen refresh token (cookie) is detected
```
GIVEN  an attacker somehow obtains a valid refresh token
WHEN   attacker uses the token to call POST /auth/refresh
AND    the real user also tries to refresh (token reuse scenario)
THEN   all sessions for that user are revoked
AND    both users are forced to log in again
```

---

## Solution

### Design: HttpOnly Cookie for Refresh Token

The refresh token must be stored as a **server-set HttpOnly cookie**, never exposed in the response body to JavaScript. This is the standard secure pattern (used by Auth0, Supabase, etc.).

```
Login:
  backend → Set-Cookie: refresh_token=...; HttpOnly; Secure; SameSite=Lax; Path=/
  backend → body: { accessToken, expiresIn, user, permissions }   (NO refreshToken)
  frontend → stores accessToken in memory only

Refresh:
  frontend → POST /api/v1/auth/refresh  (no body, cookie sent automatically)
  backend  → reads req.cookies.refresh_token
  backend  → rotates token → Set-Cookie: refresh_token=<new>
  backend  → body: { accessToken, expiresIn, user, permissions }

Logout:
  frontend → POST /api/v1/auth/logout   (no body needed for refreshToken)
  backend  → reads req.cookies.refresh_token, revokes it in DB
  backend  → res.clearCookie('refresh_token')
```

### Files Changed

| File | Change |
|------|--------|
| `backend/src/modules/auth/auth.controller.ts` | `login`: set cookie; `refresh`: read cookie + set new cookie; `logout`: read cookie + clear cookie |
| `backend/src/modules/auth/auth.routes.ts` | Remove `validate(refreshSchema)` from `POST /refresh` and `validate(refreshSchema, 'body')` from `POST /logout` |

---

## What Was NOT Changed

- `frontend/src/shared/hooks/useAuth.ts` — `hydrate()` already sends `POST /refresh` with no body and `withCredentials: true`; this is the correct shape once the backend uses cookies
- `frontend/src/shared/api/client.ts` — 401 interceptor already sends `POST /refresh` with no body and `withCredentials: true`; correct after backend fix
- `ACCESS_TOKEN_TTL = 900` — 15 min is appropriate; Bug 3 (HMR) was the real trigger in dev
