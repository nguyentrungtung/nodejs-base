# Changelog

All notable changes to MyApp are documented in this file.

## [Unreleased]

### Added — Social OAuth Login (Phase 11)

**Backend** (`/api/v1/auth/google`, `/api/v1/auth/facebook`) — 4 new endpoints:
- `GET /auth/google` — initiates Google OAuth2 consent screen with signed CSRF state cookie
- `GET /auth/google/callback` — verifies state, returns TokenPair; redirects to frontend with `access_token`
- `GET /auth/facebook` — initiates Facebook OAuth consent screen
- `GET /auth/facebook/callback` — same callback pattern as Google

**Prisma schema**:
- `tbl_oauth_providers` table added (`provider`, `provider_id`, `user_id` FK with Cascade, unique index on `[provider, provider_id]`)
- `password_hash` column made nullable (supports OAuth-only accounts without a password)

**auth.service** — new `oauthLogin(provider, profile)` method:
- Finds or creates user by email (OAuth users: `emailVerified=true`, `passwordHash=null`)
- Upserts OAuth provider link via `authRepository.upsertOAuthProvider`
- Signs RS256 token pair; stores refresh token; records audit entry

**Security**:
- CSRF protection via signed `oauth_state` cookie (30s TTL) matched against `state` query param
- `refresh_token` set as `httpOnly; Secure; SameSite=Lax` cookie on callback
- `publicRateLimit` applied to all 4 OAuth routes

**Tests**: 8 unit tests in `tests/unit/auth-oauth.service.test.ts` — all pass.

**Dependencies added**: `passport`, `passport-google-oauth20`, `passport-facebook`, `cookie-parser` (+ `@types/*`)

## [1.0.0] — 2026-06-17

### Added

#### Backend — 9 Modules, ~55 Endpoints

**Auth** (`/api/v1/auth`) — 8 endpoints: register, login, refresh, logout, logout-all, forgot-password, reset-password, verify-email. RS256 JWT, token rotation, theft detection, email enumeration prevention.

**User** (`/api/v1/users`) — 8 endpoints: self-service profile (GET/PATCH /me, change-password, avatar, sessions) + admin endpoints (list, detail, update-status).

**RBAC** (`/api/v1/roles`, `/api/v1/permissions`) — 9 endpoints: role CRUD (system-role protection), permission assignment, user-role assignment. DomainEvents emitted on creation/assignment.

**Settings** (`/api/v1/settings`) — 3 endpoints: public settings (unauthenticated), admin list, admin update. Redis cache with 300s TTL, invalidated on update.

**Storage** (`/api/v1/files`) — 2 endpoints: upload (local/S3/GCS adapters, 10MB limit, MIME validation), metadata retrieval. Strategy pattern adapter.

**i18n** (`/api/v1/i18n`) — 1 endpoint: locale JSON retrieval. Language detection from Accept-Language header and user saved locale. English + Vietnamese.

**Audit** (`/api/v1/audit-logs`) — 1 endpoint: immutable audit log with filters (actor/entity/action/date range). All sensitive mutations recorded.

**Notification** (`/api/v1/notifications`) — 3 endpoints: list, mark-read, mark-all-read. Email + in-app channel handlers; push/SMS stubs.

**Health** (`/api/v1/health`) — 1 endpoint: DB + Redis status check.

#### Infrastructure
- PostgreSQL 15 + Prisma 5 — 13 entities, `tbl_` prefix, UUID PKs, soft-delete
- Redis 7 — token blacklist, rate limiting, settings cache
- BullMQ 5 — priority job queues (mail, auth, notification)
- mitt — typed in-process DomainEventBus
- RS256 JWT — asymmetric signing (constitution P18)
- bcrypt cost 12 — password hashing
- pino + pino-redact — structured logging, secret field redaction
- cockatiel — circuit breaker for SMTP and storage adapters
- swagger-jsdoc + swagger-ui-express — OpenAPI 3.0 at `/api/docs`
- i18next + i18next-http-middleware — backend i18n

#### Frontend — React SPA
- React 18 + Vite 5 + Tailwind CSS 3 + Feature-Sliced Design
- TanStack Query v5 (server state) + Zustand 4 (auth state)
- React Hook Form + Zod — validation
- Pages: Login, Register, Dashboard, Profile, Users, Roles, Settings, Audit Log
- Permission-gated navigation via `<Can>` component
- Access token in-memory; refresh token in HttpOnly cookie
- Axios interceptor: auto-refresh on 401, retry original request

### Architecture Decisions
- D-001 RS256 JWT (HS256 banned) — D-002 mitt event bus — D-003 BullMQ queues — D-004 Storage adapter pattern — D-005 i18next — D-006 Redis rate limiting — D-007 cockatiel circuit breaker — D-008 bcrypt cost 12 — D-009 pino logging — D-010 TanStack Query + Zustand — D-011 Tailwind + shadcn/ui patterns — D-012 npm workspaces — D-013 Separate test DB — D-014 Mailpit — D-015 swagger-jsdoc
