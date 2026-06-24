# Implementation Plan: Node.js Modular Base Codebase

**Branch**: `001-nodejs-modular-base` | **Date**: 2026-06-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-nodejs-modular-base/spec.md`

---

## Summary

Build a production-ready **modular monolith** backend (Node.js 20 + Express 4 + TypeScript strict) and **SPA frontend** (React 18 + Vite + Tailwind + shadcn/ui) containing 9 built-in platform modules: auth, user, rbac, settings, storage, i18n, audit, notification, mail. All modules follow a layered architecture (Routes → Controller → Service → Repository). Database is PostgreSQL 15 managed by Prisma Migrate; cache/queue/token-blacklist uses Redis 7 via BullMQ. JWT authentication uses RS256. Full Docker Compose setup enables one-command local bootstrap. Prisma seed data provides default roles, permissions, admin user, and sample data for testing.

---

## Technical Context

**Language/Version**: Node.js 20 LTS + TypeScript 5.x (`strict: true`) — Backend. React 18 + TypeScript 5.x — Frontend.

**Primary Dependencies**:
- **Backend**: Express 4.x, Prisma 5.x (ORM), BullMQ 5.x (queue), i18next + i18next-http-middleware (i18n), pino + pino-http (logger), pino-redact (mask secrets), Zod 3.x (validation), jsonwebtoken (RS256), bcrypt (cost 12), multer (file upload), nanoid (jti/codes), mitt (in-process event bus), cors, helmet, express-rate-limit (Redis-backed), swagger-jsdoc + swagger-ui-express (OpenAPI), cockatiel (circuit breaker), date-fns (date utils), libphonenumber-js (phone utils), exceljs (Excel export), papaparse (CSV), node-mailer (SMTP)
- **Frontend**: React 18, Vite 5, Tailwind CSS 3, shadcn/ui, TanStack Query v5, Zustand 4, React Hook Form + Zod, Axios, React Router v6, i18next (FE), date-fns, clsx + tailwind-merge (`cn()`)
- **Dev tools**: tsx (run TS directly), ts-node, vitest (FE unit), jest + supertest (BE unit+integration), playwright (E2E), eslint + prettier, husky + lint-staged

**Storage**: PostgreSQL 15+ (primary DB), Redis 7 (cache, BullMQ, token blacklist)

**Testing**: Jest + Supertest (BE — unit + integration + API); Vitest + React Testing Library (FE — unit + component); Playwright (E2E — critical flows). Coverage thresholds: BE services ≥80%, FE features ≥70%.

**Target Platform**: Docker Compose (local dev). Linux server / Docker container (production).

**Project Type**: Web application — REST API backend (modular monolith) + React SPA frontend.

**Performance Goals**: p95 API response <200ms for standard CRUD. Auth flow (login→token) <500ms. File upload <3s for 10MB. Health check <50ms.

**Constraints**: RS256 JWT only (HS256 banned). BCrypt cost 12. CORS explicit allowlist (never `*` in prod). Supports 500–1,000 concurrent users (DB pool size 20, Redis connection pool 10). Max page size 100. Max file 10MB.

**Scale/Scope**: 9 built-in modules, ~55 REST endpoints, monolith — microservice extraction not in scope.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|-----------|-------|--------|
| P1 — Spec/Plan separation | spec.md contains no tech stack; plan.md contains all HOW | ✅ PASS |
| P2 — Modular monolith | 9 self-contained modules under `src/modules/`; cross-module only via `index.ts` exports + DomainEvents | ✅ PASS |
| P3 — Layered architecture | Routes → Controller → Service → Repository in every module | ✅ PASS |
| P4 — Feature-Sliced frontend | `app / pages / widgets / features / entities / shared` hierarchy | ✅ PASS |
| P5 — Repository pattern | Every DB access via Repository class; returns domain types, not Prisma types | ✅ PASS |
| P6 — Singleton pattern | Prisma, Redis, BullMQ, pino instantiated once in `common/` | ✅ PASS |
| P7 — Cross-module communication | Only via `index.ts` public exports (sync) or `DomainEventBus` (async fire-and-forget) | ✅ PASS |
| P9 — DB standards | `tbl_` prefix, UUID v4 PK, snake_case columns, `deleted_at` soft-delete, mandatory audit cols | ✅ PASS |
| P10 — Migration mandatory | Prisma Migrate; never edit committed migration | ✅ PASS |
| P11 — Seeding mandatory | `prisma/seed.ts` → ordered seed functions; idempotent via `upsert` | ✅ PASS |
| P12 — REST standard | `/api/v1/{resource}`, pagination `?page&size&sort`, uniform response shape | ✅ PASS |
| P13 — Coding conventions | camelCase funcs, PascalCase classes, UPPER_SNAKE constants, kebab-case files | ✅ PASS |
| P17 — Testing | Jest ≥80% BE services; Vitest ≥70% FE features; Playwright E2E critical flows | ✅ PASS |
| P18 — Security baseline | RS256 JWT; BCrypt 12; CORS allowlist; helmet; Redis-backed rate limit; Zod validation | ✅ PASS |
| P19 — Built-in modules | All 9 modules (auth, user, rbac, settings, notification, mail, storage, i18n, audit) included | ✅ PASS |
| P21 — Scaffolding | `scripts/scaffold/` generators for module/crud/migration/seeder; AI uses scripts, not free-hand | ✅ PASS |
| P23 — Context window | `.claudeignore` mirrors `.gitignore`; no scanning of `node_modules/`, `dist/`, `build/` | ✅ PASS |
| P27 — Validation layer | Zod at route/middleware (400), Service business rules (409/422), DB constraints (last resort) | ✅ PASS |
| P28 — Resilience patterns | External calls (SMTP, S3) wrapped in cockatiel: timeout + retry + circuit-breaker + fallback | ✅ PASS |
| P29 — Queue & background jobs | Email, notifications, file processing via BullMQ; never block request thread | ✅ PASS |
| P30 — Config strategy | Status/permission codes → source code; business tuning → tbl_settings; infra secrets → .env | ✅ PASS |
| P31 — Docker Compose | `docker-compose.yml` with app, db, redis, db-test, mailpit, minio | ✅ PASS |

**Gate result: ALL PASS. Proceeding to Phase 0.**

---

## Project Structure

### Documentation (this feature)

```text
specs/001-nodejs-modular-base/
├── plan.md              ← This file
├── research.md          ← Phase 0 output
├── data-model.md        ← Phase 1 output (Prisma schema + entity map)
├── quickstart.md        ← Phase 1 output (developer setup guide)
├── contracts/           ← Phase 1 output (OpenAPI endpoint contracts)
│   └── openapi.yaml
├── checklists/
│   └── requirements.md
└── tasks.md             ← Phase 2 output (/speckit-tasks command)
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── server.ts                        # HTTP server bootstrap (port, graceful shutdown)
│   ├── app.ts                           # Express app + global middleware chain
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.repository.ts
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.schema.ts           # Zod schemas (RegisterDto, LoginDto, etc.)
│   │   │   ├── auth.jobs.ts             # BullMQ job handlers (send-verification-email, etc.)
│   │   │   ├── auth.listeners.ts        # DomainEvent listeners
│   │   │   ├── auth.types.ts            # TokenPair, JwtPayload, OAuthProfile, etc.
│   │   │   ├── oauth/
│   │   │   │   ├── google.strategy.ts   # Passport GoogleStrategy (stateless, session:false)
│   │   │   │   └── facebook.strategy.ts # Passport FacebookStrategy (stateless, session:false)
│   │   │   └── index.ts                 # PUBLIC: verifyAccessToken, getCurrentUserId
│   │   ├── user/
│   │   │   ├── user.controller.ts
│   │   │   ├── user.service.ts
│   │   │   ├── user.repository.ts
│   │   │   ├── user.routes.ts
│   │   │   ├── user.schema.ts
│   │   │   ├── user.listeners.ts
│   │   │   ├── user.types.ts            # UserSummary, UserProfile, UserStatus
│   │   │   └── index.ts                 # PUBLIC: getUserById, checkEmailExists
│   │   ├── rbac/
│   │   │   ├── rbac.controller.ts
│   │   │   ├── rbac.service.ts
│   │   │   ├── rbac.repository.ts
│   │   │   ├── rbac.routes.ts
│   │   │   ├── rbac.schema.ts
│   │   │   ├── rbac.types.ts            # RoleSummary, PermissionCode
│   │   │   └── index.ts                 # PUBLIC: getUserPermissions
│   │   ├── settings/
│   │   │   ├── settings.controller.ts
│   │   │   ├── settings.service.ts
│   │   │   ├── settings.repository.ts
│   │   │   ├── settings.routes.ts
│   │   │   ├── settings.schema.ts
│   │   │   ├── settings.types.ts
│   │   │   └── index.ts                 # PUBLIC: getSetting, getPublicSettings
│   │   ├── storage/
│   │   │   ├── storage.controller.ts
│   │   │   ├── storage.service.ts
│   │   │   ├── storage.repository.ts
│   │   │   ├── storage.routes.ts
│   │   │   ├── storage.schema.ts
│   │   │   ├── storage.types.ts         # FileStorage interface, FileMeta
│   │   │   ├── adapters/
│   │   │   │   ├── local.adapter.ts
│   │   │   │   ├── s3.adapter.ts
│   │   │   │   └── gcs.adapter.ts
│   │   │   └── index.ts                 # PUBLIC: getFileUrl, getFileMeta
│   │   ├── i18n/
│   │   │   ├── i18n.middleware.ts       # Language detection + i18next setup
│   │   │   ├── i18n.controller.ts       # GET /api/v1/i18n/:lang.json
│   │   │   ├── i18n.routes.ts
│   │   │   ├── i18n.types.ts
│   │   │   └── index.ts                 # PUBLIC: t() translation helper
│   │   ├── audit/
│   │   │   ├── audit.service.ts
│   │   │   ├── audit.repository.ts
│   │   │   ├── audit.controller.ts
│   │   │   ├── audit.routes.ts
│   │   │   ├── audit.schema.ts
│   │   │   ├── audit.types.ts           # AuditAction enum, AuditEntry
│   │   │   └── index.ts                 # PUBLIC: withAudit() decorator/wrapper
│   │   ├── notification/
│   │   │   ├── notification.controller.ts
│   │   │   ├── notification.service.ts
│   │   │   ├── notification.repository.ts
│   │   │   ├── notification.routes.ts
│   │   │   ├── notification.schema.ts
│   │   │   ├── notification.jobs.ts     # BullMQ handlers (fanout, dispatch)
│   │   │   ├── notification.listeners.ts
│   │   │   ├── notification.types.ts
│   │   │   ├── channels/
│   │   │   │   ├── email.channel.ts     # Fully implemented
│   │   │   │   ├── inapp.channel.ts     # Stub
│   │   │   │   ├── push.channel.ts      # Stub
│   │   │   │   └── sms.channel.ts       # Stub
│   │   │   └── index.ts
│   │   └── mail/
│   │       ├── mail.service.ts
│   │       ├── mail.jobs.ts
│   │       ├── mail.types.ts
│   │       ├── templates/
│   │       │   ├── welcome.html
│   │       │   ├── verify-email.html
│   │       │   ├── password-reset.html
│   │       │   └── order-confirmation.html
│   │       └── index.ts                 # PUBLIC: sendMail()
│   ├── common/
│   │   ├── db/
│   │   │   └── prisma.ts                # Singleton PrismaClient
│   │   ├── cache/
│   │   │   └── redis.ts                 # Singleton Redis client (ioredis)
│   │   ├── queue/
│   │   │   ├── dispatcher.ts            # JobDispatcher interface + BullMQ adapter
│   │   │   ├── worker.ts                # Worker bootstrap (imports all *.jobs.ts)
│   │   │   └── adapters/
│   │   │       ├── bullmq.adapter.ts
│   │   │       └── memory.adapter.ts    # For testing
│   │   ├── events/
│   │   │   ├── domain-events.ts         # DomainEvents typed map
│   │   │   ├── domain-event-bus.ts      # DomainEventBus interface
│   │   │   └── mitt-event-bus.ts        # mitt implementation (singleton)
│   │   ├── logger/
│   │   │   └── logger.ts                # Singleton pino logger + pino-redact
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts        # verify RS256 JWT + check Redis blacklist
│   │   │   ├── require-permission.middleware.ts
│   │   │   ├── validate.middleware.ts    # Zod schema validation
│   │   │   ├── error-handler.middleware.ts
│   │   │   ├── rate-limit.middleware.ts  # express-rate-limit + Redis store
│   │   │   └── correlation-id.middleware.ts
│   │   ├── exception/
│   │   │   ├── http.exception.ts        # Base HttpException
│   │   │   ├── not-found.exception.ts
│   │   │   ├── forbidden.exception.ts
│   │   │   ├── unauthorized.exception.ts
│   │   │   ├── conflict.exception.ts
│   │   │   └── unprocessable.exception.ts
│   │   ├── utils/
│   │   │   ├── slug.util.ts
│   │   │   ├── code-generator.util.ts
│   │   │   ├── date.util.ts
│   │   │   ├── pagination.util.ts
│   │   │   ├── hash.util.ts             # hashPassword, verifyPassword, sha256
│   │   │   ├── jwt.util.ts              # signAccess, signRefresh, verify, decode (RS256)
│   │   │   ├── response.util.ts         # success(), fail()
│   │   │   ├── file.util.ts
│   │   │   ├── validation.util.ts
│   │   │   ├── money.util.ts
│   │   │   ├── phone.util.ts
│   │   │   ├── timezone.util.ts
│   │   │   ├── current-user.util.ts     # AsyncLocalStorage
│   │   │   └── sanitizer.util.ts
│   │   ├── constants/
│   │   │   ├── index.ts                 # Barrel export
│   │   │   ├── app.constant.ts          # MAX_PAGE_SIZE, DEFAULT_LOCALE, etc.
│   │   │   ├── error-code.constant.ts   # ErrorCode enum-like object
│   │   │   ├── security.constant.ts     # JWT_HEADER, TOKEN_TTL, etc.
│   │   │   └── user-status.constant.ts  # UserStatus (active/suspended/banned)
│   │   └── types/
│   │       ├── index.ts
│   │       ├── pagination.types.ts      # PaginationQuery, PaginatedResult
│   │       ├── api-response.types.ts    # ApiResponse<T>, ApiError
│   │       └── express.d.ts             # Express Request extension (req.user)
│   ├── config/
│   │   ├── env.config.ts                # Zod-validated env at boot
│   │   └── certs/                       # RS256 keys (git-ignored)
│   │       ├── private.pem
│   │       └── public.pem
│   └── locales/
│       ├── en.json
│       └── vi.json
├── prisma/
│   ├── schema.prisma                    # All models (see data-model.md)
│   ├── migrations/                      # Prisma-managed migration files
│   ├── seed.ts                          # Orchestrates seed order
│   └── seeds/
│       ├── 01_permissions.ts            # All module permissions
│       ├── 02_roles.ts                  # SUPER_ADMIN, ADMIN, USER
│       ├── 03_role-permissions.ts       # Assign all perms to SUPER_ADMIN
│       ├── 04_admin-user.ts             # Default admin account
│       ├── 05_settings.ts               # Default dynamic settings
│       └── 06_sample-data.ts            # Sample users/data for testing
├── scripts/
│   └── scaffold/
│       ├── module.sh
│       ├── crud.sh
│       ├── migration.sh
│       ├── seeder.sh
│       └── templates/
├── tests/
│   ├── unit/                            # Pure unit tests (mocked deps)
│   ├── integration/                     # Supertest + real DB (test container)
│   ├── fixtures/                        # Test data (NOT production seeds)
│   └── setup.ts                         # Global test setup (env overrides)
├── .env.example
├── .claudeignore
├── docker-compose.yml
├── Dockerfile
├── tsconfig.json
├── jest.config.ts
├── package.json
└── README.md

frontend/
├── src/
│   ├── app/
│   │   ├── providers/                   # QueryClientProvider, ThemeProvider, AuthProvider
│   │   ├── router.tsx                   # React Router v6 routes
│   │   └── main.tsx
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── ProfilePage.tsx
│   │   ├── UsersPage.tsx
│   │   ├── RolesPage.tsx
│   │   ├── SettingsPage.tsx
│   │   ├── AuditLogPage.tsx
│   │   └── NotFoundPage.tsx
│   ├── widgets/
│   │   ├── Header/
│   │   ├── Sidebar/
│   │   └── AppShell/
│   ├── features/
│   │   ├── auth/                        # login, register, forgot-password
│   │   ├── user-profile/                # view/edit profile, sessions, avatar
│   │   ├── role-management/             # CRUD roles + permission assignment
│   │   ├── settings-manager/            # Read/write dynamic settings
│   │   └── audit-log-viewer/            # Table + filters
│   ├── entities/
│   │   ├── User/
│   │   ├── Role/
│   │   ├── Permission/
│   │   └── Setting/
│   └── shared/
│       ├── api/                         # Axios singleton + typed endpoint functions
│       ├── ui/                          # shadcn/ui components + custom primitives
│       ├── lib/                         # cn(), formatters
│       ├── hooks/                       # useAuth, usePermission
│       ├── config/
│       └── types/
├── tests/e2e/
│   ├── auth.spec.ts
│   ├── user-profile.spec.ts
│   └── rbac.spec.ts
├── public/
├── tailwind.config.ts
├── vite.config.ts
├── tsconfig.json
├── .env.example
└── package.json
```

**Structure Decision**: Option 2 — separate `backend/` and `frontend/` directories at repo root, managed as an npm workspace (root `package.json` with `workspaces: ["backend", "frontend"]`). This mirrors the constitution's folder skeleton and enables independent dependency management while staying in a single repo.

---

## Complexity Tracking

No constitution violations requiring justification. All principles are satisfied by design.

---

## Phase 0: Research

*All decisions documented in [research.md](./research.md).*

### Key Decisions Resolved

| Decision | Choice | Rationale |
|---|---|---|
| JWT algorithm | RS256 (asymmetric) | Constitution P18 — HS256 banned; RS256 scales to microservices |
| Event bus implementation | mitt (in-process) | Low overhead for monolith; swap to Kafka later via same interface |
| Queue backend | BullMQ + Redis | Production-grade, supports priority queues, DLQ, scheduling |
| File storage (dev) | Local filesystem adapter | Zero external deps for development; env-switch to S3 in prod |
| Mail transport (dev) | Mailpit (SMTP trap) | Catches all outgoing email; web UI at localhost:8025 |
| i18n library | i18next + i18next-http-middleware | Mature, supports namespaces, backend plugins |
| Rate limiting | express-rate-limit + rate-limit-redis | Redis store enables rate limiting across multiple app instances |
| Circuit breaker | cockatiel | Lightweight, composable, TypeScript-native |
| Password hashing | bcrypt, cost 12 | Constitution P18 requirement |
| Logger | pino + pino-http + pino-redact | Structured JSON, high performance, automatic request logging |
| Frontend state | TanStack Query (server) + Zustand (client) | Constitution P16 requirement |
| Frontend forms | React Hook Form + Zod | Constitution P16 requirement |
| FE component library | shadcn/ui + Tailwind CSS | Constitution P16; copy-paste components, no vendor lock-in |

---

## Phase 1: Design & Contracts

### Data Model

*See [data-model.md](./data-model.md) for full Prisma schema.*

**Entity Summary**:

| Entity | Table | Key Relationships |
|---|---|---|
| User | `tbl_users` | Has many UserRole, RefreshToken, File (avatar), AuditLog |
| Role | `tbl_roles` | Has many RolePermission, UserRole |
| Permission | `tbl_permissions` | Has many RolePermission |
| RolePermission | `tbl_role_permissions` | Join: Role ↔ Permission |
| UserRole | `tbl_user_roles` | Join: User ↔ Role |
| RefreshToken | `tbl_refresh_tokens` | Belongs to User |
| PasswordReset | `tbl_password_resets` | Belongs to User |
| EmailVerification | `tbl_email_verifications` | Belongs to User |
| Setting | `tbl_settings` | Standalone key-value store |
| File | `tbl_files` | Belongs to User (uploader) |
| AuditLog | `tbl_audit_logs` | Belongs to User (actor) |
| Notification | `tbl_notifications` | Belongs to User |
| NotificationPref | `tbl_notification_preferences` | Belongs to User |

### API Contracts

*See [contracts/openapi.yaml](./contracts/openapi.yaml) for full OpenAPI 3.0 spec.*

**Endpoint Inventory**:

| Module | Method | Path | Auth | Permission |
|---|---|---|---|---|
| Health | GET | `/api/v1/health` | Public | — |
| i18n | GET | `/api/v1/i18n/:lang` | Public | — |
| Settings | GET | `/api/v1/settings/public` | Public | — |
| Auth | POST | `/api/v1/auth/register` | Public | — |
| Auth | POST | `/api/v1/auth/login` | Public | — |
| Auth | POST | `/api/v1/auth/refresh` | Public | — |
| Auth | POST | `/api/v1/auth/logout` | Bearer | — |
| Auth | POST | `/api/v1/auth/logout-all` | Bearer | — |
| Auth | POST | `/api/v1/auth/forgot-password` | Public | — |
| Auth | POST | `/api/v1/auth/reset-password` | Public | — |
| Auth | POST | `/api/v1/auth/verify-email` | Public | — |
| User | GET | `/api/v1/users/me` | Bearer | — |
| User | PATCH | `/api/v1/users/me` | Bearer | — |
| User | POST | `/api/v1/users/me/change-password` | Bearer | — |
| User | POST | `/api/v1/users/me/avatar` | Bearer | — |
| User | GET | `/api/v1/users/me/sessions` | Bearer | — |
| User | DELETE | `/api/v1/users/me/sessions/:id` | Bearer | — |
| User | GET | `/api/v1/users` | Bearer | `user.view.all` |
| User | GET | `/api/v1/users/:id` | Bearer | `user.view.all` |
| User | PATCH | `/api/v1/users/:id/status` | Bearer | `user.update.all` |
| RBAC | GET | `/api/v1/roles` | Bearer | `role.view` |
| RBAC | POST | `/api/v1/roles` | Bearer | `role.create` |
| RBAC | PATCH | `/api/v1/roles/:id` | Bearer | `role.update` |
| RBAC | DELETE | `/api/v1/roles/:id` | Bearer | `role.delete` |
| RBAC | GET | `/api/v1/permissions` | Bearer | `permission.view` |
| RBAC | POST | `/api/v1/roles/:id/permissions` | Bearer | `role.update` |
| RBAC | POST | `/api/v1/users/:id/roles` | Bearer | `user.update.all` |
| Settings | GET | `/api/v1/settings` | Bearer | `settings.view` |
| Settings | PATCH | `/api/v1/settings/:key` | Bearer | `settings.manage` |
| Storage | POST | `/api/v1/files/upload` | Bearer | — |
| Storage | GET | `/api/v1/files/:id` | Bearer | — |
| Audit | GET | `/api/v1/audit-logs` | Bearer | `audit.view` |
| Notification | GET | `/api/v1/notifications` | Bearer | — |
| Notification | PATCH | `/api/v1/notifications/:id/read` | Bearer | — |
| Notification | POST | `/api/v1/notifications/read-all` | Bearer | — |

### Seed Data Plan

**Production seeds** (run in CI on every deploy — idempotent):
1. `01_permissions.ts` — Seeds all permission codes for all 9 modules
2. `02_roles.ts` — Seeds SUPER_ADMIN, ADMIN, USER system roles
3. `03_role-permissions.ts` — Assigns all permissions to SUPER_ADMIN; basic read-only to USER
4. `04_admin-user.ts` — Seeds one admin account (`admin@example.com` / `Admin@123`)
5. `05_settings.ts` — Seeds default dynamic settings (locale, theme, pagination, SMTP placeholders)

**Development/test seeds** (only when `APP_ENV !== production`):
6. `06_sample-data.ts` — Seeds 10 demo users with various roles; a few sample notifications and audit logs for UI testing

### Quickstart

*See [quickstart.md](./quickstart.md) for step-by-step developer setup guide.*

---

## Implementation Order (for /speckit-tasks)

Tasks are ordered by dependency layer — infrastructure first, then core security, then features, then frontend.

### Layer 0: Repo & Infrastructure (no code dependencies)
1. Initialize npm workspace (`package.json` root + `backend/` + `frontend/`)
2. Configure TypeScript (`tsconfig.json` for BE + FE)
3. Create `docker-compose.yml` (app, db, redis, db-test, mailpit, minio)
4. Create `.env.example` + `Dockerfile` + `.dockerignore` + `.claudeignore`
5. Set up ESLint + Prettier + Husky + lint-staged
6. Generate RS256 key pair (`config/certs/private.pem`, `public.pem`)

### Layer 1: Common Infrastructure
7. Singleton Prisma client (`common/db/prisma.ts`)
8. Singleton Redis client (`common/cache/redis.ts`)
9. Singleton pino logger (`common/logger/logger.ts`)
10. BullMQ dispatcher + worker bootstrap (`common/queue/`)
11. DomainEventBus + mitt implementation (`common/events/`)
12. Common utilities: `hash.util.ts`, `jwt.util.ts`, `response.util.ts`, `pagination.util.ts`
13. Additional utilities: `slug.util.ts`, `code-generator.util.ts`, `date.util.ts`, `file.util.ts`, `validation.util.ts`, `phone.util.ts`, `timezone.util.ts`, `current-user.util.ts`, `sanitizer.util.ts`, `money.util.ts`
14. Common constants (`app.constant.ts`, `error-code.constant.ts`, `security.constant.ts`, `user-status.constant.ts`)
15. Common types (`pagination.types.ts`, `api-response.types.ts`, `express.d.ts`)
16. Exception classes (HttpException hierarchy)
17. Middleware: `auth.middleware.ts`, `require-permission.middleware.ts`, `validate.middleware.ts`, `error-handler.middleware.ts`, `rate-limit.middleware.ts`, `correlation-id.middleware.ts`
18. `app.ts` (Express bootstrap + middleware chain) + `server.ts` (HTTP listen)
19. `config/env.config.ts` (Zod-validated env)
20. Health check endpoint (`GET /api/v1/health`)

### Layer 2: Database Schema + Migrations
21. Prisma schema (`prisma/schema.prisma`) — all models
22. Initial migration (`create_base_schema`)

### Layer 3: Auth Module (P19.1)
23. auth.types.ts + auth.schema.ts
24. auth.repository.ts (refresh tokens, password resets, email verifications)
25. auth.service.ts (register, login, refresh, logout, logout-all, forgot-password, reset-password, verify-email)
26. auth.controller.ts + auth.routes.ts
27. auth.jobs.ts (send-verification-email, send-password-reset)
28. Unit tests: auth.service.test.ts
29. Integration tests: auth.routes.test.ts

### Layer 4: Mail Module (P19.6)
30. mail.service.ts + mail.jobs.ts + templates
31. Unit tests: mail.service.test.ts

### Layer 5: User Module (P19.2)
32. user.types.ts + user.schema.ts
33. user.repository.ts
34. user.service.ts (profile CRUD, change-password, session management)
35. user.controller.ts + user.routes.ts
36. Unit tests + integration tests

### Layer 6: RBAC Module (P19.3)
37. rbac.types.ts + rbac.schema.ts
38. rbac.repository.ts
39. rbac.service.ts (roles CRUD, permissions list, assign/revoke)
40. rbac.controller.ts + rbac.routes.ts
41. Unit tests + integration tests

### Layer 7: Settings Module (P19.4)
42. settings.types.ts + settings.schema.ts
43. settings.repository.ts (with Redis cache invalidation)
44. settings.service.ts
45. settings.controller.ts + settings.routes.ts
46. Unit tests + integration tests

### Layer 8: Storage Module (P19.7)
47. storage.types.ts (FileStorage interface)
48. storage adapters: `local.adapter.ts`, `s3.adapter.ts` (stub), `gcs.adapter.ts` (stub)
49. storage.repository.ts + storage.service.ts
50. storage.controller.ts + storage.routes.ts (multer integration)
51. Unit tests + integration tests

### Layer 9: i18n Module (P19.8)
52. i18n middleware + locale files (`en.json`, `vi.json`)
53. i18n.controller.ts + i18n.routes.ts
54. Integration tests

### Layer 10: Audit Module (P19.9)
55. audit.types.ts
56. audit.repository.ts + audit.service.ts (`withAudit()` wrapper)
57. audit.controller.ts + audit.routes.ts
58. Integrate `withAudit()` into auth, user, rbac service methods
59. Unit tests + integration tests

### Layer 11: Notification Module (P19.5)
60. notification.types.ts + channel interfaces
61. notification.service.ts + channels (email implemented; in-app/push/SMS stubbed)
62. notification.repository.ts
63. notification.jobs.ts + notification.listeners.ts (subscribe to DomainEvents)
64. notification.controller.ts + notification.routes.ts
65. Unit tests + integration tests

### Layer 12: Seed Data
66. `prisma/seeds/01_permissions.ts`
67. `prisma/seeds/02_roles.ts`
68. `prisma/seeds/03_role-permissions.ts`
69. `prisma/seeds/04_admin-user.ts`
70. `prisma/seeds/05_settings.ts`
71. `prisma/seeds/06_sample-data.ts`
72. `prisma/seed.ts` orchestrator
73. Verify seed: run `npx prisma db seed` and confirm data

### Layer 13: Scaffold Scripts
74. `scripts/scaffold/module.sh` — generates full module skeleton
75. `scripts/scaffold/crud.sh` — adds CRUD to existing module
76. `scripts/scaffold/migration.sh` — wraps `prisma migrate dev`
77. `scripts/scaffold/seeder.sh` — generates idempotent seeder stub

### Layer 14: Frontend — Foundation
78. Vite + React + TypeScript + Tailwind + shadcn/ui bootstrap (`frontend/`)
79. Axios singleton + interceptors (`shared/api/client.ts`)
80. Auth Zustand store + `useAuth` hook
81. `usePermission` hook + `<Can>` guard component
82. App router (React Router v6) + protected routes
83. `AppShell` widget (Header + Sidebar)

### Layer 15: Frontend — Feature Pages
84. Auth feature: Login, Register, ForgotPassword, ResetPassword pages
85. User profile feature: ProfilePage + sessions management
86. Role management feature: RolesPage (list/create/edit/delete + permission assignment)
87. Settings feature: SettingsPage (list + inline edit)
88. Audit log feature: AuditLogPage (table + filters)

### Layer 16: E2E Tests + Docs
89. Playwright E2E: auth flow, profile update, role assignment
90. OpenAPI docs: `swagger-jsdoc` annotations on all routes
91. `docs/CHANGELOG.md` + `docs/work-log/2026-06.md`
92. `README.md` with full setup instructions

---

---

## Phase 11: Social OAuth Login (FR-043–FR-049)

**Scope**: Extend the existing auth module with stateless Google and Facebook OAuth — no sessions added, same JWT TokenPair returned.

### Design Decision: Stateless OAuth (no express-session)

OAuth requires a redirect callback, which introduces 2 challenges solved without sessions:

| Challenge | Solution |
|---|---|
| CSRF / state validation | Signed cookie (`oauth_state`, 30s TTL, `sameSite: lax`) set at redirect start, verified at callback |
| Returning JWT to SPA | After callback, set `refresh_token` in existing httpOnly cookie; redirect to `FRONTEND_URL/auth/callback?access_token=xxx` |

Passport.js is used with `{ session: false }` — no `express-session` dependency.

### New Dependencies

```
passport  passport-google-oauth20  passport-facebook
@types/passport  @types/passport-google-oauth20  @types/passport-facebook
```

### New Environment Variables

```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
OAUTH_CALLBACK_BASE_URL=http://localhost:4000   # backend URL used in redirect URIs
FRONTEND_URL=http://localhost:3000               # already exists, reused for redirect after callback
```

### New DB Model (add to Prisma schema)

```prisma
model OAuthProvider {
  id           String    @id @default(uuid())
  userId       String    @map("user_id")
  provider     String                          // "google" | "facebook"
  providerId   String    @map("provider_id")  // provider's user ID
  accessToken  String?   @map("access_token")
  refreshToken String?   @map("refresh_token")
  expiresAt    DateTime? @map("expires_at")
  createdAt    DateTime  @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerId])
  @@map("tbl_oauth_providers")
}
```

Also add to `User` model: `oauthProviders OAuthProvider[]`

### New Routes (append to auth.routes.ts)

```
GET  /api/v1/auth/google              → set oauth_state cookie → redirect to Google
GET  /api/v1/auth/google/callback     → verify state → oauthLogin → set cookie → redirect frontend
GET  /api/v1/auth/facebook            → set oauth_state cookie → redirect to Facebook
GET  /api/v1/auth/facebook/callback   → verify state → oauthLogin → set cookie → redirect frontend
```

Rate limit: `publicRateLimit` on all 4 routes. No `auth` middleware (public by nature).

### New Service Method (auth.service.ts)

```typescript
async oauthLogin(provider: 'google' | 'facebook', profile: OAuthProfile): Promise<TokenPair>
// 1. findByEmail → link if exists, createUser (passwordHash: null, emailVerified: true) if not
// 2. upsert tbl_oauth_providers record
// 3. load permissions via rbacModule.getUserPermissions (same as email login)
// 4. jwtUtil.signPair → return TokenPair (identical to email/password path)
```

### New Repository Methods (auth.repository.ts)

```typescript
upsertOAuthProvider(data: { userId, provider, providerId, accessToken?, refreshToken?, expiresAt? })
findOAuthProvider(provider: string, providerId: string): OAuthProvider | null
```

### OAuthProfile type (auth.types.ts)

```typescript
type OAuthProfile = { id: string; email: string; firstName: string; lastName: string; avatarUrl?: string }
```

### New Frontend Route

`/auth/callback` — reads `?access_token=` from query, calls `setToken()` in Zustand store, navigates to `/`. Added to `router.tsx` as a public route.
LoginPage gets two buttons: "Đăng nhập với Google" and "Đăng nhập với Facebook" — both are `<a href="/api/v1/auth/google">` (not fetch calls, must be real browser redirect).

### Layer 17: OAuth Login (new layer in build sequence)

93. Migration: `add_oauth_providers_table`
94. Prisma schema: OAuthProvider model + User relation update
95. Passport strategies: google.strategy.ts + facebook.strategy.ts
96. Auth service: `oauthLogin()` method + OAuth repository methods
97. Auth routes: 4 OAuth routes with state cookie + callback redirect
98. Frontend: OAuthCallbackPage + social buttons on LoginPage

---

## Complexity Tracking

No violations. All constitution principles satisfied.
