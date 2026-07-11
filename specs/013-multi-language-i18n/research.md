# Research: Multi-Language & i18n Enhancement

**Feature**: 013-multi-language-i18n | **Date**: 2026-07-06

All research questions resolved via codebase inspection. No external agents required.

---

## R1 — Backend Per-Request Locale Resolution

**Decision**: Frontend sets `Accept-Language: {userLocale}` on every API call via Axios interceptor. Backend i18next middleware (already reading `Accept-Language`) picks it up automatically.

**Rationale**: The login API already returns `user.locale` in the response body. The frontend auth store (`useAuth`) already has `user.locale`. No DB lookup per request, no JWT claim change, no extra API call.

**Alternatives Rejected**:
- *Embed locale in JWT*: Stale locale if user updates preference without re-login. Requires re-signing tokens.
- *DB lookup in i18n middleware*: Adds 1 DB query to every authenticated request. Unnecessary when frontend can simply send the header.

---

## R2 — ETag Strategy for Translation Assets

**Decision**: `sha256(JSON.stringify(localeContent))` computed at startup and on hot-reload. Returned as `ETag` response header. `Cache-Control: public, max-age=3600, must-revalidate`.

**Rationale**: Content-hash ETag is deterministic across server restarts. Browser caches for 1 hour, then revalidates. On hot-reload the hash changes, causing browsers to re-download.

**Alternatives Rejected**:
- *mtime-based ETag*: Unreliable on container restarts (filesystem timestamps may change). Fails for multi-instance.
- *Redis ETag store*: Overkill for this feature; in-memory is sufficient for single-instance.

---

## R3 — Hot-Reload Scope

**Decision**: Single-instance only. `POST /api/v1/i18n/reload` calls `i18next.addResourceBundle(lang, 'translation', content, true, true)` for each locale, then recomputes ETag in `LocaleRegistry`.

**Rationale**: Spec FR-005 explicitly scopes to single-instance. Multi-instance propagation via rolling restart.

**Alternatives Rejected**: Redis pub/sub broadcast — out of scope per FR-005 / clarification session.

---

## R4 — Frontend Locale Sync Timing

**Decision**: Call `i18n.changeLanguage(user.locale)` immediately inside `useAuth.login()` after the success response. Also in `useAuth.hydrate()` when session is restored on page load.

**Rationale**: `user.locale` is in the login/hydrate response. `i18n.changeLanguage()` for a pre-loaded language is synchronous. SC-001 (within 1s) is easily met.

**Key implementation note**: i18next-http-backend loads translation JSON lazily on first `changeLanguage()` call if not cached. Backend must have `GET /api/v1/i18n/:lang` serving with correct CORS headers.

---

## R5 — Guest Locale on Registration

**Decision**: `RegisterPage` reads `i18n.language` at form submit and includes `locale` in the POST body. Backend `createUser` DTO already accepts optional `locale` field.

**Rationale**: No schema change needed. Frontend has the locale in i18next state.

---

## R6 — Email Subject i18n Keys

**Required new keys** (add to all locale files):

```json
{
  "email": {
    "subjects": {
      "verification": "Verify your email address",
      "passwordReset": "Reset your password",
      "welcome": "Welcome to the platform",
      "notification": "You have a new notification"
    }
  }
}
```

**How email service uses it**: `i18next.t('email.subjects.verification', { lng: recipientLocale })` — uses `lng` option to override the global locale for a single translation call. Falls back to `en`.

---

## R7 — RBAC Permission for Hot-Reload

**Decision**: Permission code `i18n.reload`. Assigned to `admin` and `super_admin` roles. Protected by existing `requirePermission('i18n.reload')` RBAC middleware pattern.

---

## R8 — Missing Keys Analysis

**Gap**: `en.json` has 468 lines, `vi.json` and `fr.json` have 380 lines each. ~88 missing key-lines per non-English locale.

**Missing key categories** (from codebase feature history):
- `ui.webhook.*` — added in feature 010
- `ui.queue.*` / `ui.scheduler.*` — added in feature 009
- `ui.2fa.*` / `auth.2FA_*` error codes — added in feature 012
- `email.subjects.*` — not yet in any locale file (all 3 need these)
- `notification.*` keys — added in feature 011

**Strategy for vi/fr**: For technical/UI keys use EN value as placeholder with `[VI]`/`[FR]` suffix so they're visually identifiable in dev. Production translations should be provided by human translators. The CI parity check will enforce parity going forward.
