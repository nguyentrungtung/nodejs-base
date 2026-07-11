# Data Model: Social Login OAuth2

**Feature**: `005-social-login-oauth2`
**Date**: 2026-06-25

---

## Existing Models (no changes needed)

### `OAuthProvider` (`tbl_oauth_providers`) — ALREADY EXISTS

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID | Logical Link → tbl_users (relationMode = 'prisma', logical cleanup via DeletePipeline) |
| provider | VARCHAR | `'google'` \| `'facebook'` |
| provider_id | VARCHAR | Provider's user ID |
| access_token | TEXT NULL | OAuth access token (optional storage) |
| refresh_token | TEXT NULL | |
| expires_at | TIMESTAMPTZ NULL | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique constraint**: `(provider, provider_id)`

---

## Schema Changes

### 1. `tbl_users` — Add `avatar_url` column (NEW MIGRATION)

```prisma
model User {
  // ... existing fields ...
  avatarUrl  String?   @map("avatar_url")  // NEW: URL from OAuth provider
  // ...
}
```

**Migration SQL**:
```sql
ALTER TABLE tbl_users ADD COLUMN avatar_url TEXT NULL;
```

**Logic**: Populated only during `oauthLogin` on first user creation. Not overwritten on subsequent logins. If user uploads a profile picture (`avatarFileId` is set), that takes precedence in the UI.

---

## New Settings (seeded, no schema change)

Added to `tbl_settings` via `05_settings.ts`:

| key | type | group | isPublic | default |
|-----|------|-------|----------|---------|
| `oauth.google.enabled` | boolean | oauth | **true** | `false` |
| `oauth.google.client_id` | string | oauth | false | `''` |
| `oauth.google.client_secret` | string | oauth | false | `''` |
| `oauth.facebook.enabled` | boolean | oauth | **true** | `false` |
| `oauth.facebook.app_id` | string | oauth | false | `''` |
| `oauth.facebook.app_secret` | string | oauth | false | `''` |

`isPublic: true` for `enabled` flags → returned by `GET /api/v1/settings/public` → frontend can show/hide buttons without auth.

---

## Domain Events (additions)

Added to `DomainEvents` interface in `backend/src/common/events/domain-events.ts`:

```typescript
'user.oauth_registered': {
  userId: string;
  email: string;
  firstName: string;
  provider: 'google' | 'facebook';
};
```

---

## Profile Response Shape

`GET /api/v1/users/me` (or `/api/v1/users/:id`) will include:

```typescript
{
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
  avatarFileId: string | null;
  avatarUrl: string | null;          // NEW: OAuth avatar URL
  hasPassword: boolean;              // NEW: derived from passwordHash !== null
  linkedProviders: string[];         // NEW: e.g. ['google']
  // ... other existing fields
}
```

**Source**: `hasPassword` derived in service layer. `linkedProviders` from `tbl_oauth_providers WHERE user_id = ?`. `avatarUrl` from `tbl_users.avatar_url`.
