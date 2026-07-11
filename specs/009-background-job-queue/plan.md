# Implementation Plan: Background Job Queue Manager

**Branch**: `009-background-job-queue` | **Date**: 2026-07-05 | **Spec**: [spec.md](./spec.md)

**Revision**: v2 — regenerated after `/speckit-analyze` findings. Incorporates HANDLER_REGISTRY security pattern, JobExecutionLog table, per-job retry, DLQ alert handler, module boundary fixes, semantic cron validation, and Create Job UI.

**Input**: Feature specification from `specs/009-background-job-queue/spec.md`

---

## Summary

Extends the existing BullMQ-based queue foundation into a fully featured, production-ready background job system. Core deliverables:

1. **Enhanced `JobDispatcher`** with full retry/timeout/backoff config
2. **`HANDLER_REGISTRY`** — compile-time typed map preventing RCE; admin selects handlers by key, never by path or file upload
3. **DB-persisted scheduler registry** with per-job `max_attempts` and `is_system` flag
4. **`tbl_job_execution_logs`** — full execution history per scheduled job (replaces single `last_run_*` columns)
5. **`queue` admin module** — REST API for queue inspection, schedule CRUD, handler discovery, execution history
6. **DLQ alert handler** with suppression mechanism
7. **Module barrel export additions** for auth, user, event-calendar (fixes C1/C2/C3 module boundary violations)
8. **Frontend admin UI** — Queue Dashboard, Create/Edit Scheduled Jobs, Execution History panel
9. **Built-in jobs** — nightly report, user lifecycle, maintenance cleanup

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 20 LTS

**Primary Dependencies (Backend)**:
- `bullmq` ^5.8.0 (already installed) — production queue backend
- `cron-parser` — semantic cron validation (add if not installed)
- `@bull-board/express` + `@bull-board/bullmq` — queue visualization (SUPER_ADMIN only)

**Primary Dependencies (Frontend)**:
- `@tanstack/react-query` — queue stats polling (5s interval)
- `react-hook-form` + `zod` — scheduled job create/edit form
- `shadcn/ui` + Tailwind — existing component library
- `cronstrue` (already planned) — human-readable cron descriptions

**Storage**:
- PostgreSQL 15+ (Prisma) — `tbl_scheduled_jobs`, `tbl_job_execution_logs`, `tbl_job_reports`
- Redis — BullMQ job storage, queue stats, alert suppression state (via tbl_settings)

**Testing**: Jest + Supertest (backend), Vitest + RTL (frontend)

**Target Platform**: Linux server (Docker Compose), existing deployment infrastructure

**Performance Goals**:
- Queue stat API: p95 < 200ms (Redis reads)
- Lifecycle job: process 10,000 users in < 5 minutes (batch size 100, async DB)
- Report job: complete within 2 minutes for typical data volumes
- Execution history API: p95 < 500ms (indexed Postgres queries)

**Constraints**:
- Zero changes to existing per-module job handlers (`mail.jobs.ts`, etc.) for infrastructure additions
- Queue module must not import from business modules (no reverse dependency)
- BullMQ deduplication handles multi-instance safety; no additional Redis locks needed
- Handler keys MUST be validated against HANDLER_REGISTRY before persisting or enqueuing (S1/FR-010)
- Failed job count in Redis capped at 500 per queue (FR-031)

**Scale/Scope**:
- Queues: 5 named queues (`mail`, `notification`, `low`, `event-calendar`, `lifecycle`)
- Scheduled jobs: 5 built-in system jobs + unlimited user-created jobs (from HANDLER_REGISTRY keys)
- Report retention: 90 days; Execution log retention: 90 days

---

## Constitution Check

*GATE: Must pass before implementation. Re-check after each phase.*

| Principle | Check | Status |
|-----------|-------|--------|
| **P2 — Modular Monolith** | New `src/modules/queue/` module is self-contained; job handlers use barrel exports for cross-module calls; no reverse dependency | ✅ PASS (after C1/C2/C3 barrel export additions) |
| **P3 — Layered Architecture** | Queue module: Controller → Service → Repository. Job handlers are in `src/jobs/handlers/` (not in module) | ✅ PASS |
| **P6 — Singleton Pattern** | BullMQ Queue instances created once in adapter; HANDLER_REGISTRY populated once at startup | ✅ PASS |
| **P7 — Cross-Module Comms** | Handlers call `deactivateUser()` from user barrel, `revokeExpiredTokens()` from auth barrel, `getUpcomingEventsCount()` from event-calendar barrel — no direct Prisma access to foreign tables | ✅ PASS |
| **P9 — DB Standards** | New tables: `tbl_scheduled_jobs` (updated), `tbl_job_execution_logs` (new), `tbl_job_reports` — all have `id`, `created_at`, `updated_at` | ✅ PASS |
| **P10 — Migration** | Prisma migration for new tables and column additions | ✅ PASS |
| **P11 — Seeder** | Permissions in `01_permissions.ts`; scheduled jobs + settings in new `09_queue.ts` | ✅ PASS |
| **P12 — REST API** | Routes under `/api/v1/admin/queues`, `/api/v1/admin/scheduled-jobs`, `/api/v1/admin/reports` | ✅ PASS |
| **P16.1 — i18n** | All frontend strings use `t('ui.queue.*')` keys; all 3 locale files updated | ✅ PASS |
| **P17 — Testing** | Unit tests for queue service + handler; integration tests for routes | ✅ PASS |
| **P18 — RBAC** | `queue.read`, `queue.manage` guard all endpoints; Bull Board restricted to `SUPER_ADMIN` | ✅ PASS |
| **P18 — Security** | HANDLER_REGISTRY validation on every job create/update (FR-009/010); stack traces sanitized (FR-016); cron semantic validation via `cron-parser` (FR-013) | ✅ PASS |
| **P21 — Scaffolding** | `./scripts/scaffold/module.sh queue` run first | ✅ PASS |
| **P28 — Resilience** | BullMQ retry + exponential backoff; DLQ via capped `removeOnFail: 500` | ✅ PASS |
| **P29 — Queue Rules** | All 8 Job Design Rules applied; Rule 8 extended with DB-persisted scheduler registry | ✅ PASS |
| **P30 — Config Strategy** | Cron expressions + max_attempts in `tbl_scheduled_jobs` (admin-editable); thresholds in `tbl_settings`; `QUEUE_DRIVER` in `.env` | ✅ PASS |
| **P32 — Module Boundary** | Cross-module Prisma access from job handlers prohibited; must go through barrel exports (R13) | ✅ PASS |

**Violations requiring justification**: None

---

## Project Structure

### Documentation (this feature)

```text
specs/009-background-job-queue/
├── plan.md              ← This file
├── research.md          ← Phase 0: library choices, security decisions (updated v2)
├── data-model.md        ← Phase 1: tbl_scheduled_jobs (updated), tbl_job_execution_logs (new), tbl_job_reports
├── quickstart.md        ← Phase 1: verification scenarios A–H
├── contracts/
│   └── api-additions.yaml   ← Phase 1: OpenAPI additions (updated for new endpoints)
└── tasks.md             ← Phase 2 output (/speckit-tasks command)
```

### Source Code Layout

```text
backend/
├── src/
│   ├── common/
│   │   └── queue/
│   │       ├── dispatcher.ts           ← ENHANCE: add full interface (unchanged from v1 plan)
│   │       ├── worker.ts               ← ENHANCE: use HANDLER_REGISTRY for routing
│   │       ├── handler-registry.ts     ← NEW: HANDLER_REGISTRY — registerHandler, getHandler, isValidHandlerKey
│   │       ├── queue-registry.ts       ← NEW: QUEUES const + QUEUE_DEFAULT_CONFIGS
│   │       ├── index.ts                ← ENHANCE: re-export new types + HANDLER_REGISTRY helpers
│   │       └── adapters/
│   │           ├── bullmq.adapter.ts   ← ENHANCE: all introspection methods
│   │           └── memory.adapter.ts   ← ENHANCE: stub all new methods
│   ├── jobs/
│   │   ├── register-handlers.ts        ← NEW: registerAllHandlers() called at server startup
│   │   ├── scheduler.ts               ← REFACTOR: replace hardcoded cron with registry loader
│   │   ├── scheduler-registry.ts      ← NEW: SchedulerRegistry class + recordRun() writes to tbl_job_execution_logs
│   │   └── handlers/
│   │       ├── nightly-report.handler.ts    ← NEW: uses event-calendar barrel export
│   │       ├── user-lifecycle.handler.ts    ← NEW: uses user barrel export (deactivateUser/reactivateUser)
│   │       ├── maintenance.handler.ts       ← NEW: uses auth barrel export (revokeExpiredTokens)
│   │       └── dlq-alert.handler.ts         ← NEW: DLQ threshold check + alert suppression
│   ├── modules/
│   │   ├── queue/                      ← NEW: admin module (scaffold first)
│   │   │   ├── queue.controller.ts
│   │   │   ├── queue.service.ts
│   │   │   ├── queue.repository.ts     ← CRUD for tbl_scheduled_jobs, tbl_job_execution_logs, tbl_job_reports
│   │   │   ├── queue.routes.ts
│   │   │   ├── queue.schema.ts         ← includes semantic cron validation via cron-parser
│   │   │   ├── queue.types.ts
│   │   │   └── index.ts
│   │   ├── auth/
│   │   │   ├── auth.service.ts         ← ADD: revokeExpiredTokens()
│   │   │   └── index.ts                ← ADD: export { revokeExpiredTokens }
│   │   ├── user/
│   │   │   ├── user.service.ts         ← ADD: deactivateUser(), reactivateUser()
│   │   │   └── index.ts                ← ADD: export { deactivateUser, reactivateUser }
│   │   └── event-calendar/
│   │       ├── event-calendar.service.ts  ← ADD: getUpcomingEventsCount()
│   │       └── index.ts                   ← ADD: export { getUpcomingEventsCount }
│   └── config/
│       └── env.config.ts              ← No change
├── prisma/
│   ├── schema.prisma                  ← ADD: updated ScheduledJob model + JobExecutionLog + JobReport models
│   ├── migrations/
│   │   └── 20260705000000_add_queue_tables_v2/   ← NEW migration (replaces v1 if not yet run)
│   └── seeds/
│       └── 09_queue.ts                ← NEW: permissions + default scheduled jobs + queue settings

frontend/
├── src/
│   ├── features/
│   │   ├── queue-management/          ← NEW: queue dashboard feature
│   │   │   ├── ui/
│   │   │   │   ├── QueueList.tsx
│   │   │   │   ├── JobList.tsx
│   │   │   │   └── JobDetailDrawer.tsx        ← stack trace sanitized (10 lines, no abs paths)
│   │   │   ├── model/
│   │   │   │   ├── useQueueStats.ts
│   │   │   │   └── useJobList.ts
│   │   │   ├── api/queue.api.ts
│   │   │   └── index.ts
│   │   └── scheduled-jobs/            ← NEW: scheduler management feature
│   │       ├── ui/
│   │       │   ├── ScheduledJobList.tsx
│   │       │   ├── ScheduledJobForm.tsx       ← handles BOTH create AND edit
│   │       │   └── ExecutionHistoryDrawer.tsx ← NEW: execution log panel
│   │       ├── model/
│   │       │   ├── useScheduledJobs.ts
│   │       │   └── useExecutionHistory.ts     ← NEW
│   │       ├── api/
│   │       │   └── scheduled-jobs.api.ts      ← includes getHandlers(), getExecutionHistory()
│   │       └── index.ts
│   ├── entities/
│   │   └── queue/
│   │       ├── types.ts               ← QueueStats, JobInfo, ScheduledJobRecord, JobExecutionLog
│   │       └── index.ts
│   ├── pages/
│   │   ├── QueueDashboardPage.tsx
│   │   ├── QueueDetailPage.tsx
│   │   └── ScheduledJobsPage.tsx      ← includes "Create Job" button
│   └── shared/
│       └── i18n/locales/              ← ADD ui.queue.* keys to en.json, vi.json, fr.json
```

---

## Implementation Phases

### Phase 1 — Module Barrel Export Additions (Prerequisites)

**Goal**: Fix C1/C2/C3 module boundary violations BEFORE implementing job handlers. Job handlers must import via barrels, not direct Prisma.

**Why first**: Phases 2–4 depend on these barrel exports existing. Implementing them first keeps subsequent phases clean.

#### 1.1 — Auth module: `revokeExpiredTokens()`

Add to `backend/src/modules/auth/auth.service.ts`:
```ts
export async function revokeExpiredTokens(): Promise<{ deletedCount: number }> {
  const now = new Date();
  const result = await authRepo.deleteExpiredAndRevokedRefreshTokens(now);
  logger.info({ deletedCount: result.count }, 'Expired refresh tokens revoked');
  return { deletedCount: result.count };
}
```

Add to `backend/src/modules/auth/auth.repository.ts`:
```ts
async deleteExpiredAndRevokedRefreshTokens(before: Date): Promise<{ count: number }> {
  const result = await prisma.refreshToken.deleteMany({
    where: { OR: [{ expiresAt: { lt: before } }, { revokedAt: { not: null } }] }
  });
  return { count: result.count };
}
```

Export from `backend/src/modules/auth/index.ts`:
```ts
export { revokeExpiredTokens } from './auth.service';
```

#### 1.2 — User module: `deactivateUser()`, `reactivateUser()`

Add to `backend/src/modules/user/user.service.ts`:
```ts
export async function deactivateUser(userId: string, reason: string): Promise<void> {
  const user = await userRepo.findById(userId);
  if (!user || user.status === 'inactive') return; // idempotent
  await userRepo.updateStatus(userId, 'inactive');
  eventBus.emit('UserDeactivated', { userId, reason });
}

export async function reactivateUser(userId: string): Promise<void> {
  const user = await userRepo.findById(userId);
  if (!user || user.status === 'active') return; // idempotent
  await userRepo.updateStatus(userId, 'active');
  eventBus.emit('UserReactivated', { userId });
}
```

Export from `backend/src/modules/user/index.ts`:
```ts
export { deactivateUser, reactivateUser } from './user.service';
```

#### 1.3 — Event-Calendar module: `getUpcomingEventsCount()`

Add to `backend/src/modules/event-calendar/event-calendar.service.ts`:
```ts
export async function getUpcomingEventsCount(daysAhead: number): Promise<number> {
  const now = new Date();
  const future = new Date(now.getTime() + daysAhead * 86400_000);
  return eventCalendarRepo.countEventsInRange(now, future);
}
```

Export from `backend/src/modules/event-calendar/index.ts`:
```ts
export { getUpcomingEventsCount } from './event-calendar.service';
```

---

### Phase 2 — Enhanced Queue Infrastructure

**Goal**: Complete the `JobDispatcher` abstraction, implement `HANDLER_REGISTRY`, and update workers to route via registry.

#### 2.1 — HANDLER_REGISTRY (`common/queue/handler-registry.ts`)

New file per R09 design. Provides `registerHandler`, `getHandler`, `isValidHandlerKey`, `getRegisteredHandlerKeys`.

#### 2.2 — Enhanced JobDispatcher Interface (`common/queue/dispatcher.ts`)

Extend the existing interface (same as v1 plan):

```ts
export interface EnqueueOptions {
  priority?: JobPriority;
  delay?: number;
  attempts?: number;      // ← per-job retry count; overrides queue default
  backoff?: BackoffConfig;
  timeout?: number;
  jobId?: string;
  removeOnComplete?: number | boolean;
  removeOnFail?: number | boolean;
}

export interface JobDispatcher {
  enqueue<T>(queueName: string, jobName: string, data: T, options?: EnqueueOptions): Promise<string>;
  enqueueDelayed<T>(queueName: string, jobName: string, data: T, delayMs: number, options?: Omit<EnqueueOptions, 'delay'>): Promise<string>;
  upsertSchedule(schedulerId: string, cron: string, queueName: string, jobName: string, data?: unknown): Promise<void>;
  removeSchedule(schedulerId: string, queueName: string): Promise<void>;
  getQueueStats(queueName: string): Promise<QueueStats>;
  listAllQueues(): Promise<string[]>;
  listJobs(queueName: string, state: JobInfo['state'], page: number, pageSize: number): Promise<JobInfo[]>;
  getJob(queueName: string, jobId: string): Promise<JobInfo | null>;
  retryJob(queueName: string, jobId: string): Promise<void>;
  removeJob(queueName: string, jobId: string): Promise<void>;
  drainQueue(queueName: string): Promise<void>;
  listSchedules(queueName: string): Promise<ScheduleInfo[]>;
}
```

#### 2.3 — Queue Registry (`common/queue/queue-registry.ts`)

Same as v1 plan. `removeOnFail: 500` (not `false`) — caps DLQ size per FR-031:
```ts
export const QUEUE_DEFAULT_CONFIGS: Record<QueueName, QueueDefaultConfig> = {
  [QUEUES.MAIL]: {
    attempts: 5,
    timeout: 30_000,
    backoff: { type: 'exponential', delay: 2_000 },
    removeOnComplete: 200,
    removeOnFail: 500,   // ← changed from false to cap at 500 (FR-031)
    concurrency: 10,
  },
  // ... other queues with removeOnFail: 500
};
```

#### 2.4 — Enhanced BullMQ Adapter

Implement all `JobDispatcher` methods. No change from v1 plan except `removeOnFail: 500`.

#### 2.5 — Enhanced Memory Adapter

Same as v1 plan.

#### 2.6 — Updated Worker with HANDLER_REGISTRY routing (`common/queue/worker.ts`)

```ts
import { getHandler } from './handler-registry';

export function createWorker(queueName: QueueName, processor?: JobProcessor): Worker {
  const config = QUEUE_DEFAULT_CONFIGS[queueName];
  const worker = new Worker(queueName, async (job) => {
    if (processor) return processor(job); // explicit processor (legacy + test use)
    const handler = getHandler(job.name);
    if (!handler) {
      logger.warn({ queueName, jobName: job.name }, 'No registered handler — job skipped');
      return;
    }
    await handler(job);
  }, {
    connection: createBullMQConnection(),
    concurrency: config.concurrency,
    lockDuration: config.timeout * 2,
    lockRenewTime: config.timeout / 2,
  });
  // error + completed events (same as existing)
  return worker;
}
```

#### 2.7 — Handler Registration (`jobs/register-handlers.ts`)

```ts
import { registerHandler } from '@common/queue/handler-registry';
// import all handlers
export function registerAllHandlers(): void {
  registerHandler('report.generate-nightly', generateNightlyReport);
  registerHandler('lifecycle.evaluate-users', evaluateUserLifecycle);
  registerHandler('maintenance.cleanup-expired', runMaintenanceCleanup);
  registerHandler('maintenance.alert-dlq', checkDlqAlert);
  registerHandler('event-calendar.process-notifications', processEventCalendarNotifications);
}
```

Called in `server.ts` before routes mount:
```ts
registerAllHandlers(); // ← must be before createWorker() calls
```

---

### Phase 3 — Database & Scheduler Registry

**Goal**: Create DB migration with updated schema, implement SchedulerRegistry with execution log writing.

#### 3.1 — Prisma Schema Additions

**Updated `ScheduledJob` model** (adds `maxAttempts`, `isSystem` vs v1):
```prisma
model ScheduledJob {
  id             String    @id @default(uuid()) @map("id")
  name           String    @unique @map("name")
  displayName    String    @map("display_name")
  cronExpression String    @map("cron_expression")
  queueName      String    @map("queue_name")
  jobName        String    @map("job_name")           // validated against HANDLER_REGISTRY
  jobData        Json      @default("{}") @map("job_data")
  maxAttempts    Int       @default(3) @map("max_attempts")   // NEW: per-job retry count
  enabled        Boolean   @default(true) @map("enabled")
  isSystem       Boolean   @default(false) @map("is_system")  // NEW: system jobs not deletable
  description    String?   @map("description")
  lastRunAt      DateTime? @map("last_run_at") @db.Timestamptz
  lastRunSuccess Boolean?  @map("last_run_success")
  lastRunError   String?   @map("last_run_error")
  nextRunAt      DateTime? @map("next_run_at") @db.Timestamptz
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt      DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  createdBy      String?   @map("created_by")
  updatedBy      String?   @map("updated_by")
  executionLogs  JobExecutionLog[]   // ← relation to new table

  @@map("tbl_scheduled_jobs")
  @@index([enabled])
  @@index([queueName])
  @@index([isSystem])
}
```

**New `JobExecutionLog` model**:
```prisma
model JobExecutionLog {
  id              String       @id @default(uuid()) @map("id")
  scheduledJobId  String       @map("scheduled_job_id")
  scheduledJob    ScheduledJob @relation(fields: [scheduledJobId], references: [id], onDelete: Cascade)
  startedAt       DateTime     @map("started_at") @db.Timestamptz
  finishedAt      DateTime?    @map("finished_at") @db.Timestamptz
  durationMs      Int?         @map("duration_ms")
  success         Boolean      @map("success")
  errorMessage    String?      @map("error_message") @db.Text
  triggeredBy     String       @default("scheduled") @map("triggered_by")
  createdAt       DateTime     @default(now()) @map("created_at") @db.Timestamptz

  @@map("tbl_job_execution_logs")
  @@index([scheduledJobId, startedAt(sort: Desc)])
  @@index([startedAt])
}
```

**`JobReport` model** (same as v1):
```prisma
model JobReport {
  id           String   @id @default(uuid()) @map("id")
  reportType   String   @map("report_type")
  reportDate   DateTime @map("report_date") @db.Date
  payload      Json     @map("payload")
  fileUrl      String?  @map("file_url")
  emailSent    Boolean  @default(false) @map("email_sent")
  emailSentAt  DateTime? @map("email_sent_at") @db.Timestamptz
  generatedAt  DateTime @default(now()) @map("generated_at") @db.Timestamptz
  generatedBy  String   @map("generated_by")
  error        String?  @map("error")
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt    DateTime @updatedAt @map("updated_at") @db.Timestamptz

  @@map("tbl_job_reports")
  @@index([reportType, reportDate])
  @@index([reportDate])
}
```

#### 3.2 — SchedulerRegistry (`jobs/scheduler-registry.ts`)

Updated: `recordRun()` now writes to `tbl_job_execution_logs` AND updates `tbl_scheduled_jobs.last_run_*` fields:

```ts
export class SchedulerRegistry {
  async loadFromDatabase(): Promise<void> // loads enabled jobs → upsertSchedule
  async updateSchedule(id: string, dto: UpdateScheduledJobDto): Promise<void>
  async triggerNow(id: string): Promise<string> // returns enqueued job ID
  async recordRun(
    schedulerName: string,
    result: { success: boolean; durationMs: number; errorMessage?: string; triggeredBy?: string }
  ): Promise<void>
  // Writes JobExecutionLog row + updates ScheduledJob.last_run_* convenience cache
}
```

#### 3.3 — Built-in Job Handlers

All handlers updated to use barrel exports:

**`nightly-report.handler.ts`**:
- Uses `getUpcomingEventsCount(7)` from `event-calendar` barrel (not direct Prisma)
- Calls `schedulerRegistry.recordRun('nightly-report', { success, durationMs })`

**`user-lifecycle.handler.ts`**:
- Uses `deactivateUser(userId, 'lifecycle-policy')` and `reactivateUser(userId)` from `user` barrel
- No direct `prisma.user.update()` calls

**`maintenance.handler.ts`**:
- Uses `revokeExpiredTokens()` from `auth` barrel for token cleanup
- Still does direct Prisma for temp files and audit logs (those are owned by common infrastructure, not a specific module)

**`dlq-alert.handler.ts`** (new):
- Checks all queues' failed counts vs `queue.alert.dlq_threshold` setting
- Alert suppression via `queue.alert.state.<queueName>` in settings (see R12)

#### 3.4 — Seeder (`prisma/seeds/09_queue.ts`)

```ts
const defaultSchedules = [
  {
    name: 'nightly-report', displayName: 'Nightly Report Generation',
    cron: '0 2 * * *', queueName: 'low', jobName: 'report.generate-nightly',
    maxAttempts: 3, enabled: true, isSystem: true,
    description: 'Generates daily system metrics report at 2 AM',
  },
  {
    name: 'user-lifecycle', displayName: 'User Lifecycle Evaluation',
    cron: '0 3 * * *', queueName: 'lifecycle', jobName: 'lifecycle.evaluate-users',
    maxAttempts: 1, enabled: true, isSystem: true,
    description: 'Deactivates users not meeting verification/activity criteria',
  },
  {
    name: 'maintenance-cleanup', displayName: 'Nightly Maintenance Cleanup',
    cron: '0 4 * * *', queueName: 'low', jobName: 'maintenance.cleanup-expired',
    maxAttempts: 3, enabled: true, isSystem: true,
    description: 'Removes expired temp files, audit logs, and refresh tokens',
  },
  {
    name: 'event-notifications', displayName: 'Event Calendar Notifications',
    cron: '0 0 * * *', queueName: 'event-calendar', jobName: 'event-calendar.process-notifications',
    maxAttempts: 3, enabled: true, isSystem: true,
    description: 'Sends upcoming event notifications to participants',
  },
  {
    name: 'dlq-alert', displayName: 'DLQ Alert Check',
    cron: '0 */6 * * *', queueName: 'low', jobName: 'maintenance.alert-dlq',
    maxAttempts: 1, enabled: true, isSystem: true,
    description: 'Checks queue failure counts and sends alerts when threshold exceeded',
  },
];
// upsert each with { where: { name }, update: {...}, create: {...} }
```

New settings seeded:
```ts
const queueSettings = [
  { key: 'queue.lifecycle.verification_grace_days', value: 7, type: 'number', group: 'queue' },
  { key: 'queue.lifecycle.inactivity_threshold_days', value: 180, type: 'number', group: 'queue' },
  { key: 'queue.maintenance.audit_log_retention_days', value: 90, type: 'number', group: 'queue' },
  { key: 'queue.maintenance.temp_file_ttl_seconds', value: 3600, type: 'number', group: 'queue' },
  { key: 'queue.report.recipients', value: [], type: 'json', group: 'queue' },
  { key: 'queue.report.retention_days', value: 90, type: 'number', group: 'queue' },
  { key: 'queue.alert.dlq_threshold', value: 10, type: 'number', group: 'queue' },
  { key: 'queue.alert.recipients', value: [], type: 'json', group: 'queue' },
  // queue.alert.state.* keys managed at runtime, not seeded
];
```

---

### Phase 4 — Queue Admin Module (Backend REST API)

**Goal**: Authenticated REST API for queue management, schedule CRUD, handler discovery, and execution history.

#### 4.1 — RBAC Permissions

```ts
{ code: 'queue.read', module: 'queue', description: 'View queue stats, job details, scheduled jobs, reports, execution history' },
{ code: 'queue.manage', module: 'queue', description: 'Retry/drain/create/update/delete jobs and schedules, trigger jobs' },
```

Both permissions assigned to `SUPER_ADMIN` and `ADMIN` roles.

#### 4.2 — Zod Schemas (`queue.schema.ts`)

```ts
import { parseExpression } from 'cron-parser';

const semanticCronSchema = z.string().refine(
  (val) => { try { parseExpression(val); return true; } catch { return false; } },
  { message: 'Invalid cron expression — out-of-range or invalid syntax' }
);

export const createScheduledJobSchema = z.object({
  name: z.string().min(3).max(100).regex(/^[a-z0-9-]+$/, 'Use lowercase letters, digits, and hyphens'),
  displayName: z.string().min(1).max(200),
  jobName: z.string(), // validated in service against HANDLER_REGISTRY
  queueName: z.enum(['mail', 'notification', 'low', 'event-calendar', 'lifecycle']),
  cronExpression: semanticCronSchema,
  maxAttempts: z.number().int().min(1).max(10).default(3),
  description: z.string().max(500).optional(),
  jobData: z.record(z.unknown()).default({}),
});

export const updateScheduledJobSchema = z.object({
  cronExpression: semanticCronSchema.optional(),
  maxAttempts: z.number().int().min(1).max(10).optional(),
  enabled: z.boolean().optional(),
  description: z.string().max(500).optional(),
}).refine(data => Object.values(data).some(v => v !== undefined), {
  message: 'At least one field required',
});
```

#### 4.3 — Service Methods (`queue.service.ts`)

All v1 methods retained, plus new methods:

```ts
// Handler discovery
listHandlers(): string[]  // returns getRegisteredHandlerKeys() — no auth needed for list, but protected by queue.read

// Scheduled job CRUD
createScheduledJob(dto: CreateScheduledJobDto, actorId: string): Promise<ScheduledJobRecord>
  // validates dto.jobName against HANDLER_REGISTRY → 400 if invalid
  // creates DB record + calls schedulerRegistry.upsertSchedule()
  
deleteScheduledJob(id: string): Promise<void>
  // throws UnprocessableException if isSystem=true ("System jobs cannot be deleted")

// Execution history
listExecutionLogs(scheduledJobId: string, page: number, size: number): Promise<PaginatedResult<JobExecutionLogRecord>>
getExecutionLog(id: string): Promise<JobExecutionLogRecord | null>
pruneExecutionLogs(olderThanDays: number): Promise<{ deletedCount: number }>
```

#### 4.4 — REST Endpoints (`queue.routes.ts`)

```
# Queue stats
GET    /api/v1/admin/queues                                      (queue.read)
GET    /api/v1/admin/queues/:queueName                           (queue.read)
GET    /api/v1/admin/queues/:queueName/jobs                      (queue.read)
GET    /api/v1/admin/queues/:queueName/jobs/:jobId               (queue.read)
POST   /api/v1/admin/queues/:queueName/jobs/:jobId/retry         (queue.manage)
DELETE /api/v1/admin/queues/:queueName/jobs/:jobId               (queue.manage)
DELETE /api/v1/admin/queues/:queueName                           (queue.manage — drain)

# Handler registry
GET    /api/v1/admin/queue-handlers                              (queue.read)
# Returns: { handlers: string[] } — list of registered handler keys

# Scheduled jobs
GET    /api/v1/admin/scheduled-jobs                              (queue.read)
POST   /api/v1/admin/scheduled-jobs                              (queue.manage — CREATE NEW)
GET    /api/v1/admin/scheduled-jobs/:id                          (queue.read)
PATCH  /api/v1/admin/scheduled-jobs/:id                          (queue.manage)
DELETE /api/v1/admin/scheduled-jobs/:id                          (queue.manage — user-created only)
POST   /api/v1/admin/scheduled-jobs/:id/trigger                  (queue.manage)

# Execution history
GET    /api/v1/admin/scheduled-jobs/:id/execution-logs           (queue.read, paginated)
GET    /api/v1/admin/execution-logs/:logId                       (queue.read)

# Reports
GET    /api/v1/admin/reports                                     (queue.read)
GET    /api/v1/admin/reports/:id                                 (queue.read)

# Bull Board (SUPER_ADMIN only)
GET    /admin/queue-board/*  (requireAuth + requireRole('SUPER_ADMIN'))
```

**Stack trace sanitization** — in the job detail serializer before response:
```ts
function sanitizeStackTrace(stacktrace: string[]): string[] {
  return stacktrace
    .slice(0, 10) // max 10 lines (FR-016)
    .map(line => line.replace(/\/[^\s]+(node_modules|src|home|root|Users)[^\s]*/g, '[path]'));
}
```

---

### Phase 5 — Frontend Admin UI

**Goal**: React pages for queue monitoring, create/edit scheduled jobs, and execution history. Same architecture as v1 but with new Create Job and Execution History features.

#### 5.1 — Entity Types (`entities/queue/types.ts`)

```ts
export interface ScheduledJobRecord {
  id: string;
  name: string;
  displayName: string;
  jobName: string;
  queueName: string;
  cronExpression: string;
  maxAttempts: number;        // ← NEW
  enabled: boolean;
  isSystem: boolean;          // ← NEW — hides Delete button for system jobs
  description?: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastRunSuccess: boolean | null;
  lastRunError: string | null;
  createdAt: string;
}

export interface JobExecutionLog {   // ← NEW
  id: string;
  scheduledJobId: string;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  success: boolean;
  errorMessage: string | null;
  triggeredBy: string;
}
```

#### 5.2 — API Client additions (`features/scheduled-jobs/api/scheduled-jobs.api.ts`)

```ts
export const scheduledJobsApi = {
  // existing methods ...
  listHandlers: () => apiClient.get<{ handlers: string[] }>('/api/v1/admin/queue-handlers'),
  createScheduledJob: (dto) => apiClient.post('/api/v1/admin/scheduled-jobs', dto),
  deleteScheduledJob: (id) => apiClient.delete(`/api/v1/admin/scheduled-jobs/${id}`),
  getExecutionHistory: (id, params) =>
    apiClient.get<PaginatedResponse<JobExecutionLog>>(`/api/v1/admin/scheduled-jobs/${id}/execution-logs`, { params }),
};
```

#### 5.3 — ScheduledJobForm (Create + Edit)

`ScheduledJobForm.tsx` handles both create (no initial data) and edit (pre-filled data):

```tsx
interface Props {
  job?: ScheduledJobRecord;  // undefined = create mode
  onSuccess: () => void;
  onClose: () => void;
}

// Fields:
// - displayName (text input)
// - jobName (Select/Combobox populated from GET /api/v1/admin/queue-handlers; disabled in edit mode)
// - queueName (Select of QUEUES values; disabled in edit mode)
// - cronExpression (text + cronstrue preview tooltip)
// - maxAttempts (number input, 1–10)
// - description (textarea)
// - In create mode: validates all fields, shows handler dropdown
// - In edit mode: jobName field is disabled (cannot change handler after creation)
// - System jobs: maxAttempts + cronExpression editable; displayName/description editable; jobName/queueName disabled
```

#### 5.4 — ExecutionHistoryDrawer (new component)

```tsx
// ScheduledJobsPage: clicking a job row's "History" button opens this drawer
function ExecutionHistoryDrawer({ job, open, onClose }: Props) {
  const { data, isLoading } = useExecutionHistory(job.id, { page: 1, size: 20 });
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        <SheetHeader><SheetTitle>{t('ui.queue.history.title')}</SheetTitle></SheetHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('ui.queue.history.startedAt')}</TableHead>
              <TableHead>{t('ui.queue.history.duration')}</TableHead>
              <TableHead>{t('ui.queue.history.status')}</TableHead>
              <TableHead>{t('ui.queue.history.error')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.data.map(log => (
              <TableRow key={log.id}>
                <TableCell>{formatDate(log.startedAt)}</TableCell>
                <TableCell>{log.durationMs ? `${log.durationMs}ms` : '—'}</TableCell>
                <TableCell>
                  <StatusBadge status={log.success ? 'success' : 'error'} />
                </TableCell>
                <TableCell className="max-w-xs truncate text-red-600">
                  {log.errorMessage ?? '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SheetContent>
    </Sheet>
  );
}
```

#### 5.5 — ScheduledJobList updated columns

```tsx
// New columns vs v1:
// - maxAttempts — shows "3x" badge
// - History button — opens ExecutionHistoryDrawer
// - Delete button — hidden when isSystem=true
// - Last run status — red if lastRunSuccess=false
```

#### 5.6 — i18n Keys (additions to v1)

```json
"ui": {
  "queue": {
    "history": {
      "title": "Execution History",
      "startedAt": "Started At",
      "duration": "Duration",
      "status": "Status",
      "error": "Error Message",
      "noHistory": "No execution history yet"
    },
    "form": {
      "create": "Create Job",
      "edit": "Edit Schedule",
      "handlerKey": "Handler",
      "handlerKeyPlaceholder": "Select a handler...",
      "maxAttempts": "Max Retry Attempts",
      "description": "Description",
      "createSuccess": "Job created successfully",
      "deleteSuccess": "Job deleted",
      "deleteConfirm": "Delete this scheduled job? This cannot be undone.",
      "systemJobCannotDelete": "System jobs cannot be deleted"
    }
  }
}
```

---

### Phase 6 — Testing

**Backend tests**:

1. **Unit: `queue.service.test.ts`**
   - `createScheduledJob` validates handler key against HANDLER_REGISTRY → 422 for invalid key
   - `createScheduledJob` saves job with correct `maxAttempts`
   - `deleteScheduledJob` throws 422 if `isSystem=true`
   - `retryJob` delegates to jobDispatcher correctly
   - `updateScheduledJob` validates cron semantically (invalid cron → reject)
   - `triggerScheduledJob` calls `schedulerRegistry.triggerNow(id)`

2. **Unit: `dlq-alert.handler.test.ts`**
   - Alert sent when failed count >= threshold
   - No second alert when suppression state is active
   - Suppression reset when failed count drops below threshold

3. **Unit: `nightly-report.handler.test.ts`**
   - Uses `getUpcomingEventsCount` (mock barrel import, not direct Prisma)
   - Report record created with correct payload
   - `schedulerRegistry.recordRun()` called with success=true

4. **Unit: `user-lifecycle.handler.test.ts`**
   - Uses `deactivateUser()` (mock barrel import, not direct Prisma)
   - Idempotent: already-inactive user → no second call to `deactivateUser`
   - Notification enqueued per changed user

5. **Unit: `maintenance.handler.test.ts`**
   - Uses `revokeExpiredTokens()` (mock barrel import)
   - Returns counts per cleanup type

6. **Integration: `queue.routes.test.ts`** (QUEUE_DRIVER=memory)
   - `GET /api/v1/admin/queues` → 403 without `queue.read`, 200 with
   - `POST /api/v1/admin/scheduled-jobs` with invalid handler key → 422
   - `POST /api/v1/admin/scheduled-jobs` with invalid cron `0 99 * * *` → 400
   - `POST /api/v1/admin/scheduled-jobs` valid → 201 with `maxAttempts` in response
   - `DELETE /api/v1/admin/scheduled-jobs/:id` where isSystem=true → 422
   - `GET /api/v1/admin/scheduled-jobs/:id/execution-logs` → 200 paginated
   - `GET /api/v1/admin/queue-handlers` → 200 with handlers array

**Coverage requirement**: 80%+ on `src/modules/queue/`.

---

## Design Pattern Reference: How to Add a New Queued Job

**Step 1**: Create handler in `src/jobs/handlers/` or `modules/[module]/[module].jobs.ts`:
```ts
export async function myJobHandler(job: Job): Promise<void> {
  const { entityId } = job.data as { entityId: string };
  const entity = await repository.findById(entityId);
  if (!entity) return; // idempotent
  await doWork(entity);
}
```

**Step 2**: Register in `src/jobs/register-handlers.ts`:
```ts
registerHandler('module.my-job-name', myJobHandler);
```

**Step 3**: Enqueue from any service:
```ts
await jobDispatcher.enqueue(QUEUES.LOW, 'module.my-job-name', { entityId }, {
  attempts: 3,
  timeout: 60_000,
});
```

For scheduled jobs: admin creates via the UI using the registered handler key. No code change needed in `scheduler.ts` or `server.ts`.

---

## Scaffold Commands (Run in order)

```bash
# 1. Install new backend dependencies
cd backend && npm install cron-parser

# 2. Scaffold the new queue admin module
cd backend && bash ../scripts/scaffold/module.sh queue

# 3. Create Prisma migration
cd backend && npx prisma migrate dev --name add_queue_tables_v2

# 4. Create seeder
cd backend && bash ../scripts/scaffold/seeder.sh 09_queue

# 5. Frontend dependencies (cronstrue already planned)
cd frontend && npm install cronstrue

# 6. Build (verify zero TypeScript errors)
cd backend && npm run build

# 7. Run tests
cd backend && npm test -- --testPathPattern=queue
cd frontend && npm test -- queue
```

---

## Complexity Tracking

No constitution violations after Phase 1 barrel export additions fix C1/C2/C3.

Key added complexity vs original plan:
- `HANDLER_REGISTRY` introduces an explicit registration step for each new handler (Step 2 above) — acceptable because it provides the security guarantee (FR-010)
- `tbl_job_execution_logs` adds a write on every job run — offset by the 90-day prune and the `(scheduledJobId, startedAt DESC)` index ensuring fast reads
- DLQ alert suppression via settings adds 2 settings reads per alert check run — acceptable for a 6-hour interval job
