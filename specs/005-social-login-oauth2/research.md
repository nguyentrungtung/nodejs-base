# Research: Social Login OAuth2

**Feature**: `005-social-login-oauth2`
**Date**: 2026-06-25

---

## R1 — Dynamic Passport Strategy Credentials

**Question**: Passport strategies are registered once at startup with static clientID/clientSecret. How do we support runtime credential updates from DB settings without server restart?

**Decision**: Two-layer approach:
1. **Enabled guard**: Express middleware `requireOAuthEnabled(provider)` reads `oauth.{provider}.enabled` from settings repo (Redis-cached, invalidated on write) before passport.authenticate. Returns 503 if disabled.
2. **Credential hot-reload**: Listen to `setting.updated` domain event. When `oauth.google.*` or `oauth.facebook.*` key changes → call `registerOAuthStrategies()` to re-register strategies via `passport.use('google', new GoogleStrategy(...))`. Passport overwrites the existing strategy in place.

**Rationale**: Guard satisfies FR-011 (disabled providers return error). Hot-reload satisfies FR-008 (changes take effect in ≤60s — actually immediate since cache is invalidated on write). No restart required.

**Alternatives considered**:
- Wrapping each passport callback to fetch credentials per-request (breaks GoogleStrategy's internal token exchange)
- Polling DB every 60s (unnecessary — event-driven is cleaner)
- Requiring restart on credential change (rejected — violates FR-008)

---

## R2 — Profile Display for OAuth-Only Users

**Question**: User created via OAuth has `passwordHash=null`. What should the profile page show?

**Decision**:
- Backend returns `hasPassword: boolean` (derived from `passwordHash !== null`) on the user profile response
- Backend returns `linkedProviders: string[]` (e.g., `['google']`) — queried from `tbl_oauth_providers`
- Frontend: if `hasPassword=false` → hide "Change Password" section, show "Linked Accounts" section instead
- Avatar: stored as `avatarUrl` string column on User (new migration); shown as `<img src={avatarUrl}>` when `avatarFileId` is null

**Rationale**: Minimal schema change (one column). Clear separation between file-based avatars (internal upload) and URL-based avatars (OAuth providers). If user later uploads a profile picture, `avatarFileId` takes precedence.

**Alternatives considered**:
- Creating a `File` record pointing to the OAuth avatar URL (complex, mixed concerns)
- Using `displayName` as the avatar storage (wrong field, incorrect semantics)

---

## R3 — Client Secret Masking

**Question**: FR-009 requires Client Secret to be stored and displayed masked — never readable after save.

**Decision**:
- Store raw secret in DB (already encrypted at rest via Postgres/disk encryption)
- In `GET /api/v1/settings` and `GET /api/v1/settings/:key`: if `key` matches `*.secret` or `*.password` → return `value: "***"` instead of actual value
- Apply masking in `settings.service.ts` `getSetting()` / `listSettings()` via a `maskSensitive(key, value)` helper
- Seed values use empty string `''` as default (prompts admin to configure)
- `oauth.google.client_secret` and `oauth.facebook.app_secret` are in the `oauth` group with `isPublic: false`

**Rationale**: Masking at service layer prevents accidental exposure in any API response. Admin can overwrite by submitting new value; empty submission is ignored (keep existing).

**Alternatives considered**:
- Encrypting value in DB (requires key management, adds complexity beyond current scope)
- Returning null instead of `"***"` (less clear to frontend whether value is set or not)

---

## R4 — OAuth Event Naming

**Question**: Should OAuth user creation emit `user.registered` or a separate event?

**Decision**: Emit `user.oauth_registered` (new event type) separately from `user.registered`. Existing `user.registered` continues to fire only for email/password registrations.

**Rationale**: Notification module may want to send different welcome messages for OAuth vs email signup. Audit log should distinguish the source. Modular architecture: auth module emits; notification module subscribes with appropriate handler.

**Alternatives considered**:
- Adding `source: 'oauth' | 'email'` to `user.registered` payload (breaks existing handlers that don't expect new field)
- Emitting both events (double notification risk)

---

## R5 — Avatar URL Storage

**Question**: Where to store the OAuth avatar URL (e.g., `https://lh3.googleusercontent.com/...`)?

**Decision**: Add `avatar_url TEXT NULL` column to `tbl_users` via Prisma migration. In `oauthLogin`, set `avatarUrl` when creating a new user. Profile API includes `avatarUrl` in response. Frontend uses `avatarUrl` as fallback when `avatarFileId` is null.

**Rationale**: Clean, queryable, correct semantics. Separate from file-based avatars.

**Existing state**: `tbl_users` has `avatar_file_id` (FK to `tbl_files`). No `avatar_url` column exists — migration required.
