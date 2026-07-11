# Tasks: Multi-Language & i18n Enhancement

**Input**: Design documents from `specs/013-multi-language-i18n/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/ ✅

**No new packages required** — all dependencies already installed.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to user story from spec.md (US1–US5)

---

## Phase 1: Setup (Shared Type Definitions)

**Purpose**: Create the `LocaleAsset` type that `i18n.service.ts` and `i18n.controller.ts` both depend on.

- [ ] T001 Create `backend/src/modules/i18n/i18n.types.ts` — define `LocaleAsset` interface `{ lang: string; content: Record<string, unknown>; etag: string; loadedAt: Date }` and `LocaleRegistry` interface

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that ALL user stories depend on. Must complete before any user story phase.

**⚠️ CRITICAL**: User story phases cannot start until this phase is complete.

- [ ] T002 Create `backend/src/modules/i18n/i18n.service.ts` — implement `LocaleRegistry` class: load all locale files at startup, compute SHA-256 ETag per locale, expose `get(lang)`, `reload(lang?)`, `getMissingKeys(lang)` methods; export singleton `localeRegistry`
- [ ] T003 [P] Fill `backend/src/locales/vi.json` — add all keys present in `en.json` but missing in `vi.json` (features 009–012: `ui.webhook.*`, `ui.queue.*`, `ui.scheduler.*`, `ui.2fa.*`, `auth.2FA_*`, `notification.*`); use English value with `[VI]` suffix as placeholder
- [ ] T004 [P] Fill `backend/src/locales/fr.json` — same parity fix as T003 but for French; use English value with `[FR]` suffix as placeholder
- [ ] T005 Create `backend/prisma/seeds/11_i18n_permissions.ts` — add RBAC permission `{ code: 'i18n.reload', label: 'Reload i18n locale files', module: 'i18n' }` and assign to `admin` and `super_admin` roles; run seed to apply

**Checkpoint**: LocaleRegistry ready, locale files at parity, RBAC permission seeded → user story work can begin.

---

## Phase 3: User Story 1 — Authenticated Locale Remembered Everywhere (Priority: P1) 🎯 MVP

**Goal**: When a logged-in user loads any page, the UI reflects their saved profile locale automatically — on any device, after any login.

**Independent Test**: User A sets locale to `vi` in profile → logs out → logs in from a new browser tab → UI is immediately in Vietnamese without any manual selection.

### Implementation

- [ ] T006 [US1] Verify `backend/src/modules/i18n/i18n.middleware.ts` — detection config already has `order: ['header']` (confirmed in codebase); confirm no `cookie` or `session` entries exist in the `order` array; confirm `caches: false` is set; no code change required if all three conditions pass — document as verified and close
- [ ] T007 [US1] Modify `frontend/src/shared/hooks/useAuth.ts` — in `login()` success branch call `i18n.changeLanguage(user.locale)`; in `hydrate()` after user profile loaded call `i18n.changeLanguage(user.locale)`; import `i18n` from `@shared/i18n/i18n`
- [ ] T008 [P] [US1] Modify `frontend/src/shared/api/client.ts` — add Axios request interceptor that sets `Accept-Language: {useAuth.getState().user?.locale ?? 'en'}` header on every outbound request
- [ ] T009 [US1] Create `backend/tests/integration/i18n.routes.test.ts` — test that `GET /api/v1/i18n/en` returns 200 with valid JSON and non-empty `ETag` header; test that response includes `Cache-Control` header

**Checkpoint**: Authenticated users now see their saved locale on every page and API responses are translated to their language.

---

## Phase 4: User Story 2 — Guest Language Selection Persists (Priority: P2)

**Goal**: A guest user who selects Vietnamese on the login/register page sees Vietnamese throughout the public flow, and that selection carries into registration as their default locale.

**Independent Test**: Guest opens `/login`, selects `vi` from the language switcher → navigates to `/register` → still Vietnamese → registers → profile locale is `vi`.

### Implementation

- [ ] T010 [US2] Create `frontend/src/shared/ui/LanguageSwitcher.tsx` — render a `<select>` or shadcn `<Select>` with options `{ en: 'English', vi: 'Tiếng Việt', fr: 'Français' }`; on change call `i18n.changeLanguage(lang)` (i18next-browser-languagedetector persists to localStorage automatically); show currently active language as selected
- [ ] T011 [US2] Modify `frontend/src/shared/ui/index.ts` — add `export { LanguageSwitcher } from './LanguageSwitcher'`
- [ ] T012 [US2] Modify `frontend/src/pages/LoginPage.tsx` — import `LanguageSwitcher` and render it in the top-right corner of the login card (above the form, not inside it)
- [ ] T013 [US2] Modify `frontend/src/pages/RegisterPage.tsx` — add `<LanguageSwitcher />` same as login; on form submit, read `i18n.language` and include as `locale` field in the registration POST body

**Checkpoint**: Guests can switch language on public pages; locale preference carries through to the created account.

---

## Phase 5: User Story 3 — Translation Assets Load Fast, No FOUC (Priority: P2)

**Goal**: Translations load without a visible flash of raw keys; repeat visits skip the network round-trip via browser cache.

**Independent Test**: Open `/login` 3 times — no raw keys visible at any point; DevTools Network tab shows 304 Not Modified on 2nd+ loads.

### Implementation

- [ ] T014 [US3] Modify `backend/src/modules/i18n/i18n.controller.ts` — rewrite `getLocale()` to use `localeRegistry.get(lang)` instead of `fs.readFileSync`; set response headers `ETag: asset.etag` and `Cache-Control: public, max-age=3600, must-revalidate`; return 304 if `req.headers['if-none-match'] === asset.etag`
- [ ] T015 [US3] Modify `backend/src/modules/i18n/i18n.routes.ts` — ensure `localeRegistry` is initialized before routes are registered; call `localeRegistry.load()` for all supported locales at module init time
- [ ] T016 [US3] Add test cases to `backend/tests/integration/i18n.routes.test.ts` — verify `GET /api/v1/i18n/vi` returns 200 with `ETag` + `Cache-Control: public` headers; verify second request with matching `If-None-Match` header returns 304 with empty body

**Checkpoint**: Locale assets deliver ETag-based caching; browsers receive 304 on unchanged translations.

---

## Phase 6: User Story 4 — System Messages & Emails Match User's Language (Priority: P3)

**Goal**: API error responses and transactional email subjects are in the authenticated user's saved locale.

**Independent Test**: User with `locale=vi` submits a bad login → API `message` field is in Vietnamese. Same user's verification email subject arrives in Vietnamese.

### Implementation

- [ ] T017 [P] [US4] Add `email.subjects` namespace to all 3 locale files simultaneously — in `backend/src/locales/en.json`: add `"email": { "subjects": { "verification": "Verify your email address", "passwordReset": "Reset your password", "welcome": "Welcome to the platform", "notification": "You have a new notification" } }`; add equivalent translated strings to `vi.json` and `fr.json`
- [ ] T018 [US4] Modify `backend/src/modules/mail/mail.jobs.ts` — replace the 3 hardcoded subject strings with i18next locale calls: line ~18 `'Verify your email address'` → `i18next.t('email.subjects.verification', { lng: recipientLocale ?? 'en' })`; line ~37 `'Reset your password'` → `i18next.t('email.subjects.passwordReset', { lng: recipientLocale ?? 'en' })`; line ~52 `'Welcome to MyApp!'` → `i18next.t('email.subjects.welcome', { lng: recipientLocale ?? 'en' })`; import `i18next` from `'i18next'` directly (singleton — no barrel needed, avoids P7 cross-module violation); add `recipientLocale: string` parameter to each job handler and pass the user's `locale` field from their profile

**Checkpoint**: API error messages and email subjects render in the user's saved locale.

---

## Phase 7: User Story 5 — Hot-Reload Without Server Restart (Priority: P3)

**Goal**: An admin can reload translations from disk in under 5 seconds without restarting the server. Browsers pick up updated translations on next fetch.

**Independent Test**: Add a new key to `vi.json` → call `POST /api/v1/i18n/reload` → `GET /api/v1/i18n/vi` returns new content with a changed ETag → running instance has the new translation.

### Implementation

- [ ] T019 [US5] Add `reloadLocale` handler to `backend/src/modules/i18n/i18n.controller.ts` — read optional `lang` from request body; call `localeRegistry.reload(lang)` which re-reads files from disk and calls `i18next.addResourceBundle(lang, 'translation', content, true, true)` for each reloaded locale; return `{ reloaded: string[], etags: Record<string, string> }`
- [ ] T020 [US5] Add `completenessReport` handler to `backend/src/modules/i18n/i18n.controller.ts` — call `localeRegistry.getMissingKeys(lang)` for each non-English locale; return `{ totalKeys, locales: [{ lang, missingCount, missingKeys, completenessPercent }] }`
- [ ] T021 [US5] Modify `backend/src/modules/i18n/i18n.routes.ts` — add `POST /reload` route protected by `authMiddleware` + `requirePermission('i18n.reload')`; add `GET /completeness` route with same guards; ensure routes are declared before the `/:lang` catch-all to avoid route shadowing
- [ ] T022 [US5] Add integration tests to `backend/tests/integration/i18n.routes.test.ts` — `POST /api/v1/i18n/reload` without auth returns 401; with auth but missing permission returns 403; with admin auth returns 200 and response includes `reloaded` array; `GET /api/v1/i18n/completeness` with admin auth returns `{ totalKeys, locales }` structure
- [ ] T023 [P] [US5] Create `backend/scripts/check-i18n-parity.ts` — script that reads all locale files, flattens nested keys, diffs against `en.json`, prints missing keys per locale, exits with code 1 if any locale has missing keys; add `"check:i18n": "ts-node scripts/check-i18n-parity.ts"` to `backend/package.json` scripts

**Checkpoint**: Admins can hot-reload translations; CI can gate on parity via `npm run check:i18n`.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T024 [P] Update `docs/CHANGELOG.md` — add entry for feature 013: per-user locale sync, ETag caching, hot-reload, LanguageSwitcher on public pages, email subject i18n
- [ ] T025 [P] Verify `backend/src/modules/i18n/i18n.middleware.ts` — confirm `caches: false` on detection (no side-effects from caching detected language); confirm `fallbackLng: 'en'` is set so missing keys always fall back silently
- [ ] T026 Run `npm run check:i18n` from `backend/` — confirm exit 0 (all locales at parity after T003/T004/T017)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 (T001 provides the type for T002) — BLOCKS all user stories
- **Phase 3 (US1)**: Depends on Phase 2 complete
- **Phase 4 (US2)**: Depends on Phase 2 complete — independent of Phase 3
- **Phase 5 (US3)**: Depends on Phase 2 (T002 `LocaleRegistry` needed) — independent of Phases 3–4
- **Phase 6 (US4)**: Depends on Phase 2 (locale parity T003/T004) — independent of Phases 3–5
- **Phase 7 (US5)**: Depends on Phase 2 (T002 `LocaleRegistry` needed for reload) and Phase 5 (ETag logic must exist)
- **Phase 8 (Polish)**: Depends on all prior phases

### User Story Dependencies

- **US1 (P1)**: After Foundational — no dependency on US2, US3, US4, US5
- **US2 (P2)**: After Foundational — no dependency on US1, US3, US4, US5
- **US3 (P2)**: After Foundational — no dependency on US1, US2
- **US4 (P3)**: After Foundational — no dependency on US1–US3
- **US5 (P3)**: After Foundational + US3 (shares `LocaleRegistry` + ETag logic)

### Parallel Opportunities

- T003 + T004: Run in parallel (different locale files)
- T007 + T008: Run in parallel (different files)
- T010 + T014: Run in parallel (FE + BE, no shared files)
- T017 + T023: Run in parallel (locale files + script)
- T019 + T020 + T023: Can be drafted in parallel (different handlers)
- T024 + T025 + T026: All polish tasks are independent

---

## Parallel Example: Phase 2 (Foundational)

```
T002: Create i18n.service.ts (LocaleRegistry)
  ↕ (parallel)
T003: Fill vi.json missing keys
  ↕ (parallel)
T004: Fill fr.json missing keys
  ↕ (parallel)
T005: Create seeder 11_i18n_permissions.ts
```

## Parallel Example: User Story 3

```
T014: Enhance i18n.controller.ts (ETag headers)
  ↕ (parallel, different concern)
T015: Update i18n.routes.ts (registry init)
```

---

## Implementation Strategy

### MVP First (US1 Only — 4 tasks after Foundational)

1. Complete Phase 1 (T001)
2. Complete Phase 2 (T002, T003, T004, T005)
3. Complete Phase 3 / US1 (T006, T007, T008, T009)
4. **STOP and VALIDATE**: Authenticated user sees Vietnamese on login from new device
5. Proceed to US2, US3, US4, US5 incrementally

### Incremental Delivery

| Step | Tasks | Deliverable |
|------|-------|-------------|
| Foundation | T001–T005 | Types + registry + parity fix + seeder |
| MVP | T006–T009 | Authenticated locale sync (SC-001) |
| +Guest UX | T010–T013 | Language switcher on login/register (US2) |
| +Caching | T014–T016 | ETag browser cache, no FOUC (US3, SC-002) |
| +Email i18n | T017–T018 | Email subjects in user's locale (US4) |
| +Hot-reload | T019–T023 | Admin reload + CI parity check (US5) |
| Polish | T024–T026 | CHANGELOG, verification |

---

## Notes

- No new npm packages — all dependencies already installed
- T003/T004: Use `[VI]` / `[FR]` suffix on English placeholders so they're identifiable as needing human translation
- T021: Route order critical — `POST /reload` and `GET /completeness` must be declared BEFORE `GET /:lang` in the router file
- T015: `localeRegistry.load()` must run during app startup (in `i18nMiddleware` init or `app.ts` boot sequence), not on first request
- T007: Import i18n as `import i18n from '@shared/i18n/i18n'` — default export
