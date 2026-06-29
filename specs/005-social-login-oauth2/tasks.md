# Tasks: Social Login OAuth2 (Google & Facebook)

**Feature**: `005-social-login-oauth2`
**Input**: `specs/005-social-login-oauth2/`
**Branch**: `005-social-login-oauth2`

**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

**Organization**: Tasks grouped by user story (US3 Admin Config → US1 Google Login → US2 Facebook Login)
Note: US3 is P1 prerequisite that enables both login providers. Implemented first so US1/US2 have the DB config foundation.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (no shared file dependencies)
- **[US1]**: Google Login story
- **[US2]**: Facebook Login story
- **[US3]**: Admin OAuth Settings story

---

## Phase 1: Setup

**Purpose**: Confirm dependencies and working environment

- [X] T001 Verify backend dependencies passport-google-oauth20 and passport-facebook are installed in backend/package.json (read only — no action if present)
- [X] T002 Confirm prisma/schema.prisma has OAuthProvider model and tbl_oauth_providers table exists (no migration needed for this model)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema migration, settings seed, domain events, and settings service hardening — required before all user story work

**⚠️ CRITICAL**: All Phase 3+ work depends on these tasks

- [X] T003 Add `avatarUrl String? @map("avatar_url")` field to User model in `backend/prisma/schema.prisma` (after avatarFileId field)
- [X] T004 Run `cd backend && npx prisma migrate dev --name add_avatar_url_to_users` to generate and apply migration
- [X] T005 [P] Add 6 oauth.* settings entries to `backend/prisma/seeds/05_settings.ts` — oauth.google.enabled (boolean, isPublic:true), oauth.google.client_id (string, isPublic:false), oauth.google.client_secret (string, isPublic:false), oauth.facebook.enabled (boolean, isPublic:true), oauth.facebook.app_id (string, isPublic:false), oauth.facebook.app_secret (string, isPublic:false) — all group:'oauth', default values: enabled=false, strings=''
- [X] T006 [P] Add `'user.oauth_registered': { userId: string; email: string; firstName: string; provider: 'google' | 'facebook' }` to DomainEvents interface in `backend/src/common/events/domain-events.ts`
- [X] T007 Add `MASKED_SETTING_KEYS` Set and `maskSensitive()` helper to `backend/src/modules/settings/settings.service.ts` — masked keys: oauth.google.client_secret, oauth.facebook.app_secret, smtp.password, email.api_key, email.secret_key, storage.secret_key; apply maskSensitive() in getSetting() and listSettings() return values
- [X] T008 Add skip-empty-string guard in `updateSetting()` in `backend/src/modules/settings/settings.service.ts` — if MASKED_SETTING_KEYS.has(key) && dto.value === '' then return existing setting without updating
- [X] T009 Verify `setting.updated` domain event is emitted in `updateSetting()` in `backend/src/modules/settings/settings.service.ts` — if not present, add `eventBus.emit('setting.updated', { key, oldValue, newValue, updatedBy })` after upsert

**Checkpoint**: Prisma migration applied, 6 oauth settings seeded, domain events typed, secrets masked — foundation ready

---

## Phase 3: User Story 3 — Admin OAuth Settings UI (Priority: P1)

**Goal**: Admin can enable/disable Google and Facebook OAuth and configure credentials from the Settings UI without restarting the server

**Independent Test**: Admin logs in → Settings → Social Auth tab → enters Google Client ID and enables Google → navigates to Login page → Google button appears. Enter wrong credentials → disable → button disappears within page refresh.

### Implementation for User Story 3

- [X] T010 [US3] Create `backend/src/modules/auth/oauth/oauth-strategy-loader.ts` — export `registerOAuthStrategies()` that reads credentials from settings repository (oauth.google.client_id, oauth.google.client_secret, oauth.facebook.app_id, oauth.facebook.app_secret) with env var fallback, then calls passport.use('google', new GoogleStrategy(...)) and passport.use('facebook', new FacebookStrategy(...)) only when credentials are non-empty
- [X] T011 [US3] Create `backend/src/modules/auth/oauth/oauth-guard.middleware.ts` — export `requireOAuthEnabled(provider: 'google' | 'facebook')` returning async Express middleware that reads oauth.{provider}.enabled from settings repository; returns 503 with fail() response if disabled or not found, calls next() if enabled
- [X] T012 [US3] Update app startup in `backend/src/app.ts` (or server entry point) — import registerOAuthStrategies, call `await registerOAuthStrategies()` after passport.initialize(); add eventBus.on('setting.updated', ({key}) => { if (key.startsWith('oauth.')) registerOAuthStrategies().catch(...) }) for hot-reload; remove old static imports of google.strategy.ts and facebook.strategy.ts
- [X] T013 [US3] Create `frontend/src/pages/SettingsSocialAuthPage.tsx` — page with two cards (Google OAuth and Facebook OAuth); each card has: toggle switch bound to oauth.{provider}.enabled using useUpdateSetting(), text input for client_id/app_id, password-type input for client_secret/app_secret (shows placeholder '••••••••' when current value is '***'); save button per card that PATCHes each changed field; uses useSettings('oauth') to read current values; protected by `<Can permission="settings.view">`
- [X] T014 [US3] Add `/settings/social-auth` tab to `frontend/src/features/settings/SettingsSubNav.tsx` — append `{ path: '/settings/social-auth', i18nKey: 'ui.settings.tabSocialAuth' }` to tabs array
- [X] T015 [US3] Add `/settings/social-auth` route and lazy import to `frontend/src/app/router.tsx` — add `const SettingsSocialAuthPage = lazy(...)` and `{ path: '/settings/social-auth', element: <PageWrapper><SettingsSocialAuthPage /></PageWrapper> }` alongside existing settings routes
- [X] T016 [US3] Add i18n key `ui.settings.tabSocialAuth` with value "Xác thực mạng xã hội" to frontend translation files (check frontend/src/i18n/ or locales/ directory for the correct file path and add to all language files)

**Checkpoint**: Admin can open Settings → Social Auth tab, enter credentials, toggle providers. Changes saved to DB. No server restart needed.

---

## Phase 4: User Story 1 — Google Login (Priority: P1)

**Goal**: Users can sign in with Google. New users get an account created automatically. Existing users get their account linked. Profile shows OAuth info when no password set.

**Independent Test**: Click "Tiếp tục với Google" on Login page → complete Google OAuth flow → redirected to Dashboard. Profile page shows name/avatar from Google, no "Change Password" section visible.

### Implementation for User Story 1

- [X] T017 [US1] Update `backend/src/modules/auth/auth.routes.ts` — add `requireOAuthEnabled('google')` middleware to GET /google route (before oauthController.initiateGoogle); import from './oauth/oauth-guard.middleware'
- [X] T018 [US1] Update `oauthLogin()` in `backend/src/modules/auth/auth.service.ts` — when creating new user: pass `avatarUrl: profile.avatarUrl ?? null` to createUser(); emit `user.oauth_registered` event (instead of `user.registered`) with payload `{ userId, email, firstName, provider }`
- [X] T019 [US1] Update `createUser` call signature in `getUserModule()` lazy import type in `backend/src/modules/auth/auth.service.ts` — add `avatarUrl?: string | null` to the data parameter type of createUser
- [X] T020 [US1] Update `createUser()` in `backend/src/modules/user/user.repository.ts` — accept `avatarUrl?: string | null` in the data parameter and include it in the prisma.user.create() call
- [X] T021 [US1] Update `UserProfile` type in `backend/src/modules/user/user.types.ts` — add `avatarUrl: string | null`, `hasPassword: boolean`, `linkedProviders: string[]` fields
- [X] T022 [US1] Update `findById()` in `backend/src/modules/user/user.repository.ts` — after fetching user, query `prisma.oAuthProvider.findMany({ where: { userId: id }, select: { provider: true } })` and include `avatarUrl: user.avatarUrl ?? null`, `hasPassword: user.passwordHash !== null`, `linkedProviders: providers.map(p => p.provider)` in the returned object
- [X] T023 [US1] [P] Update `frontend/src/features/auth/SocialLoginButtons.tsx` — import usePublicSettings; read `oauth.google.enabled` and `oauth.facebook.enabled` from public settings; conditionally render Google anchor tag only when googleEnabled===true, Facebook anchor tag only when facebookEnabled===true; return null when both disabled; adjust grid-cols based on how many are enabled
- [X] T024 [US1] [P] Update `frontend/src/pages/ProfilePage.tsx` — use avatarUrl as fallback avatar image when avatarFileId is null (`avatarSrc = user.avatarFileId ? fileUrl : user.avatarUrl ?? undefined`); conditionally render ChangePasswordForm only when `user.hasPassword === true`; when `user.hasPassword === false`, render an info box showing "Tài khoản này sử dụng đăng nhập mạng xã hội" and list `user.linkedProviders`; update user type/interface in this file to include the new fields

**Checkpoint**: Google OAuth flow works end-to-end: initiate → consent → callback → dashboard. Profile shows Google avatar and linked account info for OAuth-only users.

---

## Phase 5: User Story 2 — Facebook Login (Priority: P2)

**Goal**: Users can sign in with Facebook using the same flow and safeguards as Google.

**Independent Test**: Click "Tiếp tục với Facebook" on Login page (with facebook enabled in settings) → complete Facebook OAuth flow → redirected to Dashboard.

### Implementation for User Story 2

- [X] T025 [US2] Update `backend/src/modules/auth/auth.routes.ts` — add `requireOAuthEnabled('facebook')` middleware to GET /facebook route (before oauthController.initiateFacebook); import already exists from T017
- [X] T026 [US2] Verify `frontend/src/features/auth/SocialLoginButtons.tsx` correctly shows Facebook button only when `oauth.facebook.enabled === true` (already implemented in T023; this task validates the behavior by enabling facebook in settings and checking the UI)

**Checkpoint**: Both Google and Facebook OAuth flows work independently. Admin can enable/disable each provider from Settings UI.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Seed database, cleanup old files, verify end-to-end

- [X] T027 [P] Re-run database seed to persist oauth.* settings: `cd backend && npx tsx prisma/seed.ts` — verify 6 new oauth settings appear in DB (check via admin Settings UI or direct DB query)
- [X] T028 [P] Delete or archive old static strategy files `backend/src/modules/auth/oauth/google.strategy.ts` and `backend/src/modules/auth/oauth/facebook.strategy.ts` since logic is now in oauth-strategy-loader.ts (verify no other file imports them first)
- [X] T029 Verify MASKED_SETTING_KEYS masking works: call `GET /api/v1/settings` as admin and confirm oauth.google.client_secret and oauth.facebook.app_secret return "***" when a value is set
- [X] T030 [P] Update `docs/work-log/2026-06.md` — add entry for 005-social-login-oauth2 feature completion

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — can start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 — blocks all user story phases
- **Phase 3 (US3)**: Depends on Phase 2 — strategy loader + guard + admin UI
- **Phase 4 (US1)**: Depends on Phase 2 + Phase 3 (strategy loader must exist before adding guard to routes)
- **Phase 5 (US2)**: Depends on Phase 4 (auth.routes.ts already updated for Google, extend for Facebook)
- **Phase 6 (Polish)**: Depends on Phase 3–5 completion

### Within Each Phase

- T003 (schema) → T004 (migration) — must be sequential
- T005 (seed) and T006 (events) — parallel after Phase 1
- T007–T009 (settings masking) — sequential within settings.service.ts
- T010–T012 (strategy loader, guard, app startup) — T010 and T011 parallel, T012 after both
- T013–T016 (frontend admin UI) — T013 and T014 parallel, T015 after T013, T016 parallel
- T017 (auth route guard) → depends on T011 (guard middleware exists)
- T018–T022 (backend user profile) — T019 and T020 must precede T018; T021 before T022

### Parallel Opportunities

Within Phase 2:
- T005 (seed) ‖ T006 (events) — different files

Within Phase 3:
- T010 (strategy loader) ‖ T011 (guard middleware) — different files
- T013 (social auth page) ‖ T014 (subnav tab) — different files
- T015 (router) depends on T013; T016 (i18n) parallel with T013–T015

Within Phase 4:
- T023 (SocialLoginButtons) ‖ T024 (ProfilePage) — different files
- T019 (type in auth.service) ‖ T021 (UserProfile type) — different files

---

## Parallel Example: Phase 4 (US1)

```
# Can run in parallel:
T023: Update SocialLoginButtons.tsx (frontend/src/features/auth/)
T024: Update ProfilePage.tsx (frontend/src/pages/)

# Must run sequentially:
T021 → T022: UserProfile type before findById implementation
T019 → T020 → T018: createUser signature → repository → oauthLogin
```

---

## Implementation Strategy

### MVP Scope (US3 + US1 only)

1. Complete Phase 1 + Phase 2 (foundation)
2. Complete Phase 3 (US3: Admin Settings UI — so credentials can be configured)
3. Complete Phase 4 (US1: Google Login)
4. **STOP and VALIDATE**: Test complete Google OAuth flow
5. Skip Phase 5 (US2 Facebook) until Google is confirmed working

### Incremental Delivery

1. Phase 2 done → credentials stored securely, secrets masked
2. Phase 3 done → admin can configure Google/Facebook from UI; providers disabled by default
3. Phase 4 done → **MVP**: Users can log in with Google ✓
4. Phase 5 done → Users can also log in with Facebook ✓
5. Phase 6 done → cleanup, work log, verified

---

## Notes

- OAuthCallbackPage.tsx already exists and handles access_token from URL — no changes needed
- tbl_oauth_providers already exists in Prisma schema — no new model migration needed
- The 60-second cache TTL in settings repository means enabled-flag changes propagate within 60s; for immediate effect during testing, clear Redis or restart Redis
- Secret fields: frontend should only submit a value if the admin actually typed something; empty submission → skip PATCH call entirely at the frontend level (belt-and-suspenders with the backend guard in T008)
- Google OAuth requires the callback URL `http://localhost:3000/api/v1/auth/google/callback` to be registered in Google Cloud Console
- Facebook OAuth requires the callback URL `http://localhost:3000/api/v1/auth/facebook/callback` in Facebook App → Facebook Login → Settings
