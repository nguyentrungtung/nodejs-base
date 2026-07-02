# Implementation Plan: Background Job Queue Manager

**Branch**: `009-background-job-queue` | **Date**: 2026-07-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-background-job-queue/spec.md`

---

## Summary

Extends the existing BullMQ-based queue foundation into a fully featured, production-ready background job system. The core deliverable is an enhanced `JobDispatcher` interface with complete retry/timeout/error-handling config, a DB-persisted scheduler registry replacing hardcoded cron expressions, a new `queue` module exposing admin REST endpoints, built-in periodic jobs (nightly report, user lifecycle, maintenance cleanup), and a frontend admin dashboard for real-time queue monitoring and schedule management.

**User input focus**: modular queue, design-pattern `JobDispatcher` interface, adapters, connection management, settings, retry, timeout, errors — all unified so any module can use the queue via one consistent pattern.

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 20 LTS

**Primary Dependencies (Backend)**:
- `bullmq` ^5.8.0 (already installed) — production queue backend
- `@bull-board/express` + `@bull-board/bullmq` — queue visualization middleware (mounted at `/admin/queues/board`)
- No new external libraries required for retry/timeout logic — BullMQ handles these natively

**Primary Dependencies (Frontend)**:
- `@tanstack/react-query` — queue stats polling (SSE or polling every 5s)
- `react-hook-form` + `zod` — scheduled job CRUD form
- `shadcn/ui` + Tailwind — existing component library

**Storage**:
- PostgreSQL 15+ (Prisma) — `tbl_scheduled_jobs`, `tbl_job_reports`
- Redis — BullMQ job storage, queue stats

**Testing**: Jest + Supertest (backend), Vitest + RTL (frontend)

**Target Platform**: Linux server (Docker Compose), existing deployment infrastructure

**Project Type**: Web application (modular monolith — new `queue` module is self-contained)

**Performance Goals**:
- Queue stat API: p95 < 200ms (Redis reads)
- Lifecycle job: process 10,000 users in < 5 minutes (batch size 100, async DB queries)
- Report job: complete within 2 minutes for typical data volumes

**Constraints**:
- Zero changes to existing modules for infrastructure additions — all job handlers in `[module].jobs.ts` stay unchanged
- Queue module must not import from business modules (no reverse dependency)
- BullMQ deduplication handles multi-instance safety for cron jobs (no additional Redis locks needed)

**Scale/Scope**:
- Queues: 5 named queues (`mail`, `notification`, `low`, `event-calendar`, `lifecycle`)
- Scheduled jobs: ~5 built-in (configurable at runtime)
- Report retention: 90 days (configurable via Dynamic Settings)

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|-----------|-------|--------|
| **P2 — Modular Monolith** | New `src/modules/queue/` module is self-contained; no business module imports queue module | ✅ PASS |
| **P3 — Layered Architecture** | Queue module follows Controller → Service → (no Repository needed for BullMQ) | ✅ PASS |
| **P6 — Singleton Pattern** | BullMQ Queue instances created once in adapter; not recreated per-request | ✅ PASS |
| **P7 — Cross-Module Comms** | Queue module exposes public API via `index.ts`; other modules import `jobDispatcher` from `@common/queue` | ✅ PASS |
| **P9 — DB Standards** | New tables: `tbl_scheduled_jobs`, `tbl_job_reports` with `id`, `created_at`, `updated_at`, `created_by`, `updated_by` | ✅ PASS |
| **P10 — Migration** | Prisma migration created for new tables; no manual SQL | ✅ PASS |
| **P11 — Seeder** | New permissions seeded in `01_permissions.ts`; scheduled jobs seeded in new `09_queue.ts` | ✅ PASS |
| **P12 — REST API** | New routes under `/api/v1/admin/queues` and `/api/v1/admin/scheduled-jobs` | ✅ PASS |
| **P16.1 — i18n** | All frontend strings use `t('ui.queue.*')` keys; new keys added to all locale files | ✅ PASS |
| **P17 — Testing** | Unit tests for queue service; integration tests for queue API routes | ✅ PASS |
| **P18 — RBAC** | `queue.read`, `queue.manage` permissions guard all admin endpoints | ✅ PASS |
| **P21 — Scaffolding** | `./scripts/scaffold/module.sh queue` run first for module boilerplate | ✅ PASS |
| **P28 — Resilience** | BullMQ retry + exponential backoff per job; DLQ via `removeOnFail: false` | ✅ PASS |
| **P29 — Queue Rules** | All 8 Job Design Rules applied: idempotent, serializable payload, retry strategy, DLQ, timeout, priority, naming, cron registry | ✅ PASS |
| **P30 — Config Strategy** | Cron expressions in `tbl_settings` (dynamic, admin-editable); `QUEUE_DRIVER` in `.env` (infra); job retry counts in code constants | ✅ PASS |

**Violations requiring justification**: None

---

## Project Structure

### Documentation (this feature)

```text
specs/009-background-job-queue/
├── plan.md              ← This file
├── research.md          ← Phase 0: library choices, adapter design decisions
├── data-model.md        ← Phase 1: tbl_scheduled_jobs, tbl_job_reports
├── quickstart.md        ← Phase 1: how to test each scenario end-to-end
├── contracts/
│   └── api-additions.yaml   ← Phase 1: OpenAPI additions for queue admin endpoints
└── tasks.md             ← Phase 2 output (/speckit-tasks command)
```

### Source Code Layout

```text
backend/
├── src/
│   ├── common/
│   │   └── queue/
│   │       ├── dispatcher.ts           ← ENHANCE: add schedule(), introspection methods, timeout
│   │       ├── worker.ts               ← ENHANCE: pass timeout to Worker options
│   │       ├── index.ts                ← ENHANCE: re-export new types
│   │       ├── queue-registry.ts       ← NEW: typed queue name constants + default configs
│   │       └── adapters/
│   │           ├── bullmq.adapter.ts   ← ENHANCE: add schedule(), listQueues(), getStats(), getJob(),
│   │           │                              listJobs(), retryJob(), removeJob(), listSchedules()
│   │           └── memory.adapter.ts   ← ENHANCE: implement new interface methods for tests
│   ├── modules/
│   │   └── queue/                      ← NEW: admin module (scaffold first)
│   │       ├── queue.controller.ts     ← HTTP layer for queue admin
│   │       ├── queue.service.ts        ← Business logic (delegates to JobDispatcher + repo)
│   │       ├── queue.repository.ts     ← DB access for tbl_scheduled_jobs, tbl_job_reports
│   │       ├── queue.routes.ts         ← Express router + RBAC guards
│   │       ├── queue.schema.ts         ← Zod schemas for request validation
│   │       ├── queue.types.ts          ← Domain types (QueueStats, JobInfo, ScheduledJob, etc.)
│   │       └── index.ts                ← Public barrel (exports service functions for other modules)
│   ├── jobs/
│   │   ├── scheduler.ts               ← REFACTOR: replace hardcoded cron with registry loader
│   │   ├── scheduler-registry.ts      ← NEW: SchedulerRegistry class (load from DB, upsert on change)
│   │   └── handlers/
│   │       ├── nightly-report.handler.ts   ← NEW: report aggregation logic
│   │       ├── user-lifecycle.handler.ts   ← NEW: activate/deactivate users
│   │       └── maintenance.handler.ts      ← NEW: cleanup expired data
│   └── config/
│       └── env.config.ts              ← No change (QUEUE_DRIVER already exists)
├── prisma/
│   ├── schema.prisma                  ← ADD: ScheduledJob, JobReport models
│   ├── migrations/
│   │   └── 20260702000000_add_queue_tables/ ← NEW migration
│   └── seeds/
│       └── 09_queue.ts                ← NEW: seed permissions + default scheduled jobs

frontend/
├── src/
│   ├── features/
│   │   ├── queue-management/          ← NEW: queue dashboard feature
│   │   │   ├── ui/
│   │   │   │   ├── QueueList.tsx
│   │   │   │   ├── JobList.tsx
│   │   │   │   └── JobDetailDrawer.tsx
│   │   │   ├── model/
│   │   │   │   ├── useQueueStats.ts
│   │   │   │   └── useJobList.ts
│   │   │   ├── api/
│   │   │   │   └── queue.api.ts
│   │   │   └── index.ts
│   │   └── scheduled-jobs/            ← NEW: scheduler management feature
│   │       ├── ui/
│   │       │   ├── ScheduledJobList.tsx
│   │       │   └── ScheduledJobForm.tsx
│   │       ├── model/
│   │       │   └── useScheduledJobs.ts
│   │       ├── api/
│   │       │   └── scheduled-jobs.api.ts
│   │       └── index.ts
│   ├── entities/
│   │   └── queue/                     ← NEW: queue entity types
│   │       ├── index.ts
│   │       └── types.ts
│   ├── pages/
│   │   ├── QueueDashboardPage.tsx     ← NEW: /admin/queues
│   │   ├── QueueDetailPage.tsx        ← NEW: /admin/queues/:queueName
│   │   └── ScheduledJobsPage.tsx      ← NEW: /admin/scheduled-jobs
│   └── shared/
│       └── i18n/
│           └── locales/               ← ADD ui.queue.* keys to en.json, vi.json, fr.json
```

---

## Implementation Phases

### Phase 1 — Enhanced Queue Infrastructure (Core Design Pattern)

**Goal**: Complete the `JobDispatcher` abstraction with full retry/timeout/error-handling config so any module can use the queue via one unified pattern. This is the foundation for all subsequent phases.

**Scaffold command**:
```bash
# No scaffold needed for common/ — enhance existing files
./scripts/scaffold/module.sh queue   # scaffold admin queue module
```

#### 1.1 — Enhanced JobDispatcher Interface (`common/queue/dispatcher.ts`)

Extend the existing interface with:

```ts
// New EnqueueOptions fields
export interface EnqueueOptions {
  priority?: JobPriority;
  delay?: number;       // ms before job becomes active
  attempts?: number;    // max retry attempts (default: 3)
  backoff?: BackoffConfig;
  timeout?: number;     // ms execution timeout (default: 30_000)
  jobId?: string;       // deduplication key
  removeOnComplete?: number | boolean; // keep N completed jobs (default: 100)
  removeOnFail?: number | boolean;     // false = keep all (DLQ behavior, default)
}

export interface BackoffConfig {
  type: 'exponential' | 'fixed';
  delay: number; // base delay ms
}

// Introspection types
export interface QueueStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: boolean;
}

export interface JobInfo {
  id: string;
  name: string;
  queue: string;
  state: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed';
  data: unknown;
  progress: number;
  attemptsMade: number;
  maxAttempts: number;
  failedReason?: string;
  stacktrace?: string[];
  createdAt: number;
  processedAt?: number;
  finishedAt?: number;
  returnValue?: unknown;
}

export interface ScheduleInfo {
  schedulerId: string;
  pattern: string;
  queueName: string;
  jobName: string;
  nextRun?: Date;
}

// Extended dispatcher interface
export interface JobDispatcher {
  // One-time jobs
  enqueue<T>(queueName: string, jobName: string, data: T, options?: EnqueueOptions): Promise<string>;
  enqueueDelayed<T>(queueName: string, jobName: string, data: T, delayMs: number, options?: Omit<EnqueueOptions, 'delay'>): Promise<string>;

  // Scheduled recurring jobs
  upsertSchedule(schedulerId: string, cron: string, queueName: string, jobName: string, data?: unknown): Promise<void>;
  removeSchedule(schedulerId: string, queueName: string): Promise<void>;

  // Queue introspection (admin operations)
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

#### 1.2 — Queue Registry (`common/queue/queue-registry.ts`)

Centralized registry of all queue names and their default configs. Replaces scattered string literals:

```ts
export const QUEUES = {
  MAIL: 'mail',
  NOTIFICATION: 'notification',
  LOW: 'low',
  EVENT_CALENDAR: 'event-calendar',
  LIFECYCLE: 'lifecycle',
} as const;

export type QueueName = typeof QUEUES[keyof typeof QUEUES];

export const QUEUE_DEFAULT_CONFIGS: Record<QueueName, QueueDefaultConfig> = {
  [QUEUES.MAIL]: {
    attempts: 5,
    timeout: 30_000,      // 30s — SMTP calls
    backoff: { type: 'exponential', delay: 2_000 },
    removeOnComplete: 200,
    removeOnFail: false,  // DLQ: keep all failures
    concurrency: 10,
  },
  [QUEUES.NOTIFICATION]: {
    attempts: 3,
    timeout: 10_000,
    backoff: { type: 'exponential', delay: 1_000 },
    removeOnComplete: 500,
    removeOnFail: false,
    concurrency: 20,
  },
  [QUEUES.LOW]: {
    attempts: 3,
    timeout: 300_000,     // 5min — file exports, reports
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: 50,
    removeOnFail: false,
    concurrency: 2,
  },
  [QUEUES.EVENT_CALENDAR]: {
    attempts: 3,
    timeout: 60_000,
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: 50,
    removeOnFail: false,
    concurrency: 1,
  },
  [QUEUES.LIFECYCLE]: {
    attempts: 1,          // lifecycle jobs are not retried automatically (admin-triggered retry)
    timeout: 300_000,     // 5min — batch user processing
    backoff: { type: 'fixed', delay: 0 },
    removeOnComplete: 30,
    removeOnFail: false,
    concurrency: 1,
  },
} as const;
```

#### 1.3 — Enhanced BullMQ Adapter (`common/queue/adapters/bullmq.adapter.ts`)

Implement all new `JobDispatcher` methods using BullMQ v5 APIs:

- `enqueue()` — apply per-job options merged with queue defaults from `QUEUE_DEFAULT_CONFIGS`
- `upsertSchedule()` / `removeSchedule()` — wrap `queue.upsertJobScheduler()` / `queue.removeJobScheduler()`
- `getQueueStats()` — use `queue.getJobCounts()` + `queue.isPaused()`
- `listAllQueues()` — return keys from the internal queues Map
- `listJobs()` — use `queue.getJobs([state], offset, limit)`
- `getJob()` — use `queue.getJob(jobId)` + map to `JobInfo`
- `retryJob()` — `job.retry()`
- `removeJob()` — `job.remove()`
- `drainQueue()` — `queue.drain()`
- `listSchedules()` — `queue.getJobSchedulers()`

**Error handling pattern** (apply consistently):
```ts
// All adapter methods wrap BullMQ calls with structured logging
try {
  return await bullmqOperation();
} catch (err) {
  logger.error({ queueName, jobId, operation: 'retryJob', error: err.message }, 'Queue operation failed');
  throw new QueueOperationException(`Failed to retry job ${jobId}: ${err.message}`);
}
```

#### 1.4 — Enhanced Memory Adapter (`common/queue/adapters/memory.adapter.ts`)

Implement all new interface methods with in-memory stubs suitable for unit tests:
- `getQueueStats()` — count from in-memory job store
- `listJobs()` — filter/paginate from in-memory store
- `retryJob()`, `removeJob()` — manipulate in-memory store
- `upsertSchedule()` / `removeSchedule()` — store in-memory, no actual scheduling
- `drainQueue()` — clear in-memory queue

#### 1.5 — Worker Timeout Support (`common/queue/worker.ts`)

Pass `timeout` from queue config to BullMQ Worker options:

```ts
export function createWorker(queueName: QueueName, processor: JobProcessor): Worker {
  const config = QUEUE_DEFAULT_CONFIGS[queueName];
  const worker = new Worker(queueName, processor, {
    connection: createBullMQConnection(),
    concurrency: config.concurrency,
    lockDuration: config.timeout * 2, // heartbeat window > job timeout
  });
  // ...
}
```

Individual job timeouts are enforced by setting `timeout` in job options during enqueue.

---

### Phase 2 — Scheduler Registry (DB-Persisted, Runtime-Configurable)

**Goal**: Replace the hardcoded cron in `jobs/scheduler.ts` with a DB-persisted registry that admins can modify at runtime.

#### 2.1 — Database Migration

New table `tbl_scheduled_jobs`:
- Stores cron expression, enabled flag, last/next run timestamps
- See `data-model.md` for full schema

#### 2.2 — SchedulerRegistry Class (`jobs/scheduler-registry.ts`)

```ts
export class SchedulerRegistry {
  // Load all enabled schedules from DB, call bullmqDispatcher.upsertSchedule() for each
  async loadFromDatabase(): Promise<void>

  // Called by API when admin saves cron change
  async updateSchedule(id: string, cron: string): Promise<void>

  // Called by API when admin toggles enabled/disabled
  async toggleSchedule(id: string, enabled: boolean): Promise<void>

  // Called by API "Run Now" button
  async triggerNow(id: string): Promise<void>

  // Update last_run_at after each job execution
  async recordRun(schedulerId: string, success: boolean, error?: string): Promise<void>
}
```

#### 2.3 — Refactor `jobs/scheduler.ts`

Replaces the current hardcoded `registerEventCalendarScheduler()` with:
```ts
import { schedulerRegistry } from './scheduler-registry';

export async function registerAllSchedulers(): Promise<void> {
  await schedulerRegistry.loadFromDatabase();
  logger.info('All scheduled jobs loaded from database registry');
}
```

Workers for each scheduled queue are still registered at startup (handlers don't change).

#### 2.4 — Built-in Scheduled Job Handlers (`jobs/handlers/`)

**Nightly Report Handler** (`nightly-report.handler.ts`):
1. Query: active user count, new users today, events in next 7 days, failed job counts
2. Persist `JobReport` record in `tbl_job_reports`
3. If recipients configured in Settings, enqueue mail job with report summary
4. On success, call `schedulerRegistry.recordRun()`

**User Lifecycle Handler** (`user-lifecycle.handler.ts`):
1. Load rules from Settings: `queue.lifecycle.verification_grace_days`, `queue.lifecycle.inactivity_threshold_days`
2. Batch-query users (100 per page) not meeting criteria
3. For each batch: update status in DB, enqueue notification job
4. Log count of activated/deactivated users
5. Idempotent: check current status before applying change

**Maintenance Handler** (`maintenance.handler.ts`):
1. Delete temp files older than TTL (replaces `setInterval` in `server.ts`)
2. Soft-delete audit logs past retention window (from Settings: `queue.maintenance.audit_log_retention_days`)
3. Clean up revoked/expired refresh tokens
4. Log row counts deleted per cleanup type

#### 2.5 — Seeder: Default Scheduled Jobs (`prisma/seeds/09_queue.ts`)

Seed 5 default scheduled jobs:
```ts
const defaultSchedules = [
  { name: 'nightly-report', cron: '0 2 * * *', queueName: 'low', jobName: 'report.generate-nightly', enabled: true },
  { name: 'user-lifecycle', cron: '0 3 * * *', queueName: 'lifecycle', jobName: 'lifecycle.evaluate-users', enabled: true },
  { name: 'maintenance-cleanup', cron: '0 4 * * *', queueName: 'low', jobName: 'maintenance.cleanup-expired', enabled: true },
  { name: 'event-notifications', cron: '0 0 * * *', queueName: 'event-calendar', jobName: 'event-calendar.process-notifications', enabled: true },
  { name: 'dlq-alert', cron: '0 */6 * * *', queueName: 'low', jobName: 'maintenance.alert-dlq', enabled: true },
];
// upsert each
```

---

### Phase 3 — Queue Admin Module (Backend REST API)

**Goal**: Expose all queue management operations via authenticated REST endpoints, protected by RBAC.

#### 3.1 — RBAC Permissions (seed in `01_permissions.ts`)

```ts
{ code: 'queue.read', module: 'queue', description: 'View queue stats and job details' },
{ code: 'queue.manage', module: 'queue', description: 'Retry, drain, update schedules, trigger jobs' },
```

Both permissions assigned to `SUPER_ADMIN` and `ADMIN` roles.

#### 3.2 — Queue Module Files

**`queue.types.ts`**: Import and re-export `QueueStats`, `JobInfo`, `ScheduleInfo` from `@common/queue`. Add domain-specific types:
```ts
export interface ScheduledJobRecord {
  id: string;
  name: string;
  cronExpression: string;
  queueName: string;
  jobName: string;
  enabled: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  lastRunSuccess: boolean | null;
  lastRunError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateScheduledJobDto {
  cronExpression?: string;
  enabled?: boolean;
}
```

**`queue.schema.ts`**: Zod schemas for request validation:
```ts
export const listJobsQuerySchema = z.object({
  state: z.enum(['waiting', 'active', 'completed', 'failed', 'delayed']).default('failed'),
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateScheduledJobSchema = z.object({
  cronExpression: z.string().regex(/^(\S+\s){4}\S+$/, 'Invalid cron expression').optional(),
  enabled: z.boolean().optional(),
}).refine(data => data.cronExpression !== undefined || data.enabled !== undefined, {
  message: 'At least one field required',
});
```

**`queue.service.ts`**: Delegates to `jobDispatcher` and `queueRepository`:
- `getOverview()` — fetch all queue stats in parallel
- `getQueueJobs(queueName, state, page, size)` — paginated job list
- `getJob(queueName, jobId)` — single job
- `retryJob(queueName, jobId)` — retry
- `removeJob(queueName, jobId)` — remove
- `drainQueue(queueName)` — drain
- `listScheduledJobs()` — from DB
- `getScheduledJob(id)` — from DB
- `updateScheduledJob(id, dto)` — update DB + call schedulerRegistry
- `triggerScheduledJob(id)` — call schedulerRegistry.triggerNow()
- `listReports(page, size)` — from DB
- `getReport(id)` — from DB

**`queue.repository.ts`**: Prisma operations for `tbl_scheduled_jobs` and `tbl_job_reports`.

**`queue.controller.ts`**: Thin HTTP layer — parse request, call service, format response.

**`queue.routes.ts`**: All routes with RBAC guards.

#### 3.3 — REST Endpoints

See `contracts/api-additions.yaml` for full OpenAPI spec.

```
# Queue stats
GET    /api/v1/admin/queues
GET    /api/v1/admin/queues/:queueName
GET    /api/v1/admin/queues/:queueName/jobs
GET    /api/v1/admin/queues/:queueName/jobs/:jobId
POST   /api/v1/admin/queues/:queueName/jobs/:jobId/retry
DELETE /api/v1/admin/queues/:queueName/jobs/:jobId
DELETE /api/v1/admin/queues/:queueName   (drain — requires queue.manage)

# Scheduled jobs
GET    /api/v1/admin/scheduled-jobs
GET    /api/v1/admin/scheduled-jobs/:id
PATCH  /api/v1/admin/scheduled-jobs/:id
POST   /api/v1/admin/scheduled-jobs/:id/trigger

# Reports
GET    /api/v1/admin/reports
GET    /api/v1/admin/reports/:id
```

#### 3.4 — Wire-up in `app.ts`

```ts
import { queueRouter } from './modules/queue/queue.routes';
app.use('/api/v1/admin/queues', requireAuth, queueRouter); // sub-routes apply per-permission
app.use('/api/v1/admin/scheduled-jobs', requireAuth, queueRouter);
app.use('/api/v1/admin/reports', requireAuth, queueRouter);
```

---

### Phase 4 — Frontend Admin UI

**Goal**: React pages for queue monitoring and schedule management, wired into the existing admin sidebar.

#### 4.1 — Entity Types (`entities/queue/types.ts`)

Mirror backend `QueueStats`, `JobInfo`, `ScheduledJobRecord` with proper TS types for frontend consumption.

#### 4.2 — API Client (`features/queue-management/api/queue.api.ts`)

```ts
export const queueApi = {
  getOverview: () => apiClient.get<ApiResponse<QueueStats[]>>('/api/v1/admin/queues'),
  getQueueJobs: (queueName, params) => apiClient.get(`/api/v1/admin/queues/${queueName}/jobs`, { params }),
  retryJob: (queueName, jobId) => apiClient.post(`/api/v1/admin/queues/${queueName}/jobs/${jobId}/retry`),
  removeJob: (queueName, jobId) => apiClient.delete(`/api/v1/admin/queues/${queueName}/jobs/${jobId}`),
  drainQueue: (queueName) => apiClient.delete(`/api/v1/admin/queues/${queueName}`),
};
```

#### 4.3 — TanStack Query Hooks

`useQueueStats` — polls every 5s with `refetchInterval: 5000`
`useJobList(queueName, state, page)` — paginated list

#### 4.4 — UI Components

**`QueueDashboardPage.tsx`** (`/admin/queues`):
- Grid of `QueueStatCard` components (one per queue)
- Each card shows: name, waiting/active/failed counts, colored badge
- Click a card → `QueueDetailPage`

**`QueueDetailPage.tsx`** (`/admin/queues/:queueName`):
- Tab bar: Waiting | Active | Failed | Completed | Delayed
- `JobList` table with columns: job name, created at, attempts, status
- Click row → `JobDetailDrawer` (right-side panel)
- `JobDetailDrawer`: shows payload, error, stack trace, Retry button, Remove button

**`ScheduledJobsPage.tsx`** (`/admin/scheduled-jobs`):
- Table: name, cron, next run, last run, status (enabled/disabled)
- Inline toggle for enabled/disabled
- Click "Edit" → `ScheduledJobForm` dialog for cron expression update
- "Run Now" button → POST trigger endpoint

#### 4.5 — i18n Keys

Add to all 3 locale files (`en.json`, `vi.json`, `fr.json`):
```json
"ui": {
  "queue": {
    "dashboard": {
      "title": "Queue Dashboard",
      "subtitle": "Monitor background job processing",
      "queues": "Queues",
      "refresh": "Refresh"
    },
    "stats": {
      "waiting": "Waiting",
      "active": "Active",
      "completed": "Completed",
      "failed": "Failed",
      "delayed": "Delayed"
    },
    "job": {
      "retry": "Retry",
      "remove": "Remove",
      "retrySuccess": "Job re-queued",
      "removeSuccess": "Job removed",
      "payload": "Payload",
      "error": "Error",
      "stackTrace": "Stack Trace",
      "attempts": "Attempts",
      "createdAt": "Created",
      "processedAt": "Processed"
    },
    "scheduled": {
      "title": "Scheduled Jobs",
      "subtitle": "Manage recurring background tasks",
      "cronExpression": "Cron Expression",
      "nextRun": "Next Run",
      "lastRun": "Last Run",
      "enabled": "Enabled",
      "disabled": "Disabled",
      "runNow": "Run Now",
      "editSchedule": "Edit Schedule",
      "saveSchedule": "Save Schedule",
      "toggleSuccess": "Schedule updated",
      "triggerSuccess": "Job triggered"
    },
    "drain": {
      "button": "Drain Queue",
      "confirm": "Are you sure? This will remove all waiting jobs.",
      "success": "Queue drained"
    }
  }
}
```

#### 4.6 — Sidebar Navigation

Add entries to the admin sidebar (existing `AppShell` widget):
- Queue Monitor → `/admin/queues`
- Scheduled Jobs → `/admin/scheduled-jobs`

---

### Phase 5 — Testing

**Backend tests** (location: `backend/tests/`):

1. **Unit: `queue.service.test.ts`**
   - Mock `jobDispatcher` and `queueRepository`
   - Test `retryJob`, `drainQueue` delegate correctly
   - Test `updateScheduledJob` validates cron, calls registry
   - Test `triggerScheduledJob` calls `schedulerRegistry.triggerNow()`

2. **Unit: `nightly-report.handler.test.ts`**
   - Mock DB queries + `jobDispatcher`
   - Assert report record is created with correct counts
   - Assert mail job enqueued when recipients configured

3. **Unit: `user-lifecycle.handler.test.ts`**
   - Create mock users in failing/passing states
   - Assert only non-compliant users get status updated
   - Assert notification job enqueued for each changed user
   - Assert idempotency: running twice makes no additional changes

4. **Integration: `queue.routes.test.ts`**
   - Use Supertest against real Express app (QUEUE_DRIVER=memory)
   - `GET /api/v1/admin/queues` — requires `queue.read` → 403 without, 200 with
   - `POST /api/v1/admin/queues/:queueName/jobs/:jobId/retry` — requires `queue.manage`
   - `PATCH /api/v1/admin/scheduled-jobs/:id` — invalid cron → 400
   - `POST /api/v1/admin/scheduled-jobs/:id/trigger` — success → 200

**Frontend tests** (location: `frontend/src/`):

1. **Unit: `useQueueStats.test.ts`** — mock API, verify polling behavior
2. **Unit: `ScheduledJobForm.test.tsx`** — invalid cron shows error message
3. **Unit: `QueueList.test.tsx`** — renders stat cards from mock data

**Coverage requirement**: 80%+ on new service files.

---

## Complexity Tracking

No constitution violations. No added complexity beyond what is required by the feature.

---

## Scaffold Commands (Run in order)

```bash
# 1. Scaffold the new queue admin module
cd backend && bash ../scripts/scaffold/module.sh queue

# 2. Create Prisma migration
cd backend && npx prisma migrate dev --name add_queue_tables

# 3. Create seeder
cd backend && bash ../scripts/scaffold/seeder.sh 09_queue

# 4. Build (verify no TypeScript errors after changes)
cd backend && npm run build

# 5. Run tests
cd backend && npm test -- --testPathPattern=queue
cd frontend && npm test -- queue
```

---

## Design Pattern Reference: How to Add a New Queued Job

Any developer adding a new background job to the system MUST follow this 3-step pattern:

**Step 1**: Define the job handler in `[module].jobs.ts`:
```ts
// modules/[module]/[module].jobs.ts
import { Job } from 'bullmq';
import { QUEUES } from '@common/queue/queue-registry';

export const MY_JOB_NAME = '[module].my-job-name'; // Rule 7: naming convention

export async function myJobHandler(job: Job): Promise<void> {
  const { entityId } = job.data as { entityId: string }; // Rule 2: only IDs in payload
  const entity = await repository.findById(entityId);    // fresh data from DB
  if (!entity) return;                                    // Rule 1: idempotent — skip if gone
  await doWork(entity);
}
```

**Step 2**: Register the worker at startup in `server.ts`:
```ts
createWorker(QUEUES.LOW, async (job) => {
  if (job.name === MY_JOB_NAME) await myJobHandler(job);
});
```

**Step 3**: Enqueue from any service (via the singleton dispatcher):
```ts
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { MY_JOB_NAME } from '../[module]/[module].jobs';

await jobDispatcher.enqueue(QUEUES.LOW, MY_JOB_NAME, { entityId: entity.id }, {
  priority: 'low',
  timeout: 60_000,
  attempts: 3,
});
```

For scheduled (recurring) jobs:
```ts
await jobDispatcher.upsertSchedule(
  'unique-scheduler-id',
  '0 2 * * *',     // cron
  QUEUES.LOW,
  'report.generate-nightly',
  {},
);
```
