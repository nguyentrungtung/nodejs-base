# Tasks: Background Job Queue Manager

**Input**: Design documents from `specs/009-background-job-queue/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/api-additions.yaml ✅ | quickstart.md ✅

**Tests**: Included in Polish phase (not TDD-driven — existing project convention).

**Organization**: Tasks grouped by user story to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)
- Exact file paths included in every task description

---

## Phase 1: Setup (Project Initialization & Scaffolding)

**Purpose**: Install new dependencies, scaffold boilerplate, create DB migration — unblocks all subsequent phases.

- [X] T001 Install `@bull-board/express` and `@bull-board/bullmq` in `backend/package.json` via `cd backend && npm install @bull-board/express @bull-board/bullmq`
- [X] T002 Scaffold the new queue admin module via `cd backend && bash ../scripts/scaffold/module.sh queue` — generates stubs at `backend/src/modules/queue/`
- [X] T003 Add `ScheduledJob` and `JobReport` Prisma models to `backend/prisma/schema.prisma` (see data-model.md for full field definitions including `tbl_scheduled_jobs` and `tbl_job_reports` with all columns, indexes, and `@@map` decorators)
- [X] T004 Run migration `cd backend && npx prisma migrate dev --name add_queue_tables` to create `tbl_scheduled_jobs` and `tbl_job_reports` in the database
- [X] T005 Create seeder stub `backend/prisma/seeds/09_queue.ts` with `export async function seedQueue(prisma: PrismaClient)` signature and register it in `backend/prisma/seed.ts` as `await seedQueue(prisma)`
- [X] T006 [P] Install `cronstrue` in `frontend/package.json` via `cd frontend && npm install cronstrue` for human-readable cron descriptions in the admin UI

**Checkpoint**: Scaffold complete, migration applied, seed file registered. Run `cd backend && npm run build` — must compile with zero errors before proceeding.

---

## Phase 2: Foundational (Enhanced Queue Infrastructure — Design Pattern Core)

**Purpose**: Enhance the `JobDispatcher` interface, adapters, and worker factory with full retry/timeout/error-handling config. This is the core design pattern that all other phases depend on.

**⚠️ CRITICAL**: No user story implementation can begin until this phase is complete.

- [X] T007 Enhance `backend/src/common/queue/dispatcher.ts` — add `BackoffConfig`, `QueueStats`, `JobInfo`, `ScheduleInfo` interfaces; extend `EnqueueOptions` with `timeout?: number`, `backoff?: BackoffConfig`, `removeOnComplete?: number | boolean`, `removeOnFail?: number | boolean`; add 8 new methods to `JobDispatcher` interface: `upsertSchedule`, `removeSchedule`, `getQueueStats`, `listAllQueues`, `listJobs`, `getJob`, `retryJob`, `removeJob`, `drainQueue`, `listSchedules`
- [X] T008 Create `backend/src/common/queue/queue-registry.ts` — define `QUEUES` const object (`MAIL`, `NOTIFICATION`, `LOW`, `EVENT_CALENDAR`, `LIFECYCLE`), `QueueName` type, `QueueDefaultConfig` interface, and `QUEUE_DEFAULT_CONFIGS` map with per-queue `attempts`, `timeout`, `backoff`, `removeOnComplete`, `removeOnFail`, `concurrency` values per plan.md Phase 1.2
- [X] T009 Enhance `backend/src/common/queue/adapters/bullmq.adapter.ts` — implement all 10 new `JobDispatcher` methods using BullMQ v5 APIs: `upsertSchedule` → `queue.upsertJobScheduler()`, `removeSchedule` → `queue.removeJobScheduler()`, `getQueueStats` → `queue.getJobCounts()` + `queue.isPaused()`, `listAllQueues` → return internal queues Map keys, `listJobs` → `queue.getJobs()`, `getJob` → `queue.getJob()` mapped to `JobInfo`, `retryJob` → `job.retry()`, `removeJob` → `job.remove()`, `drainQueue` → `queue.drain()`, `listSchedules` → `queue.getJobSchedulers()`; apply per-queue defaults from `QUEUE_DEFAULT_CONFIGS` when creating Queue instances; wrap all BullMQ calls with try/catch + structured logging
- [X] T010 Enhance `backend/src/common/queue/adapters/memory.adapter.ts` — implement all 10 new `JobDispatcher` methods with in-memory stubs: track job state in `Map<string, JobInfo>`, implement `getQueueStats` by counting job states, `listJobs` by filtering/paginating the in-memory store, `retryJob` by changing state, `removeJob` by deleting from store, `upsertSchedule`/`removeSchedule` by storing in a separate Map (no actual scheduling), `drainQueue` by clearing the queue's jobs
- [X] T011 Enhance `backend/src/common/queue/worker.ts` — import `QueueName` and `QUEUE_DEFAULT_CONFIGS` from `queue-registry`; update `createWorker(queueName: QueueName, processor)` to read `timeout` and `concurrency` from `QUEUE_DEFAULT_CONFIGS[queueName]` and pass `lockDuration: timeout * 2`, `lockRenewTime: timeout / 2` to the BullMQ `Worker` constructor options
- [X] T012 Update `backend/src/common/queue/index.ts` — re-export `QUEUES`, `QueueName`, `QUEUE_DEFAULT_CONFIGS` from `queue-registry`; re-export all new types (`QueueStats`, `JobInfo`, `ScheduleInfo`, `BackoffConfig`) from `dispatcher`

**Checkpoint**: Run `cd backend && npm run build` — zero TypeScript errors. Run `cd backend && npm test -- --testPathPattern=memory` — memory adapter tests pass.

---

## Phase 3: User Story 1 — Queue Admin Dashboard (Priority: P1) 🎯 MVP

**Goal**: Admins can view all queue stats in real-time, inspect individual jobs (payload, error, stack trace), retry failed jobs, and remove jobs — all via a React admin page and protected REST API.

**Independent Test**: Navigate to `/admin/queues`, verify all 5 queue cards appear, click a queue, see job list, retry a failed job. See quickstart.md Scenario A.

### Backend API for US1

- [X] T013 [US1] Implement `backend/src/modules/queue/queue.types.ts` — define domain types: `QueueOverview` (extends `QueueStats`), `JobDetail` (extends `JobInfo` with `queueName`), `ListJobsQuery` DTO, re-export `QueueStats` and `JobInfo` from `@common/queue` for module consumers
- [X] T014 [P] [US1] Implement `backend/src/modules/queue/queue.schema.ts` — define Zod schemas: `listJobsQuerySchema` (state enum, page, size with coerce), `retryJobParamsSchema` (queueName, jobId path params); export inferred TypeScript types
- [X] T015 [US1] Implement `backend/src/modules/queue/queue.service.ts` — implement methods: `getOverview()` (calls `jobDispatcher.listAllQueues()` then parallel `getQueueStats()` for each), `getQueueStats(queueName)`, `listJobs(queueName, state, page, size)` with offset calculation, `getJob(queueName, jobId)`, `retryJob(queueName, jobId)` (validates job is in failed state first), `removeJob(queueName, jobId)`, `drainQueue(queueName)`; inject `jobDispatcher` from `@common/queue`
- [X] T016 [US1] Implement `backend/src/modules/queue/queue.controller.ts` — implement HTTP handlers: `getOverview`, `getQueueStats`, `listJobs` (parse + validate query with `listJobsQuerySchema`), `getJob`, `retryJob`, `removeJob`, `drainQueue`; use `success()` response helper; catch and re-throw typed exceptions
- [X] T017 [US1] Implement `backend/src/modules/queue/queue.routes.ts` — wire routes with RBAC: `GET /` → `getOverview` (requirePermission `queue.read`), `GET /:queueName` → `getQueueStats`, `GET /:queueName/jobs` → `listJobs`, `GET /:queueName/jobs/:jobId` → `getJob`, `POST /:queueName/jobs/:jobId/retry` → `retryJob` (requirePermission `queue.manage`), `DELETE /:queueName/jobs/:jobId` → `removeJob` (requirePermission `queue.manage`), `DELETE /:queueName` → `drainQueue` (requirePermission `queue.manage`)
- [X] T018 [US1] Mount Bull Board middleware in `backend/src/app.ts` — import `createBullBoard` from `@bull-board/api`, `BullMQAdapter` from `@bull-board/bullmq`, `ExpressAdapter` from `@bull-board/express`; create board with all QUEUES values; mount at `/admin/queue-board` with `requireAuth` + `requirePermission('queue.read')` guards
- [X] T019 [US1] Mount queue module router in `backend/src/app.ts` — `app.use('/api/v1/admin/queues', requireAuth, queueRouter)` where `queueRouter` is imported from `queue.routes.ts`
- [X] T020 [US1] Seed `queue.read` and `queue.manage` permissions in `backend/prisma/seeds/09_queue.ts` — insert into `tbl_permissions` with `module: 'queue'`; assign both to `SUPER_ADMIN` and `ADMIN` roles in `tbl_role_permissions`; use `upsert` on conflict

### Frontend for US1

- [X] T021 [P] [US1] Create `frontend/src/entities/queue/types.ts` — define frontend-facing TypeScript types mirroring backend: `QueueStats`, `JobInfo`, `JobState` union type; export from `frontend/src/entities/queue/index.ts`
- [X] T022 [P] [US1] Create `frontend/src/features/queue-management/api/queue.api.ts` — implement typed API functions using `apiClient`: `getQueueOverview()`, `getQueueJobs(queueName, params: ListJobsParams)`, `getJob(queueName, jobId)`, `retryJob(queueName, jobId)`, `removeJob(queueName, jobId)`, `drainQueue(queueName)`; each wraps `apiClient.get/post/delete` with proper types from `entities/queue/types`
- [X] T023 [US1] Create `frontend/src/features/queue-management/model/useQueueStats.ts` — TanStack Query hook `useQueueOverview()` with `refetchInterval: 5000` (5-second polling); create `useJobList(queueName, state, page)` hook with pagination support
- [X] T024 [US1] Create `frontend/src/features/queue-management/ui/QueueStatCard.tsx` — shadcn/ui Card component showing queue name, stat badges (waiting/active/failed/delayed), color coding (red for failed > 0), click handler navigating to detail page; all text via `t('ui.queue.stats.*')`
- [X] T025 [US1] Create `frontend/src/features/queue-management/ui/JobList.tsx` — Table component with columns: job name, state badge, attempts, created/processed timestamps; pagination controls; `JobDetailDrawer` opens on row click; retry and remove action buttons
- [X] T026 [US1] Create `frontend/src/features/queue-management/ui/JobDetailDrawer.tsx` — right-side Sheet/Drawer component showing: job payload (formatted JSON), error reason (if failed), stack trace (collapsible), attempt history; Retry button (calls `retryJob`) and Remove button with confirmation dialog; all actions show toast notifications
- [X] T027 [US1] Create `frontend/src/pages/QueueDashboardPage.tsx` — renders page header (`t('ui.queue.dashboard.title')`), breadcrumb, `QueueStatCard` grid from `useQueueOverview` hook; shows skeleton loading state; handles empty state
- [X] T028 [US1] Create `frontend/src/pages/QueueDetailPage.tsx` — reads `:queueName` from route params; renders tab bar (Waiting|Active|Failed|Completed|Delayed); renders `JobList` for selected tab; includes "Drain Queue" button with confirm dialog (requires `queue.manage` permission)
- [X] T029 [US1] Export queue-management feature from `frontend/src/features/queue-management/index.ts` — re-export components and hooks used by pages

**Checkpoint**: `GET /api/v1/admin/queues` returns 200 with queue stats. Frontend dashboard shows all 5 queues. Failed jobs can be retried. See quickstart.md Scenario A for curl tests.

---

## Phase 4: User Story 2 — Configurable Scheduled Jobs (Priority: P1)

**Goal**: Admins can view all scheduled jobs with their cron expressions and next-run times, toggle them on/off, edit the cron expression, and trigger any job immediately — all changes take effect within 60 seconds without server restart.

**Independent Test**: Change a schedule's cron to `* * * * *`, save, wait 65s, see a new report in Scenario B of quickstart.md.

**Note**: US2 introduces the Scheduler Registry that US3, US4, and US5 depend on. Complete this phase before starting Phase 5–7.

### Database & Registry for US2

- [X] T030 [US2] Implement `backend/src/modules/queue/queue.repository.ts` — `ScheduledJobRepository` class with methods: `findAll()`, `findById(id)`, `findEnabled()`, `updateCronAndEnabled(id, dto)`, `recordRun(id, success, error?)`, `updateNextRunAt(id, nextRunAt)`; all use `prisma.scheduledJob.*`; return domain types from `queue.types.ts`
- [X] T031 [US2] Create `backend/src/jobs/scheduler-registry.ts` — `SchedulerRegistry` class with: `loadFromDatabase()` (reads all enabled `ScheduledJob` rows, calls `jobDispatcher.upsertSchedule()` for each, updates `next_run_at`), `updateSchedule(id, dto)` (DB update + BullMQ upsert or remove based on `enabled`), `triggerNow(id)` (enqueue immediate job via `jobDispatcher.enqueue()`), `recordRun(id, success, error?)` (DB update of `last_run_at`, `last_run_success`, `last_run_error`); export singleton `schedulerRegistry`
- [X] T032 [US2] Refactor `backend/src/jobs/scheduler.ts` — replace all hardcoded `upsertJobScheduler` calls with `schedulerRegistry.loadFromDatabase()`; import `schedulerRegistry` from `../jobs/scheduler-registry`; keep `closeEventCalendarScheduler` as `closeAllSchedulers` (close all BullMQ Queue instances created by the registry); update `server.ts` import accordingly
- [X] T033 [US2] Populate `backend/prisma/seeds/09_queue.ts` with the 5 default `ScheduledJob` rows (nightly-report, user-lifecycle, maintenance-cleanup, event-notifications, dlq-alert) using `prisma.scheduledJob.upsert` with `where: { name }` for idempotency; also seed queue settings (`queue.lifecycle.*`, `queue.maintenance.*`, `queue.report.*`) into `tbl_settings`
- [X] T034 [US2] Run seed to apply default scheduled jobs: `cd backend && npx prisma db seed` — verify 5 rows in `tbl_scheduled_jobs`

### Backend API for US2

- [X] T035 [US2] Extend `backend/src/modules/queue/queue.types.ts` — add `ScheduledJobRecord` interface (all fields from `tbl_scheduled_jobs`), `UpdateScheduledJobDto` with optional `cronExpression` and `enabled` fields
- [X] T036 [US2] Extend `backend/src/modules/queue/queue.schema.ts` — add `updateScheduledJobSchema` Zod schema (optional `cronExpression` with 5-part cron regex, optional `enabled` boolean, at-least-one refinement)
- [X] T037 [US2] Extend `backend/src/modules/queue/queue.service.ts` — add methods: `listScheduledJobs()` (calls `queueRepository.findAll()`), `getScheduledJob(id)` (with 404 throw if not found), `updateScheduledJob(id, dto)` (validate, call `queueRepository.update`, call `schedulerRegistry.updateSchedule`), `triggerScheduledJob(id)` (call `schedulerRegistry.triggerNow(id)`, return enqueued jobId)
- [X] T038 [US2] Extend `backend/src/modules/queue/queue.controller.ts` — add handlers: `listScheduledJobs`, `getScheduledJob`, `updateScheduledJob` (validate with `updateScheduledJobSchema`), `triggerScheduledJob`
- [X] T039 [US2] Extend `backend/src/modules/queue/queue.routes.ts` — add routes for scheduled jobs under `/api/v1/admin/scheduled-jobs`: `GET /` (queue.read), `GET /:id` (queue.read), `PATCH /:id` (queue.manage), `POST /:id/trigger` (queue.manage); wire up in `app.ts` with `app.use('/api/v1/admin/scheduled-jobs', requireAuth, scheduledJobRouter)`

### Frontend for US2

- [X] T040 [P] [US2] Create `frontend/src/features/scheduled-jobs/api/scheduled-jobs.api.ts` — typed API: `listScheduledJobs()`, `getScheduledJob(id)`, `updateScheduledJob(id, dto)`, `triggerScheduledJob(id)`; use `apiClient`
- [X] T041 [US2] Create `frontend/src/features/scheduled-jobs/model/useScheduledJobs.ts` — TanStack Query hooks: `useScheduledJobs()` (list, refetch every 30s), `useUpdateScheduledJob()` mutation (invalidates list on success), `useTriggerScheduledJob()` mutation
- [X] T042 [US2] Create `frontend/src/features/scheduled-jobs/ui/ScheduledJobList.tsx` — Table with columns: displayName, cronExpression (with `cronstrue` human description tooltip), nextRunAt, lastRunAt, status badge (Enabled/Disabled/Last run failed); Toggle switch for enabled/disabled (calls `updateScheduledJob` mutation); "Edit" button opens `ScheduledJobForm`; "Run Now" button calls `triggerScheduledJob` with confirmation
- [X] T043 [US2] Create `frontend/src/features/scheduled-jobs/ui/ScheduledJobForm.tsx` — Dialog/Modal with React Hook Form + Zod: cron expression input field, live preview using `cronstrue` (shows "At 02:00 AM" below field), validation error for invalid format; Save button calls `updateScheduledJob`
- [X] T044 [US2] Create `frontend/src/pages/ScheduledJobsPage.tsx` — page header (`t('ui.queue.scheduled.title')`), `ScheduledJobList` component; handles loading skeleton and empty state
- [X] T045 [US2] Add sidebar navigation entries in `frontend/src/widgets/AppShell/` — "Queue Monitor" linking to `/admin/queues` and "Scheduled Jobs" linking to `/admin/scheduled-jobs`; add routes in `frontend/src/app/router.tsx`
- [X] T046 [US2] Export scheduled-jobs feature from `frontend/src/features/scheduled-jobs/index.ts`

**Checkpoint**: `PATCH /api/v1/admin/scheduled-jobs/:id` with `{"cronExpression":"* * * * *"}` returns 200. Schedule updates reflect in BullMQ within 10s. Frontend shows 5 scheduled jobs with toggle switches. See quickstart.md Scenario B.

---

## Phase 5: User Story 3 — Nightly Report Generation (Priority: P2)

**Goal**: The `report.generate-nightly` job runs on schedule, aggregates system metrics, persists a `JobReport` record, and optionally emails the report to configured recipients.

**Independent Test**: Trigger the nightly-report schedule via "Run Now", wait 10s, `GET /api/v1/admin/reports` returns a report with `activeUsers`, `eventsNext7Days`, `failedJobCount`. See quickstart.md Scenario C.

**Depends on**: Phase 4 (scheduler registry must be operational)

- [X] T047 [US3] Extend `backend/src/modules/queue/queue.repository.ts` — add `JobReportRepository` class (or extend existing) with: `createReport(data)`, `findAllReports(page, size, reportType?)`, `findReportById(id)`; use `prisma.jobReport.*`
- [X] T048 [US3] Create `backend/src/jobs/handlers/nightly-report.handler.ts` — implement `generateNightlyReport()`: query active user count via `prisma.user.count({ where: { status: 'active', deletedAt: null } })`, new users in 24h, events in next 7 days via event-calendar table, failed job counts via `jobDispatcher.getQueueStats()` for each queue; call `queueRepository.createReport()` to persist; if `getSetting('queue.report.recipients')` is non-empty, call `jobDispatcher.enqueue(QUEUES.MAIL, 'mail.send-report', { recipientList, reportId })`; call `schedulerRegistry.recordRun('nightly-report', true)` on success; catch errors, record failure with error message
- [X] T049 [US3] Register worker for the `low` queue's report handler in `backend/src/server.ts` — add handler routing inside the `low` queue worker: `if (job.name === 'report.generate-nightly') await generateNightlyReport(job)`; also route `maintenance.*` and `lifecycle.*` in their respective workers (planned in Phase 6–7)
- [X] T050 [US3] Extend `backend/src/modules/queue/queue.service.ts` — add `listReports(page, size, reportType?)` and `getReport(id)` methods (with 404 throw if not found)
- [X] T051 [US3] Extend `backend/src/modules/queue/queue.controller.ts` and `queue.routes.ts` — add `GET /api/v1/admin/reports` (queue.read, paginated) and `GET /api/v1/admin/reports/:id` (queue.read); wire up in `app.ts` with `app.use('/api/v1/admin/reports', requireAuth, reportRouter)`
- [X] T052 [P] [US3] Create `frontend/src/pages/JobReportsPage.tsx` (optional, if time allows) — simple table of report records with date, report type, metrics summary columns; link from sidebar; uses shared `apiClient` to call `/api/v1/admin/reports`

**Checkpoint**: Trigger nightly-report, verify `tbl_job_reports` has a new row with correct `payload` JSON. See quickstart.md Scenario C.

---

## Phase 6: User Story 4 — Automated User Lifecycle Job (Priority: P2)

**Goal**: The `lifecycle.evaluate-users` job evaluates users against configurable rules (email verification grace period, inactivity threshold) and activates/deactivates them in batches with notifications.

**Independent Test**: Create a user with unverified email, set `created_at` to 8+ days ago, trigger lifecycle job, verify user `status` → `inactive`. See quickstart.md Scenario D.

**Depends on**: Phase 4 (scheduler registry)

- [X] T053 [US4] Create `backend/src/jobs/handlers/user-lifecycle.handler.ts` — implement `evaluateUserLifecycle()`: load rules from settings via `getSetting('queue.lifecycle.verification_grace_days')` and `getSetting('queue.lifecycle.inactivity_threshold_days')`; paginate users 100 at a time via `prisma.user.findMany()`; for each user check: if `emailVerifiedAt` is null AND `createdAt` older than grace period → deactivate; if `lastLoginAt` older than inactivity threshold → deactivate; for each status change: `prisma.user.update({ where: { id }, data: { status: 'inactive' } })`, enqueue notification job `jobDispatcher.enqueue(QUEUES.NOTIFICATION, 'notification.account-deactivated', { userId })`; skip if user already has target status (idempotent); log batch stats; call `schedulerRegistry.recordRun('user-lifecycle', true)` on success
- [X] T054 [US4] Register `lifecycle` queue worker in `backend/src/server.ts` — `createWorker(QUEUES.LIFECYCLE, async (job) => { if (job.name === 'lifecycle.evaluate-users') await evaluateUserLifecycle(job); })`
- [X] T055 [US4] Seed queue lifecycle settings in `backend/prisma/seeds/09_queue.ts` — upsert `queue.lifecycle.verification_grace_days` (default 7) and `queue.lifecycle.inactivity_threshold_days` (default 180) into `tbl_settings`

**Checkpoint**: Trigger lifecycle job, verify users not meeting criteria get `status = 'inactive'` and a notification is enqueued. Run twice — verify idempotency (no duplicate notifications). See quickstart.md Scenario D.

---

## Phase 7: User Story 5 — Scheduled Maintenance/Cleanup Job (Priority: P3)

**Goal**: The `maintenance.cleanup-expired` job runs nightly and removes expired temp files, purges audit logs past retention window, cleans up expired refresh tokens — each cleanup type independently toggleable.

**Independent Test**: Create expired records, trigger maintenance job, verify records removed. See quickstart.md Scenario E.

**Depends on**: Phase 4 (scheduler registry)

- [X] T056 [US5] Create `backend/src/jobs/handlers/maintenance.handler.ts` — implement `runMaintenanceCleanup()`: (1) delete expired temp files older than `getSetting('queue.maintenance.temp_file_ttl_seconds')` via `tempFileStore.purgeExpired()`; (2) hard-delete audit logs where `createdAt < NOW() - retention` via `prisma.auditLog.deleteMany()`; (3) delete expired and revoked refresh tokens via `prisma.refreshToken.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }] } })`; log row counts per cleanup type; call `schedulerRegistry.recordRun('maintenance-cleanup', true)` on success
- [X] T057 [US5] Remove the legacy `setInterval` temp-file cleanup from `backend/src/server.ts` (lines 66–73: the hourly `tempFileStore.purgeExpired(3600)` interval) — replaced by the scheduled maintenance job
- [X] T058 [US5] Register maintenance handler in the `low` queue worker in `backend/src/server.ts` — add `if (job.name === 'maintenance.cleanup-expired') await runMaintenanceCleanup(job)` to the existing `low` queue worker routing

**Checkpoint**: Trigger maintenance job, verify log output shows counts for each cleanup type. Server no longer has the `setInterval` cleanup. See quickstart.md Scenario E.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Tests, i18n, documentation, final wiring, and validation against all quickstart scenarios.

- [ ] T059 Write unit tests for `backend/src/modules/queue/queue.service.ts` in `backend/tests/unit/queue.service.test.ts` — mock `jobDispatcher` (all methods), mock `queueRepository`; test: `getOverview()` calls `listAllQueues()` + parallel `getQueueStats()`; `retryJob()` throws 422 if job not in failed state; `updateScheduledJob()` propagates cron change to `schedulerRegistry`; `triggerScheduledJob()` calls `schedulerRegistry.triggerNow()`
- [ ] T060 [P] Write integration tests for queue API routes in `backend/tests/integration/queue.routes.test.ts` — use Supertest with `QUEUE_DRIVER=memory`; test: `GET /api/v1/admin/queues` → 403 without `queue.read`, 200 with; `PATCH /api/v1/admin/scheduled-jobs/:id` with invalid cron → 400; `POST /:id/trigger` → 200 with jobId; `DELETE /api/v1/admin/queues/:name` without `queue.manage` → 403
- [ ] T061 [P] Write unit tests for nightly report handler in `backend/tests/unit/nightly-report.handler.test.ts` — mock prisma queries + `jobDispatcher`; assert: report record created with correct payload fields; mail job enqueued when recipients non-empty; `schedulerRegistry.recordRun` called with success=true
- [ ] T062 [P] Write unit tests for user lifecycle handler in `backend/tests/unit/user-lifecycle.handler.test.ts` — mock prisma + `jobDispatcher`; assert: only non-compliant users updated; notification enqueued per changed user; running twice makes no additional DB calls for already-inactive users
- [X] T063 Add i18n keys to `backend/src/locales/en.json`, `vi.json`, `fr.json` — add full `ui.queue.*` key tree from plan.md Phase 4.5 (dashboard, stats, job, scheduled, drain sub-sections); all three locale files must have identical key structure
- [X] T064 Add queue-related routes to `frontend/src/app/router.tsx` — add routes: `/admin/queues` → `QueueDashboardPage`, `/admin/queues/:queueName` → `QueueDetailPage`, `/admin/scheduled-jobs` → `ScheduledJobsPage`; wrap with `<ProtectedRoute permission="queue.read" />`
- [X] T065 Update `docs/CHANGELOG.md` — add entry under "Unreleased": `[feat] (queue) Background job queue manager with admin dashboard, scheduler registry, nightly report, user lifecycle, and maintenance jobs (#009)`
- [X] T066 Update `backend/prisma/seeds/01_permissions.ts` to include the 2 new `queue.*` permissions if not already handled in T020; ensure idempotent `upsert` on `code` field
- [ ] T067 Run full quickstart verification: follow all scenarios A–H in `specs/009-background-job-queue/quickstart.md`; confirm each expected result matches actual output; document any deviations in this file

**Checkpoint**: `cd backend && npm test` passes with ≥80% coverage on `src/modules/queue/`. All quickstart.md scenarios pass. `cd backend && npm run lint && npm run typecheck` — zero errors.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 completion — **BLOCKS all user stories**
- **US1 — Queue Dashboard (Phase 3)**: Depends on Phase 2
- **US2 — Scheduled Jobs (Phase 4)**: Depends on Phase 2 + Phase 1 migration
- **US3 — Nightly Report (Phase 5)**: **Depends on Phase 4 (scheduler registry must exist)**
- **US4 — User Lifecycle (Phase 6)**: **Depends on Phase 4 (scheduler registry must exist)**
- **US5 — Maintenance (Phase 7)**: **Depends on Phase 4 (scheduler registry must exist)**
- **Polish (Phase 8)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (Phase 3)**: Independent — can start after Phase 2
- **US2 (Phase 4)**: Independent — can start after Phase 2 + migration
- **US3 (Phase 5)**: Depends on US2 (Phase 4) complete
- **US4 (Phase 6)**: Depends on US2 (Phase 4) complete
- **US5 (Phase 7)**: Depends on US2 (Phase 4) complete — US3/US4/US5 can run in parallel after Phase 4

### Within Each Phase

- Tasks marked [P] within the same phase can run in parallel (different files)
- Backend tasks (API) before frontend tasks within each user story
- DB/repository tasks before service tasks
- Service tasks before controller/routes tasks

---

## Parallel Execution Examples

### Phase 2 — Foundational (after Phase 1 complete)

```
T007 (dispatcher interface)      → must complete first
T008 (queue-registry)            → can run in parallel with T007
                                 ↓ (T007 + T008 done)
T009 (bullmq adapter)           → depends on T007 + T008
T010 (memory adapter)           → can run in parallel with T009
T011 (worker.ts)                → can run in parallel with T009/T010
T012 (index.ts re-exports)      → depends on T007–T011
```

### Phase 3 — US1 Backend + Frontend (after Phase 2 complete)

```
T013 (types)                    → first
T014 (schema) [P]               → parallel with T013
                                ↓
T015 (service)                  → depends on T013
T016 (controller)               → depends on T015
T017 (routes)                   → depends on T016
T018 (bull board mount)         → depends on T002 + Phase 2 [P with T019]
T019 (router mount) [P]         → parallel with T018
T020–T021 (seed) [P]            → parallel with T013
                ↓ (backend complete)
T021 (entity types) [P]         → parallel
T022 (api client) [P]           → parallel
T023 (hooks)                    → depends on T022
T024–T026 (UI components)       → parallel with each other [P]
T027–T028 (pages)               → depends on T024–T026
```

### Phase 4 — US2 (after Phase 2 + migration complete)

```
T030 (repository)               → first
T031 (scheduler-registry)       → depends on T030
T032 (scheduler.ts refactor)    → depends on T031
T033–T034 (seed + run)          → depends on T030
T035 (extend types) [P]         → parallel with T030
T036 (extend schema) [P]        → parallel with T030
T037 (extend service)           → depends on T030 + T031
T038–T039 (controller + routes) → depends on T037
                ↓
T040 (api client) [P]           → parallel
T041 (hooks)                    → depends on T040
T042–T043 (UI components) [P]   → parallel
T044 (page)                     → depends on T042
T045–T046 (routing + export)    → parallel
```

---

## Implementation Strategy

### MVP First (US1 + US2 — Full Queue Dashboard)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (Enhanced Infrastructure)
3. Complete Phase 3: US1 (Queue Admin Dashboard)
4. **STOP and VALIDATE**: `GET /api/v1/admin/queues` works, frontend dashboard shows queues
5. Complete Phase 4: US2 (Configurable Schedules)
6. **STOP and VALIDATE**: Toggle a schedule, change cron, trigger manually
7. Deploy/demo — this is the core value

### Incremental Delivery

1. Phases 1–2 → Infrastructure ready (no user-facing features yet)
2. Phase 3 (US1) → Queue dashboard live → operators can see/retry failed jobs
3. Phase 4 (US2) → Schedules configurable → no redeploy needed to change cron
4. Phase 5 (US3) → Nightly reports appearing every morning
5. Phase 6 (US4) → User lifecycle automated
6. Phase 7 (US5) → Maintenance automated, removes `setInterval` from `server.ts`

### Parallel Team Strategy

With multiple developers after Phase 2 is complete:
- **Developer A**: US1 backend (T013–T020) → US1 frontend (T021–T029)
- **Developer B**: US2 backend (T030–T039) → US2 frontend (T040–T046)
- **Developer C** (after Phase 4): US3 handler (T047–T052) + US4 handler (T053–T055) + US5 handler (T056–T058)

---

## Notes

- [P] tasks = different files, no dependencies — safe to parallelize
- Each user story checkpoint in quickstart.md provides a concrete verification test
- T057 removes legacy `setInterval` from `server.ts` — coordinate with US5 (Phase 7) to avoid regression
- `QUEUE_DRIVER=memory` in `.env.test` ensures all tests run without Redis
- Any new job added after this feature ships must follow the 3-step pattern documented in plan.md
- Bull Board at `/admin/queue-board` provides deep job inspection beyond the custom React pages
