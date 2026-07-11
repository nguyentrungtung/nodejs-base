# Data Model: Multi-Language & i18n Enhancement

**Feature**: 013-multi-language-i18n | **Date**: 2026-07-06

---

## No Schema Changes Required

The database schema already has everything needed:

```sql
-- tbl_user_profiles already has:
locale   VARCHAR NOT NULL DEFAULT 'en'
```

`PATCH /api/v1/users/me` already persists locale updates via `updateProfile()`.

---

## In-Memory: LocaleRegistry Singleton

This is a server-side singleton (not persisted to DB or Redis). Lives in `i18n.service.ts`.

```typescript
interface LocaleAsset {
  lang: string;                       // 'en' | 'vi' | 'fr'
  content: Record<string, unknown>;   // parsed translation JSON
  etag: string;                       // sha256 of JSON.stringify(content)
  loadedAt: Date;                     // last disk read timestamp
}

class LocaleRegistry {
  private assets: Map<string, LocaleAsset>;

  // Initialised at app startup; updated on hot-reload
  load(lang: string): void;           // reads from disk, computes ETag
  get(lang: string): LocaleAsset | undefined;
  reload(lang?: string): string[];    // returns reloaded lang codes
  getMissingKeys(lang: string): string[];  // diff against 'en' keys (flat)
}
```

**Singleton export**:
```typescript
// src/modules/i18n/i18n.service.ts
export const localeRegistry = new LocaleRegistry();
```

---

## Locale File Schema (JSON)

All locale files follow this namespace structure (current + new keys):

```
{
  "auth": { ... },           // Error codes for auth flows
  "user": { ... },           // Error codes for user flows
  "rbac": { ... },           // Role/permission messages
  "settings": { ... },       // Settings messages
  "storage": { ... },        // File upload messages
  "validation": { ... },     // Form validation messages
  "common": { ... },         // Generic errors
  "ui": {
    "sidebar": { ... },
    "webhook": { ... },      // Added in feature 010 — missing in vi/fr
    "queue": { ... },        // Added in feature 009 — missing in vi/fr
    "scheduler": { ... },    // Added in feature 009 — missing in vi/fr
    "2fa": { ... },          // Added in feature 012 — missing in vi/fr
    ...
  },
  "email": {                 // NEW — added in this feature
    "subjects": {
      "verification": "...",
      "passwordReset": "...",
      "welcome": "...",
      "notification": "..."
    }
  },
  "notification": { ... }    // Added in feature 011 — missing in vi/fr
}
```

**Key naming rules** (FR-013, existing + enforced going forward):
- Error/system messages: `{module}.{SCREAMING_SNAKE_CASE}` → `auth.INVALID_CREDENTIALS`
- UI labels: `ui.{section}.{camelCase}` → `ui.sidebar.dashboard`
- Email subjects: `email.subjects.{camelCase}` → `email.subjects.passwordReset`

---

## Frontend State

No new state management required.

**Existing state used:**
```typescript
// useAuth store (Zustand) — already has:
user.locale: string   // 'en' | 'vi' | 'fr' — read after login/hydrate

// i18next instance — already has:
i18n.language: string   // current active language
i18n.changeLanguage(lang: string): Promise<void>
i18n.t(key: string, options?: { lng?: string }): string
```

**New interaction** (added by this feature):
```typescript
// After login / hydrate: sync auth store locale to i18next
i18n.changeLanguage(user.locale);

// On every API request (Axios interceptor):
config.headers['Accept-Language'] = useAuth.getState().user?.locale ?? 'en';
```
