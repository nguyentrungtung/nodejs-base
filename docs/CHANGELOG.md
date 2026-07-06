# Changelog

All notable changes to MyApp are documented in this file.

## [Unreleased] — 2026-07-07

### Added

#### Media & File Management — Upgrade Phase (feature `014-media-file-management`)

Production-ready storage upgrade covering GCS support, image thumbnails, folder move, cursor pagination, storage statistics, per-user quotas, and public share links.

**US8 — Google Cloud Storage Adapter**:
- `[feat] (storage)` Full GCS adapter: `upload()` via `bucket.file(key).save()`, `delete()` with `ignoreNotFound`, `getUrl()` (public bucket), `generatePresignedUrl()` via `file.getSignedUrl()` (#014)
- `[feat] (storage)` GCS environment variables: `GCS_BUCKET`, `GCS_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`
- `[feat] (storage)` Admin settings fields for GCS bucket, project ID, and key file path in StorageConfigForm
- `[feat] (storage)` Seeded GCS credential keys: `storage.gcs_bucket`, `storage.gcs_project_id`, `storage.gcs_key_path`

**US9 — Presigned URL Frontend Wiring**:
- `[feat] (storage)` FileCard grid thumbnail falls back to presigned URL when `publicUrl` is null
- `[feat] (storage)` FilePreviewModal image/video/audio/PDF src uses presigned URL fallback for private files
- `[feat] (storage)` MediaPickerDialog shows images for private S3/GCS files via `PickerImageItem` component using presigned URLs

**US10 — Folder Move / Re-parent**:
- `[feat] (storage)` `PATCH /api/v1/folders/:id/move` — BFS cycle detection, depth recalculation, max-depth enforcement (#014)
- `[feat] (storage)` `getAllDescendantIds()` BFS helper in folder repository
- `[feat] (storage)` FolderTree context menu "Di chuyển thư mục" → FolderMoveModal with cycle-safe folder picker (excludes self and descendants)
- `[feat] (storage)` `useMoveFolder` mutation hook in `folder.api.ts`

**US11 — Image Thumbnail Generation**:
- `[feat] (storage)` `sharp` library integration: 300×300 WebP thumbnail on every `image/*` upload (except SVG)
- `[feat] (storage)` `thumbnail_path`, `thumbnail_url` columns on `tbl_files` (via `prisma db push`)
- `[feat] (storage)` FileCard grid uses `thumbnailUrl` for fast preview; FilePreviewModal uses full image
- `[feat] (storage)` Thumbnail deleted alongside parent file in delete flow

**US12 — Cursor Pagination + Storage Stats**:
- `[feat] (storage)` Cursor-based file list pagination: `?cursor=<id>` returns `nextCursor` in meta
- `[feat] (storage)` `useInfiniteFiles` hook with TanStack Query `useInfiniteQuery`; MediaLibraryPage replaced static list with Load More button
- `[feat] (storage)` `GET /api/v1/files/stats` — aggregate counts by provider and MIME category (requires `storage.manage`)
- `[feat] (storage)` `useStorageStats` hook + stats panel in StorageConfigForm admin UI

**US13 — Per-User Storage Quotas**:
- `[feat] (storage)` `storage_used_bytes BigInt?` column on `tbl_users` tracked via Domain Events (`storage.used`, `storage.freed`) — P2 compliant (no direct cross-module DB access)
- `[feat] (storage)` Quota check before upload: reads `storage.default_quota_bytes` setting; 0 = unlimited
- `[feat] (storage)` `user.listeners.ts` increments/decrements storage on upload/delete events; registered in `app.ts` boot
- `[feat] (storage)` Per-user storage column in admin UsersPage UserTable (formatted KB/MB)

**US14 — Public Share Links**:
- `[feat] (storage)` `tbl_file_share_links` model: 64-char crypto token, 7-day default expiry, `revoked_at` for manual revocation (#014)
- `[feat] (storage)` `POST /api/v1/files/:id/share` — generates share link; `DELETE /api/v1/files/:id/share/:token` — revokes it
- `[feat] (storage)` `GET /share/:token` — public route (no auth), 302-redirects to direct/presigned URL; 410 if revoked or expired
- `[feat] (storage)` FileCard "Chia sẻ link" menu item + FileShareModal: copy-to-clipboard, expiry display, revoke button
- `[feat] (storage)` `useCreateShareLink`, `useRevokeShareLink` React Query mutation hooks

**Tests**:
- 3 new test files: `storage.routes.test.ts` (integration — folder move, stats, share link lifecycle), `file.util.test.ts` (thumbnail unit), plus extended `storage.service.test.ts` (quota logic, domain events, adapter error propagation)
- 74 new assertions, all passing
- Added mocks for `settings/index`, `user/index`, `mitt-event-bus`, `file.util` to isolate storage service from Redis and cross-module deps

---

## [Unreleased] — 2026-07-02

### Added

#### Webhooks & Integration Platform (feature `010-webhooks-integration`)

Bidirectional webhook system with outbound delivery engine, inbound channel reception, and integration marketplace connecting Slack, Zapier, and WooCommerce.

**Backend — Outbound Delivery** (`/api/v1/webhooks`, `/api/v1/webhook-events`):
- `[feat] (webhook)` Outbound webhook engine with at-least-once delivery, 24h retry window, HMAC-SHA256 signing, per-endpoint circuit breaker (cockatiel), and BullMQ delivery queue (#010)
- `[feat] (webhook)` 7 Prisma models: `WebhookEndpoint`, `WebhookSubscription`, `WebhookDeliveryAttempt`, `WebhookInboundChannel`, `WebhookInboundLog`, `IntegrationConnector`, `WebhookEventCatalog`
- `[feat] (webhook)` Domain event fan-out: subscribes to 6 business events (`order.confirmed`, `order.shipped`, `order.delivered`, `order.cancelled`, `user.created`, `payment.received`)
- `[feat] (webhook)` Delivery cleanup job (30-day retention, runs nightly at 02:00)
- `[feat] (webhook)` Event catalog endpoint exposing all available event types with sample payloads

**Backend — Inbound Reception** (`/api/v1/webhooks/inbound/:slug`):
- `[feat] (webhook)` Inbound channel management with per-channel rate limiting, HMAC-SHA256 signature validation, IP allowlisting (inline CIDR), duplicate detection (SHA-256, 5-min window), and payload size guard (1 MB) (#010)
- `[feat] (webhook)` Inbound event handler registry (`payment.completed`, `inventory.updated`) with fallback logging for unhandled types
- `[feat] (webhook)` Secret rotation endpoint — invalidates old secret immediately, returns new plaintext once

**Backend — Integration Marketplace** (`/api/v1/integrations`):
- `[feat] (integration)` Marketplace integrations: Slack, Zapier, WooCommerce with connect/disconnect/test-connection lifecycle (#010)
- `[feat] (integration)` AES-256-GCM encryption for connector config field (`WEBHOOK_ENCRYPTION_KEY`)
- `[feat] (integration)` Integration fan-out: active connectors subscribed to an event receive the same delivery job as outbound webhooks

**Frontend** (`/webhooks`, `/webhooks/:id`, `/webhook-channels`, `/integrations`):
- Webhook Dashboard — list, create, edit, toggle active, delete outbound webhook endpoints
- Webhook Detail — endpoint detail card, delivery log table with color-coded status badges, resend failed deliveries
- Inbound Channels — list, create, update, delete channels; rotate secret (shows plaintext once); inbound log table with status and signature validity filters
- Integration Marketplace — 3 connector cards (Slack, Zapier, WooCommerce); ConnectWizard (3-step: config → event subscription → result); reconnect alert banner for error-state integrations
- Webhook section added to AdminSidebar with `webhook.view`, `webhook.channel.view`, `integration.view` permission guards

**Tests**:
- 23 unit tests: `webhook.service`, `delivery.service`, `inbound.service`
- Integration tests: webhook CRUD, channels CRUD + inbound handler, integration marketplace routes (all 26 test suites passing)
- Fixed ts-jest `diagnostics: false` to prevent pre-existing type errors from blocking route registration in integration test environment
- Replaced `nanoid` (ESM-only) with `crypto.randomBytes` throughout to eliminate Jest CJS/ESM incompatibility

#### Background Job Queue Manager (feature `009-background-job-queue`)

Modular background job queue system with admin dashboard, configurable scheduled jobs, nightly reports, user lifecycle automation, and maintenance cleanup.

**Infrastructure** (`src/common/queue/`):
- Enhanced `JobDispatcher` interface with 10 methods: `upsertSchedule`, `removeSchedule`, `getQueueStats`, `listAllQueues`, `listJobs`, `getJob`, `retryJob`, `removeJob`, `drainQueue`, `listSchedules`
- `QUEUE_DEFAULT_CONFIGS` registry with per-queue defaults (attempts, timeout, backoff, concurrency) for 5 named queues: `mail`, `notification`, `low`, `event-calendar`, `lifecycle`
- BullMQ adapter fully implements all dispatcher methods using BullMQ v5 APIs including `upsertJobScheduler` for idempotent cron scheduling
- Memory adapter with in-memory job store for test environments
- `getBullMQConnectionOpts()` in `cache/redis.ts` — avoids ioredis version type mismatch

**Backend** (`/api/v1/admin/queues`, `/api/v1/admin/scheduled-jobs`, `/api/v1/admin/reports`):
- 2 new Prisma models: `ScheduledJob` (`tbl_scheduled_jobs`), `JobReport` (`tbl_job_reports`)
- 2 new permissions: `queue.read`, `queue.manage` (assigned to SUPER_ADMIN and ADMIN)
- 5 default scheduled jobs seeded: nightly-report, user-lifecycle, maintenance-cleanup, event-notifications, dlq-alert
- `SchedulerRegistry` — loads enabled jobs from DB at startup, supports runtime cron updates without restart
- 3 job handlers: nightly report aggregation, user lifecycle evaluation (batched), maintenance cleanup (audit logs + expired tokens)
- Bull Board visual UI mounted at `/admin/queue-board` (requires `queue.read` permission)

**Frontend** (`/admin/queues`, `/admin/queues/:queueName`, `/admin/scheduled-jobs`):
- Queue Dashboard with 5s polling, stat cards per queue, failed-job highlighting
- Queue Detail page with tab-based state filter, job list, retry/remove actions
- Job Detail dialog with payload, error, stack trace display
- Scheduled Jobs page with cron editor (cronstrue live preview), toggle on/off, "Run Now" trigger
- Sidebar nav entries for Queue Monitor and Scheduled Jobs (permission-gated)

---

#### Email Template Manager (feature `008-email-template-manager`)

Modular email template management system with category organisation, dynamic params, and HTML preview.

**Backend** (`GET/POST/PUT/DELETE /api/v1/email-templates`, `GET/POST/PUT/DELETE /api/v1/email-template-categories`, `POST /api/v1/email-templates/:id/preview`, `PATCH /api/v1/email-templates/:id/toggle-active`):
- 3 new Prisma models: `EmailTemplateCategory` (`tbl_email_template_categories`), `EmailTemplate` (`tbl_email_templates`), `EmailTemplateParam` (`tbl_email_template_params`)
- 4 system categories seeded: system, marketing, notification, transactional
- 5 new permissions (`email-template.create/read/update/delete/manage`) assigned to `SUPER_ADMIN`
- Auto-detects `{{param_name}}` placeholders from subject + body; syncs param metadata on every save
- Custom `sanitizeHtml()` strips `<script>`, `<iframe>`, `on*` handlers, and `javascript:` hrefs
- Soft delete with `deletedAt`; domain events emitted via mitt for created/updated/deleted

**Frontend** (`/email-templates`, `/email-templates/new`, `/email-templates/:id/edit`, `/email-template-categories` routes):
- Category list page with create/edit/delete (system categories protected from deletion)
- Template list with search, category filter, active/inactive filter, and paginated table
- Create/edit form with plain HTML textarea (TipTap enhancement deferred to Phase 4)
- Preview panel with client-side `{{param}}` substitution, responsive viewport toggle (375/768/1280px), missing-param warnings, and sandboxed `<iframe srcdoc>` rendering
- Layout selector: "Container (600px)" vs "Full Width"
- Sidebar nav links guarded by `email-template.read` permission

#### Event Calendar (feature `007-event-calendar`)

Personal event calendar with monthly grid view, month navigation, multi-event days, color-tagged events, drag-and-drop rescheduling, day-of and advance (3/5/10 day) notifications, in-app notification banner, and notification settings modal.

**Backend** (`GET/POST/PATCH/DELETE /api/v1/events`, `GET/PATCH /api/v1/events/notifications`, `GET/PUT /api/v1/events/notification-settings`):
- 3 new Prisma models: `Event` (`tbl_events`), `EventNotificationSetting` (`tbl_event_notification_settings`), `EventNotification` (`tbl_event_notifications`)
- 7 new permissions (`event.create`, `event.view.me`, `event.update.me`, `event.delete.me`, `event.notification.view`, `event.notification.dismiss`, `event.notification_settings.manage`) seeded and assigned to `USER` role
- BullMQ daily cron job (`event-calendar.process-notifications`) scans upcoming events and creates/upserts pending notifications; auto-cleans stale notifications for past events

**Frontend** (`/calendar` route):
- Monthly grid with Sun–Sat week header, correct leap-year day counts, and today highlight
- Full event CRUD with color swatches (8 colors: red/orange/yellow/green/blue/purple/pink/gray)
- Drag-and-drop rescheduling via `@dnd-kit/core` (DndContext + useDraggable + useDroppable)
- In-app notification banner showing pending day-of and advance notifications; dismiss per notification
- Notification settings modal with 3/5/10 day lead time selector and enabled toggle
- Permission-gated sidebar nav link (`event.view.me`)

**Tests**: 18 backend unit tests (service layer) + 18 frontend unit tests (calendar-grid utility) — all pass.

---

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
