# Tasks: Node.js Modular Base Codebase

**Input**: Design documents from `specs/001-nodejs-modular-base/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/openapi.yaml ✅ | quickstart.md ✅

**Tests**: Included per module (post-implementation, per plan.md Layer 3–11 requirements). Coverage thresholds: BE services ≥80%, FE features ≥70%.

**Organization**: Tasks grouped by user story to enable independent implementation and testing.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no shared state dependencies)
- **[Story]**: Which user story this task belongs to (US1–US7)
- Each task includes exact file path(s)

## Path Conventions

- `backend/src/` — Express backend source
- `frontend/src/` — React SPA source
- `backend/prisma/` — Prisma schema, migrations, seeds
- `backend/scripts/scaffold/` — CLI scaffold scripts

---

## Phase 1: Setup (Project Initialization)

**Purpose**: Workspace, tooling, configs, Docker — no business logic, no dependencies between tasks.

- [X] T001 Initialize root npm workspace at `package.json` with `workspaces: ["backend","frontend"]` and concurrently-powered scripts: `dev`, `test`, `build`
- [X] T002 Initialize `backend/package.json` with all prod dependencies (express, @prisma/client, bullmq, ioredis, i18next, i18next-http-middleware, pino, pino-http, pino-redact, zod, jsonwebtoken, bcrypt, multer, nanoid, mitt, cors, helmet, express-rate-limit, rate-limit-redis, swagger-jsdoc, swagger-ui-express, cockatiel, date-fns, libphonenumber-js, exceljs, papaparse, nodemailer, @aws-sdk/client-s3) and devDependencies (typescript, tsx, ts-node, prisma, jest, @types/jest, supertest, @types/supertest, eslint, prettier, husky, lint-staged)
- [X] T003 [P] Initialize `frontend/package.json` with all prod dependencies (react, react-dom, @vitejs/plugin-react, tailwindcss, @tanstack/react-query, zustand, react-hook-form, @hookform/resolvers, zod, axios, react-router-dom, i18next, react-i18next, date-fns, clsx, tailwind-merge) and devDependencies (vite, typescript, vitest, @testing-library/react, @playwright/test, eslint, prettier)
- [X] T004 [P] Create `backend/tsconfig.json` (strict: true, target: ES2022, module: NodeNext, rootDir: src, outDir: dist, path aliases `@common → src/common`, `@modules → src/modules`)
- [X] T005 [P] Create `frontend/tsconfig.json` (strict: true, jsx: react-jsx) and `frontend/vite.config.ts` (React plugin, Tailwind, path aliases `@shared`, `@features`, `@pages`, `@app`)
- [X] T006 Create `docker-compose.yml` with services: `db` (postgres:15, port 5432, health check), `redis` (redis:7-alpine, port 6379), `mailpit` (axllent/mailpit, SMTP 1025, UI 8025), `minio` (quay.io/minio/minio, ports 9000/9001), `db-test` (postgres:15, port 5433, separate DB for tests)
- [X] T007 Create `backend/.env.example` with all env vars: APP_PORT=3000, APP_ENV=development, LOG_LEVEL=info, DATABASE_URL, TEST_DATABASE_URL, REDIS_URL, JWT_PRIVATE_KEY_BASE64, JWT_PUBLIC_KEY_BASE64, STORAGE_PROVIDER=local, UPLOAD_DIR=./uploads, CORS_ORIGINS=http://localhost:5173, MAX_FILE_SIZE_MB=10
- [X] T008 [P] Create `frontend/.env.example` with VITE_API_URL=http://localhost:3000 and VITE_APP_NAME=MyApp
- [X] T009 [P] Create `backend/Dockerfile` multi-stage build (builder: node:20-alpine, npm ci --production=false, tsc; runtime: copy dist + node_modules, non-root user `node`)
- [X] T010 [P] Create `backend/.dockerignore` (exclude node_modules, dist, coverage, .prisma/client, config/certs) and root `.claudeignore` mirroring `.gitignore` patterns (node_modules/, dist/, build/, coverage/, .prisma/)
- [X] T011 [P] Configure ESLint + Prettier for backend at `backend/.eslintrc.js` (@typescript-eslint recommended, no-explicit-any: warn, no-unused-vars: error) and `backend/.prettierrc` (singleQuote: true, semi: true, tabWidth: 2, trailingComma: 'es5')
- [X] T012 [P] Configure ESLint + Prettier for frontend at `frontend/.eslintrc.js` and `frontend/.prettierrc`; configure Husky + lint-staged at `.husky/pre-commit` (run lint-staged) and root `package.json` lint-staged config (eslint --fix + prettier --write on staged .ts/.tsx)
- [X] T013 Create `backend/jest.config.ts` (testEnvironment: node, testMatch: `tests/**/*.test.ts`, globalSetup: `tests/setup.ts`, coverageThresholds: statements/lines/functions ≥80% for `src/modules/**/*.service.ts`)

**Checkpoint**: Tooling configured — `npm install` and `docker compose up -d` work cleanly.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Common infrastructure with zero business logic. ALL user story phases depend on this phase completing first.

**⚠️ CRITICAL**: No user story work can begin until Phase 2 is complete.

- [X] T014 Create Zod-validated env config at `backend/src/config/env.config.ts` (parse all env vars at boot, throw on missing required vars, export typed `config` object with port, env, db, redis, jwt, storage, cors, mail fields)
- [X] T015 [P] Create singleton PrismaClient at `backend/src/common/db/prisma.ts` (single instance, global in dev to survive hot-reload, export as `prisma`)
- [X] T016 [P] Create singleton Redis client (ioredis) at `backend/src/common/cache/redis.ts` (configured from `config.redisUrl`, lazy connect, export as `redis`)
- [X] T017 [P] Create singleton pino logger at `backend/src/common/logger/logger.ts` (pino + pino-redact with paths `['password','passwordHash','token','secret','authorization']`; dev: pino-pretty transport; export as `logger`)
- [X] T018 Create BullMQ queue infrastructure at `backend/src/common/queue/dispatcher.ts` (JobDispatcher interface: enqueue/enqueueDelayed/enqueueWithPriority) and `backend/src/common/queue/adapters/bullmq.adapter.ts` (BullMQ Queue map per job name, priority levels: critical=1/high=2/default=3/low=4)
- [X] T019 [P] Create in-memory queue adapter at `backend/src/common/queue/adapters/memory.adapter.ts` (stores jobs in array, synchronously invokes registered handlers — for QUEUE_DRIVER=memory in tests) and BullMQ worker bootstrap at `backend/src/common/queue/worker.ts` (dynamically imports all `*.jobs.ts` handlers, creates BullMQ Workers per queue)
- [X] T020 Create DomainEvents typed map at `backend/src/common/events/domain-events.ts` (event name → payload type: `user.registered: {userId, email}`, `user.verified: {userId}`, `role.assigned: {userId, roleId}`) and DomainEventBus interface at `backend/src/common/events/domain-event-bus.ts` (on/off/emit typed by DomainEvents map)
- [X] T021 [P] Create mitt DomainEventBus singleton at `backend/src/common/events/mitt-event-bus.ts` (mitt instance wrapped in DomainEventBus interface, emit called only after awaited DB operations — never inside $transaction; export as `eventBus`)
- [X] T022 [P] Create hash utilities at `backend/src/common/utils/hash.util.ts` (hashPassword using bcrypt cost-12, verifyPassword, sha256 via Node crypto module)
- [X] T023 [P] Create JWT utilities at `backend/src/common/utils/jwt.util.ts` (signAccess: RS256 15 min, signRefresh: RS256 7d with jti via nanoid, verify(token): JwtPayload, decode(token): JwtPayload; load keys from config base64-decoded buffers)
- [X] T024 [P] Create API response util at `backend/src/common/utils/response.util.ts` (success\<T\>(data, meta?): ApiResponse\<T\>, fail(code, message, details?): ApiError) and pagination util at `backend/src/common/utils/pagination.util.ts` (parsePaginationQuery: extract page/size/sort with defaults, clamp size to MAX_PAGE_SIZE=100; buildPaginatedResult\<T\>)
- [X] T025 [P] Create additional utilities at `backend/src/common/utils/`: `slug.util.ts` (slugify), `code-generator.util.ts` (nanoid-based short codes), `date.util.ts` (formatDate, isExpired via date-fns), `file.util.ts` (getMimeType, sanitizeFilename), `validation.util.ts` (isEmail, isStrongPassword regex), `phone.util.ts` (formatPhone via libphonenumber-js), `timezone.util.ts` (toUTC, fromUTC), `current-user.util.ts` (AsyncLocalStorage for userId propagation across call stack), `sanitizer.util.ts` (stripHtml, escapeXss), `money.util.ts` (formatCurrency, toCents)
- [X] T026 [P] Create common constants at `backend/src/common/constants/`: `app.constant.ts` (MAX_PAGE_SIZE=100, DEFAULT_LOCALE='en', DEFAULT_PAGE_SIZE=20), `error-code.constant.ts` (ErrorCode object: VALIDATION_ERROR, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, INTERNAL_ERROR), `security.constant.ts` (JWT_HEADER='authorization', ACCESS_TOKEN_TTL=900, REFRESH_TOKEN_TTL=604800, BCRYPT_ROUNDS=12), `user-status.constant.ts` (UserStatus: ACTIVE/SUSPENDED/BANNED); barrel at `backend/src/common/constants/index.ts`
- [X] T027 [P] Create common types at `backend/src/common/types/`: `pagination.types.ts` (PaginationQuery, PaginatedResult\<T\>), `api-response.types.ts` (ApiResponse\<T\>, ApiError, ApiMeta), `express.d.ts` (extend Express.Request: user?: JwtPayload, correlationId: string); barrel at `backend/src/common/types/index.ts`
- [X] T028 Create HttpException hierarchy at `backend/src/common/exception/`: `http.exception.ts` (base class: statusCode, errorCode, message, details?), `not-found.exception.ts` (404/NOT_FOUND), `forbidden.exception.ts` (403/FORBIDDEN), `unauthorized.exception.ts` (401/UNAUTHORIZED), `conflict.exception.ts` (409/CONFLICT), `unprocessable.exception.ts` (422/VALIDATION_ERROR)
- [X] T029 [P] Create JWT auth middleware at `backend/src/common/middleware/auth.middleware.ts` (extract Bearer token from Authorization header, verify RS256 via jwtUtil.verify, check jti not in Redis key `blacklist:{jti}`, set req.user = decoded payload; throw UnauthorizedException on any failure)
- [X] T030 [P] Create permission guard middleware factory at `backend/src/common/middleware/require-permission.middleware.ts` (requirePermission(code: string): RequestHandler — checks req.user.permissions includes code, throws ForbiddenException if missing)
- [X] T031 [P] Create Zod validation middleware factory at `backend/src/common/middleware/validate.middleware.ts` (validate(schema: ZodSchema, target: 'body'|'query'|'params'): RequestHandler — on ZodError return 400 ApiError with field-level details array)
- [X] T032 [P] Create global error handler at `backend/src/common/middleware/error-handler.middleware.ts` (Express 4-arg error handler: HttpException → mapped status+code; unknown Error → 500 INTERNAL_ERROR; always include correlationId from req.correlationId)
- [X] T033 [P] Create Redis-backed rate limiters at `backend/src/common/middleware/rate-limit.middleware.ts` (authRateLimit: windowMs=60000 max=10 per IP; publicRateLimit: windowMs=60000 max=100 per IP; authenticatedRateLimit: windowMs=60000 max=500 per user; all use rate-limit-redis store with `redis` singleton)
- [X] T034 [P] Create correlation ID middleware at `backend/src/common/middleware/correlation-id.middleware.ts` (read X-Correlation-ID header or generate UUID v4 via crypto.randomUUID, set req.correlationId and response header X-Correlation-ID)
- [X] T035 Create Express app at `backend/src/app.ts` (apply global middleware in order: cors with CORS_ORIGINS allowlist — never `*`, helmet, correlationId, pino-http with logger, express.json with 10mb limit; placeholder router registrations for all 9 modules; mount error-handler last)
- [X] T036 Create HTTP server at `backend/src/server.ts` (create httpServer from app, listen on config.port, log "Server listening on port N"; handle SIGTERM/SIGINT: stop accepting, await httpServer.close, prisma.$disconnect, redis.quit, BullMQ worker close)
- [X] T037 Create global test setup at `backend/tests/setup.ts` (set process.env.DATABASE_URL = process.env.TEST_DATABASE_URL, set QUEUE_DRIVER='memory', import prisma; afterAll: await prisma.$disconnect)

**Checkpoint**: `npm run dev -w backend` starts cleanly, health check infrastructure wired, no business modules yet.

---

## Phase 3: User Story 1 — Developer Bootstraps a New Project (Priority: P1) 🎯 MVP

**Goal**: A developer clones the repo, runs setup commands, and within 5 minutes has the full stack running with `POST /api/v1/auth/register` and `POST /api/v1/auth/login` returning valid tokens.

**Independent Test**: Run quickstart steps 1–9, call `POST /api/v1/auth/register` → 201, call `POST /api/v1/auth/login` → 200 with accessToken. Verify `GET /api/v1/health` → 200 `{status:"ok"}`.

### Implementation for User Story 1

- [X] T038 [US1] Create Prisma schema at `backend/prisma/schema.prisma` with all 13 entities: User (tbl_users), Role (tbl_roles), Permission (tbl_permissions), RolePermission (tbl_role_permissions), UserRole (tbl_user_roles), RefreshToken (tbl_refresh_tokens), PasswordReset (tbl_password_resets), EmailVerification (tbl_email_verifications), Setting (tbl_settings), File (tbl_files), AuditLog (tbl_audit_logs), Notification (tbl_notifications), NotificationPreference (tbl_notification_preferences) — all with tbl_ prefix, UUID v4 PK, snake_case columns, deleted_at soft-delete where applicable, createdAt/updatedAt/@db.Timestamptz, and indexes per data-model.md
- [X] T039 [US1] Generate initial Prisma migration: run `npx prisma migrate dev --name create_base_schema` to produce `backend/prisma/migrations/YYYYMMDD000000_create_base_schema/migration.sql` covering all 13 tables
- [X] T040 [P] [US1] Create health check module at `backend/src/modules/health/health.controller.ts` (query `prisma.$queryRaw\`SELECT 1\`` and `redis.ping()` for db/cache status, return `{status:'ok', database:'ok'|'error', cache:'ok'|'error', uptime: process.uptime()}`) and `backend/src/modules/health/health.routes.ts` (GET /api/v1/health — public, no rate limit); register router in `backend/src/app.ts`
- [X] T041 [P] [US1] Create mail module types at `backend/src/modules/mail/mail.types.ts` (MailOptions: to, subject, html, text?, from?, attachments?) and mail service at `backend/src/modules/mail/mail.service.ts` (nodemailer createTransport from SMTP settings, sendMail wrapped in cockatiel pipeline: timeout 5s + exponential retry 3× + circuit-breaker 5 failures opens 60s)
- [X] T042 [P] [US1] Create mail BullMQ job handlers at `backend/src/modules/mail/mail.jobs.ts` (QUEUE_NAME='mail', job processor: extract MailOptions from job.data, call mailService.sendMail) and public module index at `backend/src/modules/mail/index.ts` (export: sendMail)
- [X] T043 [P] [US1] Create email HTML templates at `backend/src/modules/mail/templates/`: `welcome.html` (greeting + app link), `verify-email.html` (verification link with `{{name}}` and `{{verificationUrl}}` placeholders), `password-reset.html` (`{{resetUrl}}`, `{{expiryMinutes}}`), `order-confirmation.html` (placeholder stub)
- [X] T044 [US1] Create auth module types at `backend/src/modules/auth/auth.types.ts` (TokenPair: accessToken+expiresIn, JwtPayload: sub/email/permissions/jti/iat/exp, AuthSession type) and Zod schemas at `backend/src/modules/auth/auth.schema.ts` (RegisterDto: email+password(min8,upper,lower,digit,special)+firstName+lastName; LoginDto: email+password; RefreshDto: empty body; ForgotPasswordDto: email; ResetPasswordDto: token+newPassword; VerifyEmailDto: token)
- [X] T045 [US1] Create auth repository at `backend/src/modules/auth/auth.repository.ts` (createRefreshToken, findRefreshTokenByHash, revokeRefreshToken, revokeAllUserRefreshTokens, createPasswordReset, findPasswordResetByHash, markPasswordResetUsed, createEmailVerification, findEmailVerificationByHash, markEmailVerified — all via `prisma` singleton)
- [X] T046 [US1] Create auth service register + login at `backend/src/modules/auth/auth.service.ts`: register (check email unique via userRepo.findByEmail, hash password via hashUtil, create User via userRepo.create, create EmailVerification with 24h expiry, enqueue 'send-verification-email' job via jobDispatcher, emit 'user.registered' event); login (findByEmail, check status=active, verifyPassword, check emailVerified or throw 403, load permissions via rbacModule.getUserPermissions, sign RS256 token pair via jwtUtil, store sha256(refreshToken) in RefreshToken table, return TokenPair)
- [X] T047 [US1] Extend auth service at `backend/src/modules/auth/auth.service.ts` with full lifecycle: refresh (find RefreshToken by sha256(token), check not revoked/expired, if already-rotated → revokeAllUserRefreshTokens + throw 401, rotate token pair, blacklist old jti in Redis `SET blacklist:{jti} 1 EX {remainingTTL}`); logout (revoke current RefreshToken, blacklist access jti); logoutAll (revokeAllUserRefreshTokens, scan all active jtis and blacklist); forgotPassword (create PasswordReset with 1h expiry, enqueue 'send-password-reset' job); resetPassword (validate token not expired/used, hashPassword, userRepo.update, markPasswordResetUsed); verifyEmail (validate token not expired/verified, markEmailVerified, emit 'user.verified')
- [X] T048 [US1] Create auth BullMQ job handlers at `backend/src/modules/auth/auth.jobs.ts` (QUEUE_NAME='auth'; 'send-verification-email': build verificationUrl from job.data, call mailService.sendMail with verify-email template; 'send-password-reset': build resetUrl, call mailService with password-reset template) and DomainEvent listeners at `backend/src/modules/auth/auth.listeners.ts` (eventBus.on 'user.registered' → enqueue 'send-verification-email' job)
- [X] T049 [US1] Create auth controller at `backend/src/modules/auth/auth.controller.ts` (POST /register → authService.register → 201 success; POST /login → authService.login → 200 with TokenPair; POST /refresh → authService.refresh; POST /logout → authService.logout; POST /logout-all → authService.logoutAll; POST /forgot-password → 202 always (no email enumeration); POST /reset-password → 200; POST /verify-email → 200)
- [X] T050 [US1] Create auth routes at `backend/src/modules/auth/auth.routes.ts` (apply validate() middleware per endpoint, apply authRateLimit to /register + /login + /forgot-password, apply auth middleware to /logout + /logout-all); register auth router in `backend/src/app.ts` under `/api/v1`
- [X] T051 [P] [US1] Create auth module public index at `backend/src/modules/auth/index.ts` (export: verifyAccessToken wrapping jwtUtil.verify, getCurrentUserId from req.user.sub)
- [X] T052 [P] [US1] Create RBAC types at `backend/src/modules/rbac/rbac.types.ts` (RoleSummary: id/code/name/isSystem, PermissionCode as string type, PermissionsByModule grouped type) and Zod schemas at `backend/src/modules/rbac/rbac.schema.ts` (CreateRoleDto: code+name+description?, UpdateRoleDto: name?+description?, AssignPermissionsDto: permissionIds[], AssignRolesDto: roleIds[])
- [X] T053 [US1] Create RBAC repository foundation at `backend/src/modules/rbac/rbac.repository.ts` with getUserPermissions(userId: string): Promise\<string[]\> (JOIN tbl_user_roles + tbl_role_permissions + tbl_permissions WHERE user_id = userId AND role.deleted_at IS NULL, return permission codes array)
- [X] T054 [P] [US1] Create RBAC module public index at `backend/src/modules/rbac/index.ts` (export: getUserPermissions)
- [X] T055 [P] [US1] Create user module types at `backend/src/modules/user/user.types.ts` (UserSummary: id/email/firstName/lastName/displayName/status/emailVerified/createdAt, UserProfile extends UserSummary with locale/timezone/avatarUrl) and Zod schemas at `backend/src/modules/user/user.schema.ts` (UpdateProfileDto: firstName?/lastName?/displayName?/locale?/timezone?, ChangePasswordDto: currentPassword+newPassword)
- [X] T056 [US1] Create user repository at `backend/src/modules/user/user.repository.ts` (create(data): UserProfile, findById(id): UserProfile|null, findByEmail(email): User|null, update(id, data): UserProfile, listUsers(query: PaginationQuery): PaginatedResult\<UserSummary\>, updateStatus(id, status): void — all via `prisma`, return domain types not raw Prisma types)
- [X] T057 [P] [US1] Create user module public index at `backend/src/modules/user/index.ts` (export: getUserById wrapping userRepo.findById, checkEmailExists wrapping userRepo.findByEmail → boolean)
- [X] T058 [P] [US1] Create seed file at `backend/prisma/seeds/01_permissions.ts` (idempotent prisma.permission.upsert for all 17 permission codes: user.view.me, user.view.all, user.update.me, user.update.all, user.delete, role.view, role.create, role.update, role.delete, permission.view, settings.view, settings.manage, storage.upload, storage.view, audit.view, notification.view, notification.manage)
- [X] T059 [P] [US1] Create seed file at `backend/prisma/seeds/02_roles.ts` (upsert SUPER_ADMIN `{code:'SUPER_ADMIN', name:'Super Administrator', isSystem:true}`, ADMIN, USER)
- [X] T060 [P] [US1] Create seed file at `backend/prisma/seeds/03_role-permissions.ts` (SUPER_ADMIN → all 17 permissions; ADMIN → all except user.delete; USER → user.view.me, user.update.me, storage.upload, storage.view, notification.view — use deleteMany+createMany for idempotency)
- [X] T061 [P] [US1] Create seed file at `backend/prisma/seeds/04_admin-user.ts` (upsert email=admin@example.com, password=bcrypt(Admin@123,12), firstName=Admin, lastName=System, emailVerified=true, status=active; upsert UserRole linking to SUPER_ADMIN)
- [X] T062 [P] [US1] Create seed file at `backend/prisma/seeds/05_settings.ts` (upsert 9 settings: app.locale.default='en', app.locale.available=['en','vi'], app.theme.default='light', app.pagination.default=20, app.name='MyApp', feature.maintenance_mode=false, smtp.host='mailpit', smtp.port=1025, smtp.from='noreply@example.com')
- [X] T063 [P] [US1] Create seed file at `backend/prisma/seeds/06_sample-data.ts` (guard: skip if APP_ENV='production'; create 10 demo users (2xADMIN, 8xUSER) with Demo@123 password, 5 sample notifications per user, 20 audit log entries covering login/profile-update/role-assignment, 3 sample file metadata records with placeholder paths)
- [X] T064 [US1] Create seed orchestrator at `backend/prisma/seed.ts` (import and call 01→02→03→04→05→06 in sequence, each in try/catch with console.log; end with 'Database seeded successfully'; configure in `backend/package.json` under `prisma.seed`)
- [X] T065 [P] [US1] Create scaffold script at `backend/scripts/scaffold/module.sh` (accepts `<module-name>` arg, creates `backend/src/modules/{kebab}/`: controller.ts, service.ts, repository.ts, routes.ts, schema.ts, types.ts, index.ts — replacing PASCAL/SNAKE/KEBAB/CAMEL placeholders from templates in `scripts/scaffold/templates/`)
- [X] T066 [P] [US1] Create scaffold scripts at `backend/scripts/scaffold/`: `crud.sh` (adds list/getById/create/update/delete CRUD to existing module service+controller+routes), `migration.sh` (wraps `npx prisma migrate dev --name {verb_target}`), `seeder.sh` (generates idempotent seeder stub with upsert pattern and proper file naming NN_name.ts)
- [X] T067 [US1] Create `README.md` at repo root with: prerequisites table, 9-step setup sequence (clone→install→env→keys→docker→migrate→seed→start→verify), common commands (migration, seed, scaffold, reset), default credentials table, architecture diagram (text), service URLs table

**Checkpoint**: `docker compose up -d && npx prisma migrate deploy && npx prisma db seed && npm run dev -w backend` → health check 200, register 201, login 200 with accessToken.

---

## Phase 4: User Story 2 — End User Auth Lifecycle + Profile (Priority: P1)

**Goal**: Full auth lifecycle (verify email → refresh tokens → logout → forgot/reset password) and self-service profile management (view/edit profile, change password, sessions, avatar upload).

**Independent Test**: register → check Mailpit for email → POST /auth/verify-email → POST /auth/login → PATCH /users/me → POST /users/me/change-password → GET /users/me/sessions → POST /auth/logout-all → verify old tokens rejected.

### Implementation for User Story 2

- [X] T068 [US2] Create user service at `backend/src/modules/user/user.service.ts` (getMyProfile: userRepo.findById + map to UserProfile; updateProfile: validate+userRepo.update; changePassword: findById, verifyPassword(currentPassword), hashPassword(newPassword), update; getMySessions: prisma.refreshToken.findMany where userId + not revoked + not expired; revokeSession: verify token belongs to user, revokeRefreshToken)
- [X] T069 [US2] Create user controller at `backend/src/modules/user/user.controller.ts` (handle all user endpoints, call userService methods, return ApiResponse; avatar upload: receive file from multer, call storageModule.upload — storageModule imported from index.ts public export)
- [X] T070 [US2] Create user routes at `backend/src/modules/user/user.routes.ts` (GET /users/me, PATCH /users/me, POST /users/me/change-password, POST /users/me/avatar [multer single-file], GET /users/me/sessions, DELETE /users/me/sessions/:id — all behind auth middleware; GET /users, GET /users/:id, PATCH /users/:id/status — behind auth + requirePermission('user.view.all'/'user.update.all')); register router in `backend/src/app.ts`
- [X] T071 [P] [US2] Create user DomainEvent listeners at `backend/src/modules/user/user.listeners.ts` (eventBus.on 'role.assigned' → log or enqueue notification if notification module available; subscribe in app startup)
- [X] T072 [US2] Write unit tests for auth service at `backend/tests/unit/auth.service.test.ts` (mock userRepo, rbacModule, jobDispatcher, hashUtil, jwtUtil, redis; test: register creates user + queues job, register throws ConflictException on duplicate email, login returns TokenPair, login throws on wrong password, login throws on unverified email, refresh rotates token pair, refresh detects token theft → revokes all, logout blacklists jti, logoutAll revokes all tokens)
- [X] T073 [P] [US2] Write integration tests for auth routes at `backend/tests/integration/auth.routes.test.ts` (supertest + real TEST_DATABASE_URL + transaction rollback; test: POST /register → 201, POST /login valid → 200 with accessToken, POST /login invalid → 401, POST /refresh → 200 new token, POST /logout → 200 then rejected on retry)
- [X] T074 [P] [US2] Write unit tests for user service at `backend/tests/unit/user.service.test.ts` (mock userRepo; test: getMyProfile returns UserProfile, updateProfile persists changes, changePassword with wrong current password throws, getMySessions returns non-revoked sessions, revokeSession checks ownership)
- [X] T075 [P] [US2] Write integration tests for user routes at `backend/tests/integration/user.routes.test.ts` (supertest; test: GET /users/me → 200, PATCH /users/me → 200 with updated fields, POST /users/me/change-password → 200, GET /users requires permission → 403 without, → 200 with admin token)
- [X] T076 [P] [US2] Create baseline locale files at `backend/src/locales/en.json` and `backend/src/locales/vi.json` with translation keys: auth errors (INVALID_CREDENTIALS, EMAIL_NOT_VERIFIED, EMAIL_ALREADY_EXISTS, TOKEN_EXPIRED, TOKEN_INVALID, TOKEN_USED), user errors (USER_NOT_FOUND, WRONG_PASSWORD, ACCOUNT_SUSPENDED, ACCOUNT_BANNED), validation (field_required, field_min_length, field_invalid_email, password_too_weak)

**Checkpoint**: Full auth lifecycle works end-to-end. Profile CRUD functional. Tests pass.

---

## Phase 5: User Story 3 — Admin Manages Roles and Permissions (Priority: P2)

**Goal**: Admin creates roles, assigns permissions, assigns roles to users. Permission changes take effect within one token refresh cycle.

**Independent Test**: POST /roles → 201, POST /roles/:id/permissions with permissionIds → 200, POST /users/:id/roles → 200; login as that user → verify token contains assigned permissions; call permission-protected endpoint → 200; remove permission → re-login → 403.

### Implementation for User Story 3

- [X] T077 [US3] Extend RBAC repository at `backend/src/modules/rbac/rbac.repository.ts` with admin methods: listRoles(query: PaginationQuery): PaginatedResult\<RoleSummary\>, createRole(dto): Role, updateRole(id, dto): Role, softDeleteRole(id): void (throws ConflictException if isSystem=true), assignPermissionsToRole(roleId, permissionIds): void (deleteMany existing + createMany new), revokePermissionsFromRole(roleId, permissionIds): void, listPermissions(): PermissionsByModule (grouped by module field), assignRolesToUser(userId, roleIds): void (upsert UserRole rows), revokeRoleFromUser(userId, roleId): void
- [X] T078 [US3] Create RBAC service at `backend/src/modules/rbac/rbac.service.ts` (createRole, updateRole, deleteRole with system-role guard, listRoles, listPermissions, assignPermissionsToRole, revokePermissionsFromRole, assignRolesToUser, revokeRoleFromUser; emit 'role.created'/'role.assigned' DomainEvents after DB operations complete)
- [X] T079 [US3] Create RBAC controller at `backend/src/modules/rbac/rbac.controller.ts` (map all HTTP req/res to rbacService, return paginated ApiResponse for list endpoints)
- [X] T080 [US3] Create RBAC routes at `backend/src/modules/rbac/rbac.routes.ts` (GET /roles [role.view], POST /roles [role.create], PATCH /roles/:id [role.update], DELETE /roles/:id [role.delete], GET /permissions [permission.view], POST /roles/:id/permissions [role.update], DELETE /roles/:id/permissions/:permId [role.update], POST /users/:id/roles [user.update.all] — all behind auth + requirePermission); register in `backend/src/app.ts`
- [X] T081 [P] [US3] Write RBAC service unit tests at `backend/tests/unit/rbac.service.test.ts` (mock rbacRepo; test: createRole success, updateRole success, deleteRole throws on system role, listPermissions returns grouped, assignPermissionsToRole, revokePermissionsFromRole, assignRolesToUser emits event)

**Checkpoint**: Admin can create roles, assign permissions, assign to users. `GET /permissions` grouped by module. System roles protected from deletion.

---

## Phase 6: User Story 4 — Admin Configures Application Settings (Priority: P2)

**Goal**: Admin updates runtime settings via API. Changes reflect within 5 minutes (Redis TTL). Public settings accessible without auth.

**Independent Test**: PATCH /settings/app.name with new value → GET /settings/public → verify new value returned within cache TTL; attempt PATCH as non-admin → 403.

### Implementation for User Story 4

- [X] T082 [P] [US4] Create settings types at `backend/src/modules/settings/settings.types.ts` (SettingSummary: id/key/value/type/group/isPublic/description/updatedAt) and Zod schema at `backend/src/modules/settings/settings.schema.ts` (UpdateSettingDto: value validated as z.unknown())
- [X] T083 [US4] Create settings repository with Redis caching at `backend/src/modules/settings/settings.repository.ts` (findByKey(key): check Redis `setting:{key}` → return cached; miss → DB query → redis.set with EX=300; findByGroup(group): DB query; findPublic(): DB query isPublic=true; upsert(key, value): DB update + redis.del(`setting:{key}`))
- [X] T084 [US4] Create settings service at `backend/src/modules/settings/settings.service.ts` (getSetting(key): repo.findByKey, throws NotFoundException if not found; getPublicSettings(): repo.findPublic; listSettings(group?): repo.findByGroup or findAll; updateSetting(key, dto, actorId): repo.upsert)
- [X] T085 [US4] Create settings controller + routes at `backend/src/modules/settings/settings.controller.ts` and `backend/src/modules/settings/settings.routes.ts` (GET /settings/public [public + publicRateLimit]; GET /settings [auth + requirePermission('settings.view')]; PATCH /settings/:key [auth + requirePermission('settings.manage')]); register in `backend/src/app.ts`
- [X] T086 [P] [US4] Create settings module public index at `backend/src/modules/settings/index.ts` (export: getSetting, getPublicSettings) and write settings service unit tests at `backend/tests/unit/settings.service.test.ts` (test: getSetting returns cached value, getSetting DB miss populates cache, updateSetting invalidates cache, getPublicSettings filters non-public)

**Checkpoint**: Settings CRUD works. Redis cache invalidates on update. Public endpoint accessible without token.

---

## Phase 7: User Story 5 — User Uploads a File (Priority: P3)

**Goal**: Authenticated user uploads file (≤10MB, allowed MIME types). File stored via configured adapter. File ID + URL returned. File retrievable by ID.

**Independent Test**: POST /files/upload with valid JPEG → 201 with {id, url}; GET /files/:id → 200; POST with oversized file → 422; POST with disallowed MIME → 422.

### Implementation for User Story 5

- [X] T087 [P] [US5] Create storage interface and types at `backend/src/modules/storage/storage.types.ts` (FileStorage interface: upload(buffer, meta: UploadMeta): Promise\<StoredFile\>; delete(storagePath): Promise\<void\>; getUrl(storagePath): string; UploadMeta: originalName/mimeType/sizeBytes/uploadedBy; StoredFile: storagePath/publicUrl/provider; FileMeta: all tbl_files fields as domain type)
- [X] T088 [P] [US5] Create local filesystem adapter at `backend/src/modules/storage/adapters/local.adapter.ts` (implements FileStorage: mkdir UPLOAD_DIR/{uuid}, write buffer to {uuid}/{sanitizedFilename}, return storagePath=relative path + publicUrl constructed as `{BASE_URL}/api/v1/files/:fileId`)
- [X] T089 [P] [US5] Create S3 adapter at `backend/src/modules/storage/adapters/s3.adapter.ts` (implements FileStorage with @aws-sdk/client-s3 PutObjectCommand; getUrl: GetObjectCommand pre-signed URL 3600s; throws NotImplementedError if AWS_BUCKET not configured — functional stub for production use)
- [X] T090 [P] [US5] Create GCS adapter stub at `backend/src/modules/storage/adapters/gcs.adapter.ts` (implements FileStorage interface, constructor throws NotImplementedError with 'Configure GCS credentials to use GCS adapter' message)
- [X] T091 [US5] Create storage repository at `backend/src/modules/storage/storage.repository.ts` (createFileRecord(data): FileMeta, findFileById(id): FileMeta|null — exclude soft-deleted, softDeleteFile(id): void — all via `prisma`)
- [X] T092 [US5] Create storage service at `backend/src/modules/storage/storage.service.ts` (selectAdapter by STORAGE_PROVIDER env: local|s3|gcs; upload(file: Express.Multer.File, uploadedBy): check mimeType in ALLOWED_MIME_TYPES (images + PDFs + office docs), sizeBytes ≤ MAX_FILE_SIZE_MB×1024×1024, call adapter.upload, save record via storageRepo; getFileMeta(id): storageRepo.findFileById or throw NotFoundException; deleteFile(id): adapter.delete + storageRepo.softDeleteFile)
- [X] T093 [US5] Create storage routes at `backend/src/modules/storage/storage.routes.ts` (POST /files/upload: auth + requirePermission('storage.upload') + multer({limits:{fileSize:10MB}}).single('file'); GET /files/:id: auth + requirePermission('storage.view')); register in `backend/src/app.ts`
- [X] T094 [P] [US5] Create storage module public index at `backend/src/modules/storage/index.ts` (export: getFileUrl, getFileMeta) and write storage service unit tests at `backend/tests/unit/storage.service.test.ts` (mock adapter + repo; test: upload validates MIME, upload rejects oversized file, upload stores correctly + saves DB record, getFileMeta returns null for soft-deleted)

**Checkpoint**: File upload to local adapter works. MIME + size validation enforced. Retrieval by ID works. Avatar upload in user profile uses this module.

---

## Phase 8: User Story 6 — Application Serves Content in Multiple Languages (Priority: P3)

**Goal**: Language detection from Accept-Language header and saved user preference. Error messages in correct locale. Locale files served to frontend.

**Independent Test**: POST /auth/login with wrong password + `Accept-Language: vi` header → 401 with Vietnamese error message; POST with `Accept-Language: en` → English message; GET /api/v1/i18n/en → returns locale JSON.

### Implementation for User Story 6

- [X] T095 [US6] Create i18next setup and detection middleware at `backend/src/modules/i18n/i18n.middleware.ts` (initialize i18next with i18next-http-middleware: detection order = req.user?.locale (if authenticated) → Accept-Language header → getSetting('app.locale.default') → fallback 'en'; load en/vi from `src/locales/{lang}.json`; export `i18nMiddleware` and call `app.use(i18nMiddleware)` before route handlers in `backend/src/app.ts`)
- [X] T096 [P] [US6] Create i18n controller + routes at `backend/src/modules/i18n/i18n.controller.ts` (GET /api/v1/i18n/:lang: validate :lang against getPublicSettings('app.locale.available'), read `src/locales/{lang}.json`, return JSON content; 404 on unknown locale) and `backend/src/modules/i18n/i18n.routes.ts`; register in `backend/src/app.ts`
- [X] T097 [P] [US6] Create i18n module public index at `backend/src/modules/i18n/index.ts` (export: `t(key, options?)` wrapper around `i18next.t`); update all HttpException subclasses to use `t()` for message strings so they respect current locale
- [X] T098 [P] [US6] Expand locale files `backend/src/locales/en.json` and `backend/src/locales/vi.json` to cover all module error message keys (minimum 30 keys per locale): auth (8 keys), user (6 keys), rbac (5 keys), settings (3 keys), storage (4 keys), validation (8 keys), common (4 keys)

**Checkpoint**: `Accept-Language: vi` on any endpoint with an error returns Vietnamese message. Locale endpoint returns correct JSON. User saved locale preference overrides header.

---

## Phase 9: User Story 7 — Audit Log Records Sensitive Operations (Priority: P3)

**Goal**: Every sensitive mutation recorded with actor/action/before-after/IP/timestamp. Immutable. Queryable by auditors.

**Independent Test**: Perform a role assignment (POST /users/:id/roles) then GET /audit-logs?action=role.assigned_to_user → audit entry present with before/after state, actorId, IP.

### Implementation for User Story 7

- [X] T099 [P] [US7] Create audit types at `backend/src/modules/audit/audit.types.ts` (AuditAction as const object: auth.login_success, auth.login_failed, auth.password_reset, auth.email_verified, user.profile_updated, user.password_changed, user.status_changed, role.created, role.updated, role.deleted, permission.assigned, role.assigned_to_user; AuditEntry type matching tbl_audit_logs columns)
- [X] T100 [US7] Create audit repository at `backend/src/modules/audit/audit.repository.ts` (createLog(entry): prisma.auditLog.create — INSERT ONLY, no update/delete methods exist; queryLogs(filters: {actorId?, entityType?, entityId?, action?, from?, to?}, pagination): PaginatedResult\<AuditEntry\> with Prisma where-clause builder)
- [X] T101 [US7] Create audit service at `backend/src/modules/audit/audit.service.ts` (log(action, entityType?, entityId?, before?, after?, req?): extract IP/userAgent/correlationId from AsyncLocalStorage or req param, call auditRepo.createLog; withAudit\<T\>(action, entityId, fn: () => Promise\<T\>): call fn, capture before (fetch entity pre-fn) and after (result), call log; queryLogs(filters, pagination))
- [X] T102 [US7] Create audit routes at `backend/src/modules/audit/audit.routes.ts` (GET /audit-logs: auth + requirePermission('audit.view') + validate query params actorId/entityType/entityId/action/from/to/page/size); create audit controller at `backend/src/modules/audit/audit.controller.ts`; register in `backend/src/app.ts`
- [X] T103 [P] [US7] Create audit module public index at `backend/src/modules/audit/index.ts` (export: withAudit, log)
- [X] T104 [P] [US7] Integrate audit into auth service at `backend/src/modules/auth/auth.service.ts`: call `auditLog(AuditAction.auth.login_success, ...)` on successful login; `auditLog(AuditAction.auth.login_failed, ...)` on failed login; `auditLog(AuditAction.auth.password_reset, ...)` on resetPassword; `auditLog(AuditAction.auth.email_verified, ...)` on verifyEmail
- [X] T105 [P] [US7] Integrate audit into user service at `backend/src/modules/user/user.service.ts`: auditLog on updateProfile (before/after diff), changePassword (no before/after — security), updateStatus (before/after status)
- [X] T106 [P] [US7] Integrate audit into RBAC service at `backend/src/modules/rbac/rbac.service.ts`: auditLog on createRole, updateRole (before/after), deleteRole, assignPermissionsToRole, revokePermissionsFromRole, assignRolesToUser (before/after)

**Checkpoint**: Any sensitive operation (login, profile update, role assignment) produces a record in GET /audit-logs. Records are immutable (no update/delete endpoints). Pagination and filters work.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Notification module, frontend SPA, OpenAPI docs, E2E tests, and final documentation.

- [X] T107 [P] Create notification module types at `backend/src/modules/notification/notification.types.ts` (NotificationChannel: inapp|email|push|sms; DispatchNotificationDto: userId/type/title/body/payload?/channels; ChannelHandler interface: send(dto): Promise\<void\>) and Zod schemas at `backend/src/modules/notification/notification.schema.ts`
- [X] T108 Create notification repository at `backend/src/modules/notification/notification.repository.ts` (create(dto): Notification, findByUserId(userId, pagination): PaginatedResult\<Notification\>, markAsRead(id, userId): void, markAllAsRead(userId): void, countUnread(userId): number — all via `prisma`)
- [X] T109 Create notification service at `backend/src/modules/notification/notification.service.ts` (dispatch: create DB record, select channel handler(s) by dto.channels, call handler.send for each; listNotifications, markRead, markAllRead, getUnreadCount)
- [X] T110 [P] Create fully-implemented email channel at `backend/src/modules/notification/channels/email.channel.ts` (implements ChannelHandler: call mail module sendMail with notification body as HTML); create stubs at `backend/src/modules/notification/channels/inapp.channel.ts`, `push.channel.ts`, `sms.channel.ts` (implement interface, log warn 'channel not implemented', resolve without error)
- [X] T111 Create notification BullMQ job handlers at `backend/src/modules/notification/notification.jobs.ts` (QUEUE_NAME='notification'; 'dispatch-notification': call notificationService.dispatch from job.data) and DomainEvent listeners at `backend/src/modules/notification/notification.listeners.ts` (on 'user.registered' → dispatch welcome notification via email channel; on 'role.assigned' → dispatch role-assigned in-app notification)
- [X] T112 [P] Create notification routes at `backend/src/modules/notification/notification.routes.ts` (GET /notifications [auth, pagination], PATCH /notifications/:id/read [auth], POST /notifications/read-all [auth]); notification controller at `backend/src/modules/notification/notification.controller.ts`; public index at `backend/src/modules/notification/index.ts`; register in `backend/src/app.ts`; wire notification.listeners in app startup
- [X] T113 [P] Bootstrap frontend React + Vite + Tailwind at `frontend/src/`: initialize Tailwind config at `frontend/tailwind.config.ts`, global CSS at `frontend/src/app/globals.css`; initialize shadcn/ui (add Button, Input, Label, Form, Table, Dialog, Sheet, Toast, Badge, Dropdown, Skeleton); create project structure (app/, pages/, widgets/, features/, entities/, shared/); export barrel from each layer
- [X] T114 [P] Create Axios singleton + interceptors at `frontend/src/shared/api/client.ts` (baseURL from VITE_API_URL, request interceptor: attach `Authorization: Bearer {accessToken}` from auth store; response interceptor: on 401 call POST /auth/refresh, update store, retry original request once; on 403/422/400 extract ApiError shape)
- [X] T115 Create Auth Zustand store at `frontend/src/shared/hooks/useAuth.ts` (state: accessToken|null, user: UserProfile|null, permissions: string[], actions: login, logout, setUser, setToken) and `frontend/src/app/providers/AuthProvider.tsx` (on mount: attempt POST /auth/refresh to hydrate store from refresh token cookie; show loading spinner during hydration)
- [X] T116 [P] Create usePermission hook at `frontend/src/shared/hooks/usePermission.ts` (hasPermission(code): boolean — checks permissions array from auth store) and `<Can>` component at `frontend/src/shared/ui/Can.tsx` (render `{children}` only if `hasPermission(permission)` is true, fallback to null or `fallback` prop)
- [X] T117 [P] Create React Router v6 routing at `frontend/src/app/router.tsx` (PublicRoute: redirect to / if authenticated; ProtectedRoute: redirect to /login if not authenticated; routes: / → Dashboard, /login, /register, /profile, /users, /roles, /settings, /audit, * → NotFound)
- [X] T118 [P] Create AppShell widget at `frontend/src/widgets/AppShell/` (Header: logo, user avatar dropdown with logout; Sidebar: nav links filtered by `<Can>` for admin routes; layout wrapper with responsive collapse); create shared primitives at `frontend/src/shared/ui/` (PageHeader, DataTable with pagination, LoadingSpinner, ErrorBoundary)
- [X] T119 [P] Create auth feature at `frontend/src/pages/LoginPage.tsx` (RHF+Zod form, POST /auth/login, store token, redirect to /), `frontend/src/pages/RegisterPage.tsx` (RHF+Zod form, POST /auth/register, redirect to /login with success toast) and `frontend/src/features/auth/` (ForgotPasswordForm.tsx, ResetPasswordForm.tsx with token from URL query param)
- [X] T120 [P] Create user profile feature at `frontend/src/pages/ProfilePage.tsx` (TanStack Query for GET /users/me, RHF form for PATCH /users/me with optimistic update, avatar upload section calling POST /users/me/avatar, sessions DataTable with DELETE /users/me/sessions/:id action) and `frontend/src/features/user-profile/`

- [X] T121 [P] Create role management feature at `frontend/src/pages/RolesPage.tsx` (TanStack Query for GET /roles, DataTable with create/edit/delete actions behind `<Can permission="role.create">`, permission assignment Dialog with checkbox list from GET /permissions, POST /roles/:id/permissions on save) and `frontend/src/features/role-management/`
- [X] T122 [P] Create settings feature at `frontend/src/pages/SettingsPage.tsx` (TanStack Query for GET /settings grouped by category, inline PATCH /settings/:key on cell edit with optimistic update, hidden from non-admin via `<Can permission="settings.view">`) and `frontend/src/features/settings-manager/`
- [X] T123 [P] Create audit log feature at `frontend/src/pages/AuditLogPage.tsx` (TanStack Query for paginated GET /audit-logs, DataTable with filter bar for action/actorId/entityType/dateRange, expandable row showing before/after JSON diff, read-only — no mutating actions) and `frontend/src/features/audit-log-viewer/`
- [X] T124 Add swagger-jsdoc OpenAPI 3.0 annotations to all route files in `backend/src/modules/` (auth, user, rbac, settings, storage, i18n, audit, notification routes — document request body, response schema, auth requirement, error responses); mount swagger-ui-express at `GET /api/docs` in `backend/src/app.ts` behind `APP_ENV !== 'production'` guard
- [X] T125 [P] Create Playwright E2E test suite at `frontend/tests/e2e/`: `auth.spec.ts` (register new user → open Mailpit UI → click verify link → login → GET /users/me → logout cycle), `user-profile.spec.ts` (login → update displayName → reload → verify persisted), `rbac.spec.ts` (login as admin → create role → assign permission → assign role to new user → logout → login as that user → verify permission-protected endpoint 200 vs 403)
- [X] T126 Create `docs/CHANGELOG.md` with version 1.0.0 entry (date 2026-06-17, all 9 modules, ~55 endpoints, infrastructure decisions summary)
- [X] T127 [P] Create `docs/work-log/2026-06.md` with June 2026 implementation summary (modules delivered, key architecture decisions, test coverage achieved, known limitations: notification channels are stubs, no WebSocket for real-time notifications, no 2FA)

**Checkpoint**: Full stack running. All 9 backend modules operational. React SPA navigable. E2E auth flow passes.

---

## Phase 11: Social OAuth Login (FR-043–FR-049)

**Goal**: Add Google and Facebook OAuth login to the existing auth module. No sessions. Same JWT TokenPair returned after OAuth callback. Existing email/password flow untouched.

**Independent Test**: Click "Login with Google" on frontend → consent → redirect to `/auth/callback?access_token=xxx` → Zustand store populated → navigate to dashboard. Verify `GET /users/me` returns correct profile.

**Dependencies**: Requires Phase 3 (auth module), Phase 4 (user module), Phase 2 (Prisma + Redis). Can run after Phase 10.

- [X] T128 [P] Install OAuth deps: `npm install passport passport-google-oauth20 passport-facebook --workspace backend` and `npm install -D @types/passport @types/passport-google-oauth20 @types/passport-facebook --workspace backend`; update `.env.example` with `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `OAUTH_CALLBACK_BASE_URL`
- [X] T129 Create Prisma migration `add_oauth_providers_table`: add `tbl_oauth_providers` (id UUID PK, user_id FK→tbl_users onDelete:Cascade, provider VARCHAR, provider_id VARCHAR, access_token TEXT nullable, refresh_token TEXT nullable, expires_at TIMESTAMPTZ nullable, created_at TIMESTAMPTZ default now()); @@unique([provider, provider_id]); add `oauthProviders OAuthProvider[]` relation to User model; run `npx prisma migrate dev --name add_oauth_providers_table` and `npx prisma generate`
- [X] T130 Add `OAuthProfile` type to `backend/src/modules/auth/auth.types.ts` (`{ id: string; email: string; firstName: string; lastName: string; avatarUrl?: string }`) and `OAuthProviderName` type (`'google' | 'facebook'`)
- [X] T131 Add OAuth repository methods to `backend/src/modules/auth/auth.repository.ts`: `upsertOAuthProvider(data: {userId, provider, providerId, accessToken?, refreshToken?, expiresAt?}): Promise<void>` and `findOAuthProvider(provider: string, providerId: string): Promise<OAuthProvider | null>` — both via `prisma` singleton
- [X] T132 Add `oauthLogin(provider: OAuthProviderName, profile: OAuthProfile): Promise<TokenPair>` to `backend/src/modules/auth/auth.service.ts`: (1) `userRepo.findByEmail(profile.email)` — if not found, `userRepo.create({email, firstName, lastName, passwordHash: null, emailVerified: true, status: ACTIVE})`; (2) `authRepo.upsertOAuthProvider({userId, provider, providerId: profile.id})`; (3) `rbacModule.getUserPermissions(user.id)`; (4) `jwtUtil.signPair(...)` → return TokenPair; (5) `auditLog(AuditAction.auth.login_success, ...)` — identical to email login path
- [X] T133 Create Passport strategies at `backend/src/modules/auth/oauth/google.strategy.ts` (GoogleStrategy with `clientID/clientSecret` from env, `callbackURL: OAUTH_CALLBACK_BASE_URL + '/api/v1/auth/google/callback'`, `scope: ['profile','email']`, `session: false`; in verify callback: build `OAuthProfile` from Google profile, call `authService.oauthLogin('google', profile)`, done(null, tokenPair)) and `backend/src/modules/auth/oauth/facebook.strategy.ts` (same pattern with FacebookStrategy, `profileFields: ['id','emails','name','picture']`)
- [X] T134 [P] Add 4 OAuth routes to `backend/src/modules/auth/auth.routes.ts` using `passport.authenticate()` with `session: false`: `GET /auth/google` (set signed `oauth_state` cookie 30s, then `passport.authenticate('google', {state})`); `GET /auth/google/callback` (verify `req.query.state === req.signedCookies.oauth_state` → throw 401 if mismatch, clear cookie, authenticate → set httpOnly `refresh_token` cookie, redirect `FRONTEND_URL/auth/callback?access_token=xxx`); same pattern for `/auth/facebook` and `/auth/facebook/callback`; apply `publicRateLimit` to all 4; register Passport strategies before routes in `backend/src/app.ts`
- [X] T135 Write unit tests at `backend/tests/unit/auth-oauth.service.test.ts`: mock `userRepo`, `authRepo`, `rbacModule`, `jwtUtil`, `auditLog`; test: (1) `oauthLogin` creates new user when email not found; (2) `oauthLogin` links provider to existing account (no new user); (3) `oauthLogin` returns valid TokenPair; (4) state mismatch in callback → 401 thrown
- [X] T136 [P] Add `OAuthCallbackPage` at `frontend/src/pages/OAuthCallbackPage.tsx` (reads `?access_token` from URL, calls `useAuth().setToken()`, navigates to `/`; shows `<LoadingSpinner>` during hydration; on missing token navigates to `/login?error=oauth_failed`); register route `/auth/callback` as a `PublicRoute` in `frontend/src/app/router.tsx`
- [X] T137 [P] Add social login buttons to `frontend/src/pages/LoginPage.tsx` — two `<a href="/api/v1/auth/google">` and `<a href="/api/v1/auth/facebook">` styled as shadcn/ui `Button variant="outline"` with provider icons; add `?error=oauth_failed` query param detection to show a Toast error when redirected back after failure
- [X] T138 [P] Add swagger-jsdoc annotations for 4 new OAuth routes in `backend/src/modules/auth/auth.routes.ts`; update `docs/CHANGELOG.md` with OAuth entry under "Unreleased"; update `docs/work-log/2026-06.md` with OAuth implementation notes

**Checkpoint**: GET /api/v1/auth/google → browser redirects to Google → consent → callback → redirect to `localhost:3000/auth/callback?access_token=xxx` → dashboard loads → GET /users/me returns profile. Repeat for Facebook. Email/password login still works unchanged.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 completion — **BLOCKS all user story phases**
- **US1 (Phase 3)**: Depends on Phase 2 — delivers working auth + bootstrap
- **US2 (Phase 4)**: Depends on Phase 3 (user repo + auth module exist)
- **US3 (Phase 5)**: Depends on Phase 2 (can start in parallel with US2 after Phase 2)
- **US4 (Phase 6)**: Depends on Phase 2 only (independent of US2/US3)
- **US5 (Phase 7)**: Depends on Phase 2 only (independent)
- **US6 (Phase 8)**: Depends on Phase 3 (i18n reads user locale from auth token)
- **US7 (Phase 9)**: Depends on US2+US3+US4 (audit integrates into those services)
- **Polish (Phase 10)**: Depends on all desired user stories complete

### User Story Dependencies

| Story | Priority | Depends on | Can start after |
|-------|----------|-----------|-----------------|
| US1 | P1 | Phase 2 | Phase 2 complete |
| US2 | P1 | US1 (user repo) | US1 complete |
| US3 | P2 | Phase 2 | Phase 2 complete (parallel with US1/US2) |
| US4 | P2 | Phase 2 | Phase 2 complete (parallel) |
| US5 | P3 | Phase 2 | Phase 2 complete (parallel) |
| US6 | P3 | US1 (auth for locale) | US1 complete |
| US7 | P3 | US1+US2+US3 (integrates into their services) | US3 complete |

### Within Each Phase

- Tasks marked [P] have no intra-phase dependencies — run in parallel
- Within a module: types/schema before repository, repository before service, service before controller+routes
- Seed tasks (T058-T063) are all [P] — no inter-seed dependencies at creation time; T064 (orchestrator) depends on all

---

## Parallel Example: Phase 2 (Foundational)

```bash
# All of these can run in parallel (separate files, no shared state):
T015 backend/src/common/db/prisma.ts
T016 backend/src/common/cache/redis.ts
T017 backend/src/common/logger/logger.ts
T022 backend/src/common/utils/hash.util.ts
T023 backend/src/common/utils/jwt.util.ts
T024 backend/src/common/utils/response.util.ts + pagination.util.ts
T025 backend/src/common/utils/ (10 additional utils)
T026 backend/src/common/constants/ (4 constant files)
T027 backend/src/common/types/ (3 type files)
T029 backend/src/common/middleware/auth.middleware.ts
T030 backend/src/common/middleware/require-permission.middleware.ts
T031 backend/src/common/middleware/validate.middleware.ts
T032 backend/src/common/middleware/error-handler.middleware.ts
T033 backend/src/common/middleware/rate-limit.middleware.ts
T034 backend/src/common/middleware/correlation-id.middleware.ts
# T028 (exceptions) can run in parallel once T027 (types) is done
# T018+T019 (queue) can run in parallel
# T020+T021 (events) can run in parallel
# T035 (app.ts) depends on T029–T034 being complete
# T036 (server.ts) depends on T035
```

## Parallel Example: US1 (Phase 3) — After T038+T039 complete

```bash
# These can all run in parallel (separate modules/files):
T040 health module (health.controller.ts + health.routes.ts)
T041 mail module (mail.service.ts + mail.types.ts)
T042 mail jobs + index
T043 email templates
T044+T045+T046+T047+T048+T049+T050 auth module (sequential within)
T052+T053+T054 rbac foundation (sequential within)
T055+T056+T057 user foundation (sequential within)
T058 01_permissions.ts seed
T059 02_roles.ts seed
T062 05_settings.ts seed
T065 module.sh scaffold
T066 crud/migration/seeder.sh scripts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational — **critical, blocks everything**
3. Complete Phase 3: US1 (bootstrap + full auth)
4. **STOP and VALIDATE**: run quickstart steps, verify register + login + health check work
5. Deploy/demo this increment

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. US1 → auth works, bootstrap complete (MVP!)
3. US2 → full user lifecycle + profile management
4. US3 + US4 (parallel) → admin features complete
5. US5 + US6 + US7 (parallel) → storage, i18n, audit
6. Phase 10 → notifications, frontend, docs

### Parallel Team Strategy

With 3 developers after Phase 2:
- **Dev A**: US1 (auth + bootstrap) → US2 (user profile)
- **Dev B**: US3 (RBAC admin) → US7 (audit)
- **Dev C**: US4 (settings) → US5 (storage) → US6 (i18n)

---

## Phase 12 — Analysis Remediation (2026-06-19)

Fixes for issues C1, C2, H1, H2 identified by `/speckit-analyze`.

- [X] T139 **C1 — P3/P5 violation**: Route all user DB access in `auth.service.ts` through `user/index.ts` instead of direct `prisma.user.*` calls — update `user.repository.ts` (nullable passwordHash, richer `findByEmail`), add `findUserByEmail`/`createUser`/`updateUser` exports in `user/index.ts`, rewrite `auth.service.ts` to use lazy module functions, update `auth.service.test.ts` and `auth-oauth.service.test.ts` to mock user module functions instead of prisma (34 tests pass)
- [X] T140 **H1 — P9 violation**: Add mandatory `updated_at`, `created_by`, `updated_by` columns to `tbl_oauth_providers` — update `backend/prisma/schema.prisma` OAuthProvider model, create migration `20260619000000_add_p9_columns_to_oauth_providers`, regenerate Prisma client
- [X] T141 **H2 — French locale**: Create `backend/src/locales/fr.json` with 30+ translation keys mirroring `en.json`; update `backend/prisma/seeds/05_settings.ts` to set `app.locale.available = ['en', 'vi', 'fr']`
- [X] T142 **C2 — Missing tests**: Create `backend/tests/integration/auth-oauth.routes.test.ts` (6 supertest tests for OAuth state verification middleware); configure vitest jsdom environment in `frontend/vite.config.ts` with `src/test-setup.ts`; create `frontend/src/pages/OAuthCallbackPage.test.tsx` (4 tests) and `frontend/src/pages/LoginPage.social.test.tsx` (5 tests) — all 9 frontend tests pass; full backend suite: 98 tests pass

---

## Notes

- `[P]` tasks have no intra-phase dependencies — different files, safe to parallelize
- `[US#]` label maps every task to a specific user story for traceability
- Each user story phase ends with a testable increment (see **Independent Test** per phase)
- Scaffold scripts (T065–T066) must be created before any new modules are added beyond the 9 built-in ones
- Never scan `node_modules/` or `dist/` — use `package.json` for dependency info
- Commit after each task or logical group; use conventional commits (feat/chore/fix)
- Constitution P18: RS256 only — never use HS256 anywhere in jwt.util.ts
- Constitution P9: all new tables must use `tbl_` prefix, UUID PK, snake_case columns
- Constitution P7: cross-module communication only via `index.ts` public exports (sync) or `eventBus` (async)
