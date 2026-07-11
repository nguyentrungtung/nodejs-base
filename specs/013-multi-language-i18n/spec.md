# Feature Specification: Multi-Language & Internationalization (i18n) Enhancement

**Feature Branch**: `013-multi-language-i18n`

**Created**: 2026-07-06

**Status**: Draft

---

## Context & Current State

The platform currently has a basic i18n foundation in place:

| Layer | Current Mechanism | Gap |
|-------|------------------|-----|
| Backend locale files | `en.json`, `vi.json`, `fr.json` loaded at startup into server memory | `en.json` (468 lines) is ahead of `vi.json`/`fr.json` (380 lines each) — 88 keys untranslated |
| Backend language detection | `Accept-Language` HTTP header only | User's saved locale preference (`tbl_user_profiles.locale`) is **never read** by the server |
| Frontend detection | `localStorage` key `i18nextLng` | Not synced with backend user profile; guest and authenticated sessions diverge |
| Frontend translation fetch | HTTP call to `/api/v1/i18n/{lang}` per language | No browser-level caching headers; full JSON re-fetched on every hard reload |
| URL-based routing | Not implemented | No `/vi/...` or `/en/...` path prefix mechanism |
| Translation hot-reload | Not implemented | Adding/editing translations requires full server restart |
| Admin translation management | Not implemented | Developers must edit raw JSON files to add/fix translations |

This spec defines the enhancements needed to make i18n a first-class, production-ready feature while answering the following product questions:

1. Should the platform support URL-based language prefixes (`/vi/`, `/en/`)?
2. Should each user's language preference be persisted and automatically applied?
3. Does the middleware approach cause performance overhead?
4. Are translation assets cached efficiently?
5. How are caches invalidated when translations are updated?

---

## Clarifications

### Session 2026-07-06

- Q: How does email i18n work with the existing HTML template system (feature 008)? → A: Option B — template HTML body stays as single user-authored version; only subject line and system-defined text variables (button labels, greeting, footer) are translated via locale files. No per-language template duplication.
- Q: Hot-reload behavior in multi-instance deployments? → A: Option B — single-instance hot-reload only; multi-instance propagation via rolling restart. Redis pub/sub broadcast is out of scope.
- Q: Where is the language switcher placed in the UI? → A: Option B — header switcher visible only on public pages (login, register) for guests; authenticated users change language via Settings/Profile page only.

---

## User Scenarios & Testing

### User Story 1 — Authenticated User Language Preference Is Remembered Everywhere (Priority: P1)

An authenticated user selects Vietnamese from the settings page. From that point forward, every device they log in on displays the UI in Vietnamese automatically — without them needing to select it again.

**Why this priority**: User trust. If language preference resets on every login or new device, users feel the setting is broken. This is the most visible and frequently reported pain point in multilingual apps.

**Independent Test**: User A selects `vi` (Vietnamese) in account settings, logs out, logs in from a different browser — the UI loads in Vietnamese immediately.

**Acceptance Scenarios**:

1. **Given** a logged-in user has set locale to `vi`, **When** the page loads (any page), **Then** all UI labels, validation messages, and system notifications appear in Vietnamese.
2. **Given** a user logs in on a new device, **When** the session starts, **Then** the frontend automatically loads the language stored in their profile — without the user selecting it again.
3. **Given** a user changes their locale from `vi` to `en` in settings, **When** the change is saved, **Then** the UI immediately switches to English without a full page reload.
4. **Given** a user's saved locale is `fr` but their browser sends `Accept-Language: en`, **When** the page loads, **Then** the user's saved profile locale (`fr`) takes priority over the browser's preference.

---

### User Story 2 — Guest/Unauthenticated Language Selection Is Persistent Locally (Priority: P2)

A guest visitor changes the display language to Vietnamese using a language switcher visible in the header of the login and register pages. They navigate between public pages, close and reopen the browser tab — the site still shows Vietnamese. Once logged in, language is controlled via the Settings/Profile page.

**Why this priority**: Guest experience is the first impression. A language that resets on navigation destroys trust before the user even registers.

**Independent Test**: Guest selects `vi`, navigates to 5 pages — all remain in Vietnamese. On tab reopen, still Vietnamese.

**Acceptance Scenarios**:

1. **Given** a guest user selects `vi` using the language switcher, **When** they navigate to another page, **Then** the language persists.
2. **Given** a guest user's browser storage has `i18nextLng=vi`, **When** they open the app, **Then** the UI loads in Vietnamese immediately, without a language flash (FOUC).
3. **Given** a guest registers an account with the language set to `vi`, **When** the account is created, **Then** their profile's locale is initialized to `vi` (not the default `en`).

---

### User Story 3 — Translation Assets Load Quickly and Don't Block the UI (Priority: P2)

A user visiting any page sees the translated UI within normal page load time. Translations do not cause a visible flash of untranslated text (FOUC). Repeat visits benefit from cached translations without a network round-trip.

**Why this priority**: Slow or flashing translations feel like a broken app. Even if translated correctly, a visible FOUC destroys the professionalism of the product.

**Independent Test**: Load the login page 5 times — no raw translation keys appear on screen at any point; on 2nd+ loads, the network request for translations is served from cache (304 or cache hit).

**Acceptance Scenarios**:

1. **Given** a user loads any page, **When** the page is rendered, **Then** no raw translation keys (e.g., `auth.INVALID_CREDENTIALS`) are visible — only the translated text.
2. **Given** translations were already fetched in this session, **When** the user navigates to a new page, **Then** no new network request is made for the same language JSON.
3. **Given** translation files have not changed, **When** a returning user loads the app, **Then** the browser serves translations from cache (no re-download).

---

### User Story 4 — System Messages and Emails Match the User's Language (Priority: P3)

When the backend sends a validation error, notification, or email to a user, it uses the user's saved language — not the server's default English.

**Why this priority**: A user who set Vietnamese should not receive English error messages or English emails. Inconsistency undermines trust in the product's quality.

**Independent Test**: User with `locale=vi` triggers a password validation error — the API response `message` field contains the Vietnamese translation of that error.

**Acceptance Scenarios**:

1. **Given** a user with `locale=vi` submits an invalid form, **When** the API returns an error, **Then** the error `message` field is in Vietnamese.
2. **Given** a user with `locale=vi` receives a system email (e.g., email verification), **When** the email is sent, **Then** the email content is in Vietnamese.
3. **Given** no translation exists for a key in `vi`, **When** the system needs that string, **Then** it gracefully falls back to the English version — never exposing a raw translation key.

---

### User Story 5 — Translation Completeness Can Be Verified Without Restarting the Server (Priority: P3)

A developer or translator adds a new translation key to locale files. The updated translations are available to the running application without a server restart.

**Why this priority**: Currently, every translation fix or addition requires a full deployment cycle. For a multilingual product, this significantly slows content quality improvements.

**Independent Test**: Add a new key to `vi.json` → call the reload API → the frontend fetches fresh translations and the new key renders correctly — server never restarted.

**Acceptance Scenarios**:

1. **Given** a locale file is updated, **When** an authorized admin calls the locale reload endpoint, **Then** the server loads the updated translations within 5 seconds.
2. **Given** translations are reloaded, **When** a frontend client next fetches `/api/v1/i18n/vi`, **Then** it receives the updated content (cache invalidated).
3. **Given** a user is viewing the app when a reload occurs, **When** they navigate to a new page, **Then** they receive the updated translations on next fetch.

---

### Edge Cases

- What happens when a user's saved locale (`vi`) is no longer in the supported languages list? → Fall back to `en`.
- What happens if the locale JSON file is malformed? → Keep the last valid version in memory; return 503 for that locale endpoint; do not crash the server.
- What happens if `localStorage` is disabled (private browsing, strict browser settings)? → Fall back to `Accept-Language` header, then default `en`.
- What if a user switches language mid-session while another tab is open? → The active tab updates reactively; no page reload required.
- What if all locale files fail to load on startup? → App starts with empty translations and logs a CRITICAL error; responses fall back to translation keys rather than crashing.
- What about RTL languages in the future? → Spec does not include RTL support; document as out-of-scope for this iteration but design language selection to not break RTL addition later.

---

## Requirements

### Functional Requirements

**Language Detection & Priority Chain**

- **FR-001**: The system MUST resolve a user's display language using this priority order (highest to lowest): (1) authenticated user's saved profile locale, (2) browser/client localStorage preference, (3) `Accept-Language` HTTP header, (4) system default `en`.
- **FR-002**: The system MUST expose an API endpoint for authenticated users to update their locale preference; the change MUST be persisted to their profile immediately.

**Language Switcher UI Placement**

- **FR-015**: A language switcher control MUST be visible on the **login and register pages** (public/guest surfaces) only. It allows guests to select their preferred language before authentication.
- **FR-016**: Authenticated users MUST change their language via the **Settings or Profile page** only. The application header/navbar for authenticated users MUST NOT show a language switcher (language is managed as a profile preference, not a session toggle).
- **FR-003**: When a guest registers an account, the system MUST initialize the user's profile `locale` to the language the guest had selected at the time of registration.

**Translation Asset Delivery**

- **FR-004**: The system MUST serve translation JSON assets with proper HTTP cache headers (e.g., `Cache-Control`, `ETag`) so browsers can cache them and avoid redundant downloads.
- **FR-005**: The system MUST support an admin-only endpoint to reload locale files from disk without restarting the server. Hot-reload applies to the single instance that receives the request; in multi-instance deployments, a rolling restart is the supported mechanism to propagate changes across all instances. Redis-based broadcast reload is out of scope for this iteration.
- **FR-006**: When locale files are reloaded, the system MUST update the ETag of the affected locale endpoint so that browser clients receive a cache-bust signal on their next request — no CDN or Redis invalidation required.
- **FR-007**: The system MUST NOT serve a translation key (e.g., `auth.INVALID_CREDENTIALS`) as a raw string in any user-facing surface (UI or API response). Missing keys MUST fall back to the English version.

**Backend API Response Language**

- **FR-008**: When the authenticated user has a saved locale, the backend MUST use that locale to translate error and success messages in API responses — not rely solely on the `Accept-Language` header.
- **FR-009**: When the system sends transactional emails (verification, password reset, notifications), it MUST use the recipient user's saved locale. Email template HTML body (user-authored content) remains in a single version; only the **subject line** and **system-defined text variables** (e.g., button labels, greeting prefix, footer disclaimer) are translated via locale files. User-typed content inside templates is not translated.

**Translation Completeness**

- **FR-010**: The system MUST maintain translation parity across all supported locales. Any key present in `en.json` MUST have a corresponding entry in every other supported locale file. Missing keys MUST be flagged in a completeness report.
- **FR-011**: The system MUST provide a mechanism (script or admin endpoint) to generate a translation completeness report showing which keys are missing in each locale.

**URL-based Language Routing (Scope Boundary)**

- **FR-012**: URL-path language prefixes (`/vi/`, `/en/`) are **out of scope** for this iteration. The platform uses header + profile + localStorage detection only. This decision is documented here so it can be reversed in a future spec without confusion.

  *Rationale*: URL-based language prefixes provide value in exactly two scenarios: (1) SEO indexing of public pages in multiple languages, and (2) shareable language-specific deep links. Neither applies to this platform:
  - **SEO**: The entire application is behind authentication (`ProtectedRoute`). Search engine crawlers cannot log in, so no indexed page benefits from a language prefix in its URL. The only public routes (`/login`, `/register`, `/maintenance`) do not contain language-specific content worth indexing separately.
  - **Shareable links**: Admin dashboards are rarely shared externally. When they are, recipients log in and their own language preference applies.
  - **Cost**: Adding URL prefixes requires rewriting all frontend route definitions, all internal navigation links, redirect logic for users without a language prefix, and does not affect backend routes at all. High implementation cost for zero user benefit.
  - **Revisit trigger**: If the product adds a public-facing marketing site, documentation portal, or multi-tenant landing pages, create a new spec to address URL-based routing for those surfaces specifically — do not retrofit into the admin dashboard.

**Translation Key Governance**

- **FR-013**: The system MUST define a canonical key naming convention for all translation namespaces: `{module}.{SCREAMING_SNAKE}` for error/system messages, `ui.{section}.{camelCase}` for interface labels.
- **FR-014**: New locale keys MUST be added to all supported locale files simultaneously (not just `en.json`). A CI check MUST flag PRs that add keys to `en.json` without updating all other locale files.

### Key Entities

- **UserLocalePreference**: The `locale` field on `tbl_user_profiles`. Stores the IETF language tag (e.g., `en`, `vi`, `fr`). Updated via user profile API. Read by both backend middleware and frontend initialization.
- **LocaleAsset**: A versioned translation file (`en.json`, `vi.json`, `fr.json`) stored on disk and loaded into server memory. Has a last-loaded timestamp used for cache ETag computation.
- **SupportedLocale**: The enumerated set of enabled languages: currently `en`, `vi`, `fr`. Stored in configuration, not database. Adding a new locale requires adding a locale file and updating this config.
- **TranslationKey**: A dot-path address for a translation string (e.g., `auth.INVALID_CREDENTIALS`). Must exist in all locale files; missing keys fall back to `en`.

---

## Success Criteria

### Measurable Outcomes

- **SC-001**: An authenticated user's language preference is applied automatically within 1 second of login across all pages — without the user manually selecting it again.
- **SC-002**: Translation assets are served with browser caching enabled; on repeat visits, translation network requests result in 304 Not Modified or are served from cache — zero new payload bytes transferred for unchanged translations.
- **SC-003**: Locale hot-reload takes effect within 5 seconds of the admin calling the reload endpoint, with no server restart.
- **SC-004**: Zero raw translation keys (e.g., `ui.sidebar.dashboard`) appear in the user-facing UI under normal operating conditions.
- **SC-005**: Translation completeness is ≥ 98% across all supported locales (no more than 2% of keys missing in any non-English locale). The missing-key report is generated in under 10 seconds.
- **SC-006**: The i18n middleware adds no more than 2ms of overhead per HTTP request, measured under normal load.
- **SC-007**: A user changing their language preference in settings sees the UI update within 1 second — no full page reload required.
- **SC-008**: System API error messages and transactional emails match the authenticated recipient's saved locale in 100% of cases where a translation exists.

---

## Assumptions

- This is a **SaaS admin platform** — all meaningful content is behind authentication. There are no public-facing marketing pages, blog, or documentation portal on this domain. SEO-driven URL language routing (`/vi/`, `/en/`) is therefore permanently out of scope for this application (see FR-012).
- The three supported locales (`en`, `vi`, `fr`) cover the current user base. Adding a new locale (e.g., `de`) follows the same pattern: add a locale file and register the code in the supported list.
- RTL language support (Arabic, Hebrew) is **out of scope** for this iteration.
- The current i18next library (backend and frontend) is retained; this spec defines behavior, not library replacement.
- The platform is not a public SEO-facing site; language detection via URL is therefore not required for search ranking purposes.
- Translation content is managed by developers editing locale JSON files directly (no CMS or translation management system is in scope).
- The "translation completeness CI check" (FR-014) refers to a script that can be run in CI pipelines; it does not require a separate service.
- The `locale` field on user profiles already exists in the database schema; no new migration is needed for storage — only for enforcement and wiring.
- An "admin" in this spec means a user with the `admin` or `super_admin` role; no separate translator role is introduced.
- Email template HTML body is user-authored content (stored in DB via feature 008) and is **not translated** — a single version is used for all locales. Only the system-controlled subject line and fixed text variables (button labels, greeting, footer) pass through the locale system. This avoids N×M template proliferation (N templates × M languages) while still localizing what matters to users.
