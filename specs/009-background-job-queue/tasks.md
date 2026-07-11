# Tasks: Background Job Queue Manager

**Feature**: `009-background-job-queue` | **Generated**: 2026-07-05 (v2)

**Input**: spec.md (7 user stories, 43 FRs), plan.md (6 phases), data-model.md (3 tables), contracts/api-additions.yaml (v2), research.md (R01–R13)

**Prerequisites**: plan.md ✅ spec.md ✅ data-model.md ✅ contracts/ ✅ research.md ✅

**Tests**: Unit + integration tests included per constitution P17 (TDD: write failing test → code → green → refactor)

**Organization**: Tasks grouped by user story for independent implementation and testing. Foundational phase MUST complete first — it blocks ALL user stories.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies within the phase)
- **[Story]**: User story this task belongs to (US1–US7)
- Paths use `backend/src/` and `frontend/src/` (monorepo layout from plan.md)

---

## Phase 1: Setup

**Purpose**: Install dependencies, scaffold module shell, establish path conventions.

- [ ] T001 Install `cron-parser` backend dependency: `cd backend && npm install cron-parser`
- [ ] T002 [P] Install `cronstrue` frontend dependency: `cd frontend && npm install cronstrue`
- [ ] T003 Scaffold `queue` admin module: `cd backend && bash ../scripts/scaffold/module.sh queue` — produces controller, service, repository, routes, schema, types, index stubs in `backend/src/modules/queue/`
- [X] T004 [P] Create `backend/src/common/queue/handler-registry.ts` — empty `HANDLER_REGISTRY` Map, export `registerHandler`, `getHandler`, `isValidHandlerKey`, `getRegisteredHandlerKeys` (see plan.md Phase 2.1)
- [X] T005 [P] Create `backend/src/common/queue/queue-registry.ts` — export `QUEUES` const, `QueueName` type, `QUEUE_DEFAULT_CONFIGS` with `removeOnFail: 500` for all queues (FR-031)
- [X] T006 [P] Create `backend/src/jobs/register-handlers.ts` — export empty `registerAllHandlers()` function (populated in later phases as handlers are built)
- [X] T007 [P] Create `frontend/src/entities/queue/types.ts` — `QueueStats`, `JobInfo`, `ScheduledJobRecord` (with `maxAttempts`, `isSystem`), `JobExecutionLog` TypeScript interfaces (data-model.md §1,2)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story. Module barrel additions fix C1/C2/C3 violations; JobDispatcher + migration provide data layer for all stories.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### 2A — Module Barrel Export Additions (C1/C2/C3 Fixes)

- [X] T008 Add `deleteExpiredAndRevokedRefreshTokens(before: Date)` method to `backend/src/modules/auth/auth.repository.ts` (prisma.refreshToken.deleteMany where expiresAt < before OR revokedAt != null)
- [X] T009 Add `revokeExpiredTokens()` to `backend/src/modules/auth/index.ts` calling repository method (plan.md Phase 1.1)
- [X] T010 Export `revokeExpiredTokens` from `backend/src/modules/auth/index.ts`
- [X] T011 [P] Add `updateStatus(userId: string, status: string)` to `backend/src/modules/user/user.repository.ts` (already existed)
- [X] T012 [P] Add `deactivateUser(userId)` and `reactivateUser(userId)` to `backend/src/modules/user/index.ts` (plan.md Phase 1.2)
- [X] T013 [P] Export `deactivateUser`, `reactivateUser` from `backend/src/modules/user/index.ts`
- [X] T014 [P] Add `countEventsInRange(from: Date, to: Date): Promise<number>` to `backend/src/modules/event-calendar/event-calendar.repository.ts`
- [X] T015 [P] Add `getUpcomingEventsCount(daysAhead: number): Promise<number>` to `backend/src/modules/event-calendar/index.ts` (plan.md Phase 1.3)
- [X] T016 [P] Export `getUpcomingEventsCount` from `backend/src/modules/event-calendar/index.ts`

### 2B — Enhanced JobDispatcher & Queue Infrastructure

- [ ] T017 Extend `JobDispatcher` interface in `backend/src/common/queue/dispatcher.ts` — add full interface: `EnqueueOptions` (with `attempts` override), `getQueueStats`, `listAllQueues`, `listJobs`, `getJob`, `retryJob`, `removeJob`, `drainQueue`, `upsertSchedule`, `removeSchedule`, `listSchedules` (plan.md Phase 2.2)
- [ ] T018 Implement all `JobDispatcher` methods in `backend/src/common/queue/adapters/bullmq.adapter.ts` — `getQueueStats` reads BullMQ counts, `listJobs` uses BullMQ job states, `upsertSchedule` uses BullMQ `upsertJobScheduler`, `removeOnFail: 500` in all queue configs (plan.md Phase 2.4)
- [ ] T019 [P] Implement all stub methods in `backend/src/common/queue/adapters/memory.adapter.ts` — in-memory Maps for job storage, returns empty arrays for list/stats (plan.md Phase 2.5)
- [ ] T020 Update `backend/src/common/queue/worker.ts` — replace handler if/else chain with `getHandler(job.name)` routing from HANDLER_REGISTRY; log WARN if handler not found and skip (plan.md Phase 2.6)
- [X] T021 Update `backend/src/common/queue/index.ts` barrel — re-export all types, `registerHandler`, `getRegisteredHandlerKeys`, `isValidHandlerKey`, `QUEUES`, `QUEUE_DEFAULT_CONFIGS`
- [ ] T022 Update `backend/src/server.ts` — call `registerAllHandlers()` before any `createWorker()` calls (plan.md Phase 2.7)

### 2C — Database Migration & SchedulerRegistry & Seeder

- [X] T023 Update `backend/prisma/schema.prisma` — add `maxAttempts Int @default(3) @map("max_attempts")` and `isSystem Boolean @default(false) @map("is_system")` to `ScheduledJob` model; add `executionLogs JobExecutionLog[]` relation; add new `JobExecutionLog` model with `tbl_job_execution_logs` table (FK scheduledJobId CASCADE, indexes on (scheduledJobId, startedAt DESC) and (startedAt)); add `JobReport` model with `tbl_job_reports` table — exact schema from data-model.md §1,2,3
- [X] T024 Run Prisma migration: created `backend/prisma/migrations/20260706000000_add_queue_tables_v2/migration.sql` + applied via `prisma migrate deploy`
- [X] T025 Update `backend/src/jobs/scheduler-registry.ts` — `SchedulerRegistry` class: `loadFromDatabase()`, `addSchedule()`, `removeSchedule()`, `updateSchedule()`, `triggerNow()`, `recordRun()` (writes `JobExecutionLog` row AND updates `ScheduledJob.last_run_*` cache), `pruneExecutionLogs()` (plan.md Phase 3.2)
- [X] T026 Update `backend/prisma/seeds/09_queue.ts` — upsert 5 system scheduled jobs (`isSystem: true`), upsert permissions (`queue.read`, `queue.manage`, `queue.board`), upsert 9 queue settings rows (plan.md Phase 3.4)
- [ ] T027 Register seeder `09_queue.ts` in `backend/prisma/seed.ts` (or equivalent seeder index) so `npx prisma db seed` runs it

**Checkpoint**: Foundation ready — migration run, barrel exports added, HANDLER_REGISTRY available, SchedulerRegistry built. All user story phases can now begin.

---

## Phase 3: User Story 1 — Queue Admin Dashboard (Priority: P1) 🎯 MVP

**Goal**: Admin can view all queues with real-time stats, inspect jobs (payloads + sanitized stack traces), retry/remove failed jobs, drain queues. Secured by `queue.read`/`queue.manage` RBAC.

**Independent Test**: Navigate to `/admin/queues`, verify 5 queue cards appear, click a failed job, read sanitized error trace (≤10 lines, no absolute paths), click Retry — all without US2/US3/US4 features (quickstart.md Scenario A).

### Backend: Queue Stats + Jobs API

- [X] T028 [US1] Define queue module types in `backend/src/modules/queue/queue.types.ts` — `QueueStats`, `JobInfo`, `ScheduledJobRecord` (with `maxAttempts`, `isSystem`), `JobExecutionLogRecord`, `CreateScheduledJobDto`, `UpdateScheduledJobDto`
- [X] T029 [US1] Updated queue repository in `backend/src/modules/queue/queue.repository.ts` — added `create`, `delete`, `update`, `createExecutionLog`, `listExecutionLogs`, `pruneExecutionLogs`, updated `mapScheduledJob`
- [X] T030 [US1] Implement `sanitizeStackTrace()` in `backend/src/common/utils/sanitize-stack.util.ts` — slice to 10 lines, replace absolute paths (FR-016)
- [X] T031 [US1] Implement queue service methods in `backend/src/modules/queue/queue.service.ts` — all queue/job/scheduled/execution log methods; `getJob` applies sanitizeStackTrace
- [X] T032 [US1] Updated queue Zod schemas in `backend/src/modules/queue/queue.schema.ts` — cron-parser semantic validation, `createScheduledJobSchema`, `updateScheduledJobSchema`, `listExecutionLogsQuerySchema`
- [X] T033 [US1] Updated `QueueController` in `backend/src/modules/queue/queue.controller.ts` — all handlers including `listHandlers`, `createScheduledJob`, `deleteScheduledJob`, `listExecutionLogs`
- [X] T034 [US1] Updated queue routes in `backend/src/modules/queue/queue.routes.ts` — all new routes; Bull Board updated to use `queue.board` permission (SUPER_ADMIN only, FR-024)
- [X] T035 [US1] Updated `backend/src/app.ts` — registered `/api/v1/admin/queue-handlers` route
- [ ] T036 [US1] Write integration test `backend/tests/integration/queue.routes.test.ts` — `GET /admin/queues` → 403 without `queue.read`; `GET /admin/queues` → 200 with list (QUEUE_DRIVER=memory); `POST .../retry` requires `queue.manage`; job detail response has no absolute paths in stacktrace; `GET /admin/queue-board` without SUPER_ADMIN → 403

### Frontend: Queue Dashboard

- [ ] T037 [P] [US1] Create `frontend/src/features/queue-management/api/queue.api.ts` — typed API client methods: `getQueues()`, `getQueue(name)`, `listJobs(name, state, page, size)`, `getJob(name, id)`, `retryJob(name, id)`, `removeJob(name, id)`, `drainQueue(name)`
- [ ] T038 [P] [US1] Create `frontend/src/features/queue-management/model/useQueueStats.ts` — `useQuery` with `refetchInterval: 5000`, returns `QueueStats[]`; create `frontend/src/features/queue-management/model/useJobList.ts` — paginated job list hook
- [ ] T039 [US1] Create `frontend/src/features/queue-management/ui/QueueList.tsx` — grid of `QueueCard` components showing queue name + waiting/active/completed/failed/delayed counts; auto-refreshes via `useQueueStats`
- [ ] T040 [US1] Create `frontend/src/features/queue-management/ui/JobDetailDrawer.tsx` — Sheet drawer: job payload JSON, options, timestamps, sanitized stack trace (renders pre-sanitized response from server); "Retry" and "Remove" mutation buttons with toast feedback
- [ ] T041 [US1] Create `frontend/src/features/queue-management/ui/JobList.tsx` — paginated table with state tabs (waiting/active/completed/failed/delayed); row click opens `JobDetailDrawer`
- [ ] T042 [US1] Create `frontend/src/pages/QueueDashboardPage.tsx` and `frontend/src/pages/QueueDetailPage.tsx` — wire to router at `/admin/queues` and `/admin/queues/:name`; add sidebar nav entry; add i18n keys `ui.queue.dashboard.*` to `frontend/src/shared/i18n/locales/{en,vi,fr}.json`
- [X] T043 [US1] Updated `frontend/src/entities/queue/index.ts` barrel to export `JobExecutionLog`, `CreateScheduledJobDto`

**Checkpoint**: US1 complete — admins can monitor all queue states, inspect jobs with sanitized error traces, retry/remove failed jobs. Independent of scheduling features.

---

## Phase 4: User Story 2 — Configurable Scheduled Jobs (Priority: P1)

**Goal**: Admin can view all scheduled jobs (handler, cron, maxAttempts, enabled, last/next run), edit cron expression (semantically validated via cron-parser), change max_attempts, toggle enabled, trigger "Run Now".

**Independent Test**: `PATCH /admin/scheduled-jobs/:id` with `cronExpression: "* * * * *"` → observe job fires within 60s → revert — verified in quickstart.md Scenario B.

### Backend: Scheduled Jobs List/Get/Update/Trigger

- [X] T044 [US2] Added `updateScheduledJobSchema` to `backend/src/modules/queue/queue.schema.ts` with cron-parser semantic validation, maxAttempts, enabled, description; at-least-one refine
- [X] T045 [US2] Added scheduled job repository methods to `backend/src/modules/queue/queue.repository.ts` — `update`, `createExecutionLog`, `listExecutionLogs`, `pruneExecutionLogs`
- [X] T046 [US2] Added scheduled job service methods to `backend/src/modules/queue/queue.service.ts` — `updateScheduledJob` syncs BullMQ; `triggerScheduledJob` passes maxAttempts
- [X] T047 [US2] Added controller handlers — all scheduled job endpoints + execution logs
- [X] T048 [US2] Added routes — GETs require queue.read, mutations require queue.manage; cron validation uses cron-parser
- [ ] T049 [US2] Extend integration test `queue.routes.test.ts` — `PATCH` with `"0 99 * * *"` → 400; `PATCH` with `enabled: false` → 200 enabled=false; `PATCH` with `maxAttempts: 7` → 200 maxAttempts=7; `POST .../trigger` → 200 with jobId string

### Frontend: Scheduled Jobs List + Edit Form

- [X] T050 [P] [US2] Updated `frontend/src/features/scheduled-jobs/api/scheduled-jobs.api.ts` — all API methods including create, delete, getHandlerKeys, listExecutionLogs
- [X] T051 [US2] Updated `frontend/src/features/scheduled-jobs/model/useScheduledJobs.ts` — all hooks including useHandlerKeys, useExecutionLogs, useCreateScheduledJob, useDeleteScheduledJob
- [X] T052 [US2] Updated `frontend/src/features/scheduled-jobs/ui/ScheduledJobList.tsx` — maxAttempts badge, isSystem system badge, History/Delete buttons, Create Job button
- [X] T053 [US2] Updated `frontend/src/features/scheduled-jobs/ui/ScheduledJobForm.tsx` — edit mode with maxAttempts, description; create mode with handler dropdown and queue select
- [ ] T054 [US2] Create `frontend/src/pages/ScheduledJobsPage.tsx` — renders `ScheduledJobList`; "Create Job" button placeholder (wired in US3); sidebar nav entry; add i18n keys `ui.queue.schedule.*` to `frontend/src/shared/i18n/locales/{en,vi,fr}.json`

**Checkpoint**: US2 complete — admins can view and reconfigure scheduled job schedules and retry counts.

---

## Phase 5: User Story 3 — Create New Scheduled Job (Priority: P1)

**Goal**: Admin creates new recurring job via handler dropdown (populated from HANDLER_REGISTRY). API validates handler key server-side — RCE impossible. System jobs not deletable (isSystem=true → 422).

**Independent Test**: quickstart.md Scenario C0a (create with valid key → 201), C0b (invalid key → 422), C0c (delete system job → 422, delete user job → 204).

### Backend: Handler Registry Endpoint + Create/Delete

- [X] T055 [US3] Added `listHandlers()` service method and `GET /admin/queue-handlers` route — returns `{ handlers: string[] }` from `getRegisteredHandlerKeys()`
- [X] T056 [US3] Added `createScheduledJobSchema` to `backend/src/modules/queue/queue.schema.ts` with all required fields and semantic cron validation
- [X] T057 [US3] Added `create()` and `delete()` methods to `backend/src/modules/queue/queue.repository.ts`
- [X] T058 [US3] Added `createScheduledJob()` service method — validates handler key, registers with BullMQ via schedulerRegistry.addSchedule()
- [X] T059 [US3] Added `deleteScheduledJob()` service method — checks isSystem → 422; removes from BullMQ; deletes DB record
- [X] T060 [US3] Added `POST /admin/scheduled-jobs` and `DELETE /admin/scheduled-jobs/:id` controller handlers + routes
- [ ] T061 [US3] Extend integration test `queue.routes.test.ts` — `POST` with handler key `"../../../etc/passwd"` → 422; `POST` with `"0 99 * * *"` cron → 400; `POST` valid → 201 `isSystem=false`; `DELETE` system job → 422; `DELETE` user-created job → 204; `GET /queue-handlers` → 200 with `handlers` array

### Frontend: Create Job Form + Handler Dropdown

- [X] T062 [US3] Added `getHandlerKeys()`, `createScheduledJob(dto)`, `deleteScheduledJob(id)` to `frontend/src/features/scheduled-jobs/api/scheduled-jobs.api.ts`
- [X] T063 [US3] Added `useHandlerKeys()`, `useCreateScheduledJob()`, `useDeleteScheduledJob()` to `frontend/src/features/scheduled-jobs/model/useScheduledJobs.ts`
- [X] T064 [US3] Extended `ScheduledJobForm.tsx` with create mode — handler dropdown (no free-text, populated from `useHandlerKeys()`), queue select, name, displayName fields
- [X] T065 [US3] Wired "Create Job" button in `ScheduledJobList.tsx`; delete confirmation dialog added (button hidden when `isSystem=true`)

**Checkpoint**: US3 complete — admins can create/delete scheduled jobs via handler registry. RCE surface: zero (handler dropdown only, server validates key).

---

## Phase 6: User Story 4 — Job Execution History & Failure Alerts (Priority: P2)

**Goal**: Admin views per-job execution history (paginated newest-first, error messages visible for failed runs). DLQ-alert job fires once per incident, suppressed until queue recovers.

**Independent Test**: quickstart.md Scenario D0 (trigger job → view history); D0a (view sanitized error in history); configure threshold=1 → fail job → alert notification sent once.

### Backend: Execution History API + DLQ Alert Handler

- [X] T066 [US4] Added `listExecutionLogs(scheduledJobId, page, size)` service method to `backend/src/modules/queue/queue.service.ts`
- [X] T067 [US4] Added `GET /admin/scheduled-jobs/:id/execution-logs` route to controller and routes
- [X] T068 [US4] Created `backend/src/jobs/handlers/dlq-alert.handler.ts` — DLQ threshold check, alert suppression state in tbl_settings, mail enqueue
- [X] T069 [US4] Registered `checkDlqAlert` in `backend/src/jobs/register-handlers.ts` under key `'maintenance.alert-dlq'`
- [ ] T070 [US4] Write unit test `backend/tests/unit/dlq-alert.handler.test.ts` — alert enqueued when count >= threshold; NO second enqueue when suppression state `alerted=true`; suppression reset (alerted=false) when count drops below threshold; WARN logged when recipients empty

### Frontend: Execution History Drawer

- [X] T071 [US4] Added `listExecutionLogs(scheduledJobId, page, size)` to `frontend/src/features/scheduled-jobs/api/scheduled-jobs.api.ts`
- [X] T072 [US4] Added `useExecutionLogs()` hook in `frontend/src/features/scheduled-jobs/model/useScheduledJobs.ts`
- [X] T073 [US4] Created `frontend/src/features/scheduled-jobs/ui/ExecutionHistoryDrawer.tsx` — Dialog: startedAt, durationMs, success badge, expandable error message, pagination

**Checkpoint**: US4 complete — execution history visible in UI with sanitized error messages; DLQ alerts fire and suppress correctly.

---

## Phase 7: User Story 5 — Nightly Report Generation Job (Priority: P2)

**Goal**: Built-in nightly report handler aggregates metrics (active users, new users 24h, events next 7 days, failed jobs), persists a `JobReport` record, optionally enqueues email delivery. Uses event-calendar barrel export (not direct Prisma).

**Independent Test**: Trigger nightly-report job → verify `JobReport` record created with keys `activeUsers`, `newUsers24h`, `eventsNext7Days`, `failedJobCount`, `generatedDurationMs` (quickstart.md Scenario E1, E2).

- [ ] T074 [US5] Add report repository methods to `backend/src/modules/queue/queue.repository.ts` — `createJobReport(dto)`, `listReports(type, page, size)`, `getReport(id)`
- [ ] T075 [US5] Add report service methods to `backend/src/modules/queue/queue.service.ts` — `listReports(type, page, size)`, `getReport(id)`; add controller handlers + routes `GET /admin/reports` (paginated) and `GET /admin/reports/:id` — require `queue.read`
- [X] T076 [US5] Updated `backend/src/jobs/handlers/nightly-report.handler.ts` — calls `getUpcomingEventsCount(7)` from event-calendar barrel (C2 fix); adds eventsNext7Days and generatedDurationMs to payload; uses `reportType: 'nightly-summary'`
- [X] T077 [US5] Registered `generateNightlyReport` in `backend/src/jobs/register-handlers.ts` under key `'report.generate-nightly'`
- [ ] T078 [US5] Write unit test `backend/tests/unit/nightly-report.handler.test.ts` — mocks `getUpcomingEventsCount` barrel import (not direct Prisma); verifies `JobReport` created with correct payload shape; verifies `schedulerRegistry.recordRun()` called with `success: true`; verifies mail job enqueued when recipients configured

**Checkpoint**: US5 complete — nightly report fires, persists, and optionally emails recipients.

---

## Phase 8: User Story 6 — Automated User Lifecycle Job (Priority: P2)

**Goal**: Lifecycle handler evaluates users in batches of 100, deactivates/reactivates via user barrel (never direct `prisma.user.update()`), enqueues notifications for status changes. Idempotent.

**Independent Test**: Set user `created_at` to 8 days ago without verification → trigger lifecycle job → user status = "inactive" (quickstart.md Scenario F1, F2).

- [X] T079 [US6] Updated `backend/src/jobs/handlers/user-lifecycle.handler.ts` — reads grace/inactivity days from settings; calls `deactivateUser()` from user barrel (C3 fix — NEVER prisma.user.update())
- [X] T080 [US6] Registered `evaluateUserLifecycle` in `backend/src/jobs/register-handlers.ts` under key `'lifecycle.evaluate-users'`
- [ ] T081 [US6] Write unit test `backend/tests/unit/user-lifecycle.handler.test.ts` — mocks `deactivateUser` barrel import (NOT direct Prisma); verifies idempotency (already-inactive user → no second `deactivateUser` call); verifies notification enqueued per changed user; verifies batch processing (100 users per page)

**Checkpoint**: US6 complete — user lifecycle runs cleanly through user module service, zero direct cross-module DB access.

---

## Phase 9: User Story 7 — Scheduled Maintenance / Cleanup Job (Priority: P3)

**Goal**: Maintenance handler cleans expired temp files, old audit logs, and revoked refresh tokens. Refresh token cleanup via auth barrel (never direct Prisma). Each type independently toggleable via settings.

**Independent Test**: Trigger maintenance job → verify structured log counts; verify `revokeExpiredTokens()` called from auth barrel (quickstart.md Scenario G1).

- [X] T082 [US7] Updated `backend/src/jobs/handlers/maintenance.handler.ts` — calls `revokeExpiredTokens()` from auth barrel (C1 fix — NEVER prisma.refreshToken.deleteMany()); calls `schedulerRegistry.pruneExecutionLogs()` for execution log cleanup
- [X] T083 [US7] Registered `runMaintenanceCleanup` in `backend/src/jobs/register-handlers.ts` under key `'maintenance.cleanup-expired'`
- [ ] T084 [US7] Write unit test `backend/tests/unit/maintenance.handler.test.ts` — verifies `revokeExpiredTokens()` called from auth barrel (NOT `prisma.refreshToken.deleteMany`); verifies disabled cleanup types are skipped with log entry; verifies returned count per type matches mocked data

**Checkpoint**: US7 complete — all 7 user stories independently functional.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Event-calendar handler wiring, scheduler refactor, integration test coverage, i18n completion, quickstart validation.

- [X] T085 [P] Registered `event-calendar.process-notifications` and `webhook.cleanup-deliveries` in `backend/src/jobs/register-handlers.ts`
- [X] T086 [P] Updated `backend/src/jobs/scheduler.ts` — added `import './register-handlers'`, added `dlq-alert` handler branch in LOW queue worker
- [ ] T087 Write full integration test `backend/tests/integration/scheduled-jobs.routes.test.ts` — covers: `GET /queue-handlers` → 200 with handlers array; `POST /scheduled-jobs` valid → 201 `isSystem=false`; `POST` invalid handler → 422; `POST` `"0 99 * * *"` → 400; `DELETE` system job → 422; `DELETE` user job → 204; `GET /:id/execution-logs` → 200 paginated; `PATCH` with invalid cron → 400; `PATCH` maxAttempts=7 → 200
- [ ] T088 [P] Write unit test `backend/tests/unit/queue.service.test.ts` — `createScheduledJob` validates handler key (invalid → UnprocessableEntity); `deleteScheduledJob` throws 422 if `isSystem=true`; `updateScheduledJob` rejects semantically invalid cron; `retryJob` delegates to jobDispatcher; `sanitizeStackTrace` removes absolute paths and truncates to 10 lines
- [ ] T089 [P] Complete i18n: copy all `ui.queue.*` key stubs from `frontend/src/shared/i18n/locales/en.json` to `vi.json` and `fr.json` with translated values (all 4 namespaces: dashboard, schedule, form, history)
- [ ] T090 Run quickstart.md Scenarios A–J end-to-end verification: `docker-compose up -d postgres redis && cd backend && npx prisma migrate dev && npx prisma db seed && npm run dev` + `cd frontend && npm run dev` — verify all curl scenarios produce expected HTTP codes and response shapes; screenshot `/admin/queues` and `/admin/scheduled-jobs` pages

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup) — no deps, all tasks parallelizable
    └── Phase 2 (Foundational) — BLOCKS ALL user stories
            ├── 2A barrel exports — unblocks US5/US6/US7 handlers
            ├── 2B JobDispatcher — unblocks US1 (queue stats API)
            └── 2C migration + SchedulerRegistry — unblocks US2/US3/US4
                    ├── US1 (Phase 3) — P1, independent
                    ├── US2 (Phase 4) — P1, independent of US1
                    │       └── US3 (Phase 5) — P1, extends US2 routes
                    ├── US4 (Phase 6) — P2, independent of US1/US2/US3
                    ├── US5 (Phase 7) — P2, needs 2A (event-calendar barrel)
                    ├── US6 (Phase 8) — P2, needs 2A (user barrel)
                    └── US7 (Phase 9) — P3, needs 2A (auth barrel)
                            └── Phase 10 (Polish) — all stories complete
```

### Within Each User Story

1. Schema (Zod) → Repository → Service → Controller → Routes → Integration test
2. Backend complete → Frontend API client → Query hooks → UI components → Page wiring → i18n
3. Handler file → register in register-handlers.ts → unit test

### Parallel Opportunities

- T001–T007 (Phase 1 Setup): all can run in parallel
- T008–T010 (auth barrel) parallel with T011–T013 (user barrel) parallel with T014–T016 (event-calendar barrel)
- T017–T019 (JobDispatcher + adapters) can run parallel with T023–T024 (migration)
- Once Foundational complete: US1/US4/US5/US6/US7 all start in parallel
- US2 backend (T044–T049) parallel with US1 backend (already done) — different route handlers
- US3 extends US2 routes — start T055 (handlers endpoint) in parallel with US2 backend

---

## Parallel Example: Phase 2A — Barrel Exports (all parallel)

```bash
# 3 independent module additions, run simultaneously:
Task T008–T010: auth module — deleteExpiredAndRevokedRefreshTokens + revokeExpiredTokens + index export
Task T011–T013: user module — updateStatus + deactivate/reactivate + index export
Task T014–T016: event-calendar module — countEventsInRange + getUpcomingEventsCount + index export
```

## Parallel Example: User Story 1 Backend

```bash
# After T028 (types defined), these run in parallel:
Task T029: queue.repository.ts (getQueueStats, listJobs, etc.)
Task T030+T031: queue.service.ts (sanitizeStackTrace, service methods)
Task T032: queue.schema.ts (Zod schemas)
# Then T033 (controller) after T029–T032 complete
```

---

## Implementation Strategy

### MVP First (US1 — Queue Admin Dashboard)

1. Complete Phase 1 (Setup) + Phase 2B (JobDispatcher) + Phase 2C (migration)
2. Complete Phase 3 (US1) — queue stats API + frontend dashboard
3. **VALIDATE**: `/admin/queues` shows live queue data, retry/remove works, Bull Board blocked for non-SUPER_ADMIN
4. Demo to ops team — visible queue monitoring from day 1

### Incremental Delivery

| Step | Delivers |
|------|---------|
| Setup + Foundational | Foundation only |
| + US1 | Queue monitoring dashboard → **demo to ops** |
| + US2 | Editable scheduled jobs → **no deploy to change cron** |
| + US3 | Create jobs UI → **new job in 2 min, zero RCE risk** |
| + US4 | History + DLQ alerts → **failure visibility + proactive alerting** |
| + US5 | Nightly report → **business metrics automated** |
| + US6 | User lifecycle automation |
| + US7 | Maintenance cleanup |
| + Polish | Tests, i18n, docs |

### Team Strategy (multiple developers)

1. All complete Setup + Foundational together
2. Once Foundational done simultaneously:
   - Developer A: US1 (queue dashboard)
   - Developer B: US2 + US3 (scheduled job CRUD)
   - Developer C: US4 (history + alerts)
3. Second sprint:
   - Developer A: US5 (nightly report)
   - Developer B: US6 (lifecycle)
   - Developer C: US7 (maintenance) + Polish

---

## Task Count Summary

| Phase | Tasks | Parallelizable |
|-------|-------|---------------|
| Phase 1 — Setup | 7 (T001–T007) | 6 |
| Phase 2 — Foundational | 20 (T008–T027) | 12 |
| Phase 3 — US1 Queue Dashboard | 16 (T028–T043) | 9 |
| Phase 4 — US2 Configure Jobs | 11 (T044–T054) | 3 |
| Phase 5 — US3 Create Job | 11 (T055–T065) | 2 |
| Phase 6 — US4 History + Alerts | 8 (T066–T073) | 0 |
| Phase 7 — US5 Nightly Report | 5 (T074–T078) | 0 |
| Phase 8 — US6 Lifecycle | 3 (T079–T081) | 0 |
| Phase 9 — US7 Maintenance | 3 (T082–T084) | 0 |
| Phase 10 — Polish | 6 (T085–T090) | 3 |
| **Total** | **90** | **35** |

---

## Notes

- `[P]` tasks target different files — safe to run concurrently
- `[Story]` maps each task to spec.md user story for traceability
- Each user story is independently completable and testable after Foundational phase
- TDD: write failing test → implement → verify green → refactor (constitution P17)
- Commit after each story checkpoint
- **Security invariant**: `isValidHandlerKey()` MUST be called in service layer before any `createScheduledJob` or `updateScheduledJob` — this is what prevents RCE
- **Stack trace invariant**: `sanitizeStackTrace()` MUST run before any job error detail reaches the client (FR-016)
- **DLQ cap invariant**: `removeOnFail: 500` in `QUEUE_DEFAULT_CONFIGS` — never set to `false` (FR-031)
- **Module boundary invariant**: job handlers MUST NOT call `prisma.*` on another module's tables — always use barrel exports (FR-042)
