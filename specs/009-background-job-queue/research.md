# Research: Background Job Queue Manager

**Date**: 2026-07-02 | **Branch**: `009-background-job-queue`

---

## R01 — Existing Queue Infrastructure Audit

**Decision**: Extend the existing BullMQ setup rather than replace it.

**Findings**:
The project already has a functioning queue foundation:
- `bullmq` ^5.8.0 installed — BullMQ v5 is the latest major version with built-in `JobScheduler` API (replaces the deprecated `RepeatableJob` from v4). Already in use.
- `JobDispatcher` interface exists but is minimal: only `enqueue()` and `enqueueDelayed()`. Missing: timeout, backoff config, schedule management, introspection methods.
- `BullMQAdapter` and `MemoryAdapter` are functional but do not implement the full interface needed for admin operations.
- `createWorker()` factory exists but does not pass `lockDuration` or `timeout` to BullMQ Worker.
- `jobs/scheduler.ts` hardcodes the event-calendar cron in TypeScript — no admin control.
- Per-module job handlers (`mail.jobs.ts`, `auth.jobs.ts`, etc.) follow the correct pattern (handler functions, not inline lambdas).

**Rationale**: Building on the existing foundation avoids a breaking refactor, keeps the git diff minimal, and the existing patterns are already constitution-compliant.

**Alternatives considered**:
- Replacing BullMQ with Agenda.js — rejected: Agenda uses MongoDB, the project uses Redis. BullMQ is the right fit.
- Using a separate "queue service" microservice — rejected: over-engineering for current scale; modular monolith approach is the correct constitution-compliant pattern.

---

## R02 — BullMQ v5 Scheduler API

**Decision**: Use `queue.upsertJobScheduler()` / `queue.removeJobScheduler()` / `queue.getJobSchedulers()` from BullMQ v5 for all recurring jobs.

**Findings**:
BullMQ v5 replaced the v4 `Queue.add({ repeat: { pattern: ... } })` API with a dedicated `JobScheduler` API:
```ts
await queue.upsertJobScheduler(
  'scheduler-id',           // unique ID — idempotent
  { pattern: '0 0 * * *' }, // cron or { every: ms }
  { name: 'job-name', data: {} }
);
```
- `upsertJobScheduler` is idempotent: safe to call on every server restart.
- BullMQ stores scheduler state in Redis, ensuring deduplication across instances.
- `queue.getJobSchedulers()` lists all registered schedulers for a queue.
- `queue.removeJobScheduler(id)` cancels a scheduled job without affecting in-flight jobs.

**Rationale**: The existing `registerEventCalendarScheduler()` already uses this API correctly. The extension is to make it general-purpose via the `SchedulerRegistry` pattern.

**Alternatives considered**:
- `node-cron` in-process scheduler — rejected: loses BullMQ's Redis-backed deduplication (critical for horizontal scaling), loses retry/failure tracking, loses dashboard visibility.
- `@nestjs/schedule` — rejected: project uses Express, not NestJS.

---

## R03 — Admin Queue Dashboard UI

**Decision**: Use `@bull-board/express` + `@bull-board/bullmq` for the built-in UI, supplemented by custom REST endpoints for schedule management.

**Findings**:
- `@bull-board/express` provides a ready-made React-based queue visualization UI mountable as Express middleware at `/admin/queue-board`.
- It covers: real-time job stats, job payload viewer, retry/remove actions per job.
- It does NOT cover: scheduled job management (cron edit, enable/disable), report viewer, user lifecycle job controls.
- The custom React admin UI (built in Phase 4) covers the missing use cases.

**Decision**: Mount Bull Board for deep job inspection; build custom pages for schedule management. These are complementary, not redundant.

**Installation** (to be added in tasks):
```bash
npm install @bull-board/express @bull-board/bullmq
```

**Integration point** (`app.ts`):
```ts
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/bullmq';
import { ExpressAdapter } from '@bull-board/express';

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queue-board');

// Queues registered at startup when BullMQ adapter initializes
createBullBoard({
  queues: Object.values(QUEUES).map(name => new BullMQAdapter(getQueue(name))),
  serverAdapter,
});

app.use('/admin/queue-board', requireAuth, requirePermission('queue.read'), serverAdapter.getRouter());
```

**Alternatives considered**:
- Building the dashboard entirely from scratch — rejected: high effort for low value; Bull Board is battle-tested.
- `Taskforce.sh` cloud dashboard — rejected: external service, not self-hosted, unsuitable for this setup.

---

## R04 — Timeout Enforcement in BullMQ

**Decision**: Use BullMQ's native job `timeout` option (available since BullMQ v2) for per-job execution time limits.

**Findings**:
BullMQ `Worker` does NOT automatically kill a job that runs too long. Timeout must be set at the job level:
```ts
queue.add('my-job', data, { timeout: 30_000 }); // 30s
```
When a job exceeds its timeout, BullMQ marks it as failed with `TimeoutError` and applies the retry policy.

Additionally, `lockDuration` in `Worker` options sets the stale lock detection window. Best practice:
```ts
new Worker(queueName, processor, {
  lockDuration: timeout * 2, // heartbeat window is 2× the expected max job time
  lockRenewTime: timeout / 2, // renew lock at halfway point
});
```

**Rationale**: This is the correct BullMQ pattern. Applying `timeout` at enqueue time means the config travels with the job payload and is enforced by the BullMQ Worker.

**Per-queue timeout defaults** (see `queue-registry.ts`):
- `mail`: 30s — SMTP calls
- `notification`: 10s — in-app dispatch
- `low`: 5min — exports, reports
- `lifecycle`: 5min — batch user processing
- `event-calendar`: 1min — notification scans

---

## R05 — Retry Strategy (Which Errors to Retry)

**Decision**: Use BullMQ's `shouldRetry` concept: throw errors for transient failures; return early for logic failures.

**Findings**:
BullMQ retries a job whenever the processor throws an error (up to `attempts` count). The convention is:
- **Throw**: transient errors (SMTP 503, network timeout, DB connection lost)
- **Return without throwing**: logic errors (user not found, job payload invalid, business rule violation)

```ts
export async function sendMailHandler(job: Job): Promise<void> {
  const { userId } = job.data;
  const user = await userRepo.findById(userId);
  if (!user) return; // ✅ user deleted — idempotent skip, no retry
  
  try {
    await smtp.send({ to: user.email, ... });
  } catch (err) {
    if (err.code === 'ECONNREFUSED') throw err; // ✅ transient — BullMQ retries
    logger.error({ jobId: job.id, err }, 'Permanent mail failure');
    return; // ✅ permanent error — don't retry
  }
}
```

**Dead Letter Queue**: `removeOnFail: false` keeps failed jobs in BullMQ's "failed" state indefinitely. The queue dashboard (Bull Board / custom UI) exposes these for manual review. This IS the DLQ per P29 Rule 4.

---

## R06 — Horizontal Scaling Safety (One Job Per Scheduled Interval)

**Decision**: Rely on BullMQ's built-in `JobScheduler` deduplication — no additional Redis locks needed.

**Findings**:
BullMQ `upsertJobScheduler` stores the next scheduled job in Redis with a unique key derived from the `schedulerId`. When the same `schedulerId` is upserted by multiple server instances:
- Only one instance creates the job (Redis atomic operations ensure this)
- The next job is created only after the current one fires
- Staggered startup (e.g., 3 replicas starting within 10s) still results in exactly one job per scheduled time

**Evidence**: BullMQ documentation confirms: "The scheduler is safe to use in distributed environments. The job will only be scheduled once regardless of how many instances you have."

**Rationale**: This is the correct architecture for the current scale. For > 10 instances or Kafka-level throughput, a dedicated lock manager (Redlock) would be needed, but that is premature optimization.

---

## R07 — Settings Integration for Job Configuration

**Decision**: Store configurable job parameters in `tbl_settings` (Dynamic Settings module, P19.4) using `queue.*` key prefix.

**Settings keys** to seed in `05_settings.ts`:
```
queue.lifecycle.verification_grace_days     = 7     (days to verify email before deactivation)
queue.lifecycle.inactivity_threshold_days   = 180   (days without login before deactivation)
queue.maintenance.audit_log_retention_days  = 90    (audit logs older than this are purged)
queue.maintenance.temp_file_ttl_seconds     = 3600  (temp export file lifetime)
queue.report.recipients                     = []    (email list for nightly reports)
queue.report.retention_days                 = 90    (how long to keep report records)
```

**Rationale**: These are business rules that admins may change (e.g., extend grace period for a campaign). They fit the "Dynamic Settings" category per P30.

---

## R08 — Cron Expression Validation

**Decision**: Use a regex for basic structural validation in Zod schema; document that semantic validation (e.g., valid day of week values) is BullMQ's responsibility at scheduling time.

**Pattern**: `^(\S+\s){4}\S+$` — validates 5-part cron format (min hour dom month dow).

**Frontend**: Add a helper that shows human-readable description of the cron expression. Use `cronstrue` package (lightweight, no deps) to convert `0 2 * * *` → "At 02:00 AM".

```bash
npm install cronstrue  # frontend only
```

---

---

## R09 — HANDLER_REGISTRY Pattern (Security — RCE Prevention)

**Decision**: Implement `HANDLER_REGISTRY` as a compile-time typed `Map<string, JobProcessor>` in `src/common/queue/handler-registry.ts`, populated at server startup via TypeScript imports.

**Problem**: FR-010 prohibits file upload for handlers and prohibits passing user-supplied strings to `require()`, `exec()`, or `eval()`. The "Create Scheduled Job" feature must let admins select handler keys without enabling RCE.

**Solution**:
```ts
// src/common/queue/handler-registry.ts
import type { Job } from 'bullmq';

export type JobProcessor = (job: Job) => Promise<void>;

const HANDLER_REGISTRY = new Map<string, JobProcessor>();

export function registerHandler(key: string, processor: JobProcessor): void {
  HANDLER_REGISTRY.set(key, processor);
}

export function getHandler(key: string): JobProcessor | undefined {
  return HANDLER_REGISTRY.get(key);
}

export function getRegisteredHandlerKeys(): string[] {
  return Array.from(HANDLER_REGISTRY.keys()).sort();
}

export function isValidHandlerKey(key: string): boolean {
  return HANDLER_REGISTRY.has(key);
}
```

Handlers registered at server startup (before routes are mounted):
```ts
// src/jobs/register-handlers.ts
import { registerHandler } from '@common/queue/handler-registry';
import { generateNightlyReport } from './handlers/nightly-report.handler';
import { evaluateUserLifecycle } from './handlers/user-lifecycle.handler';
import { runMaintenanceCleanup } from './handlers/maintenance.handler';
import { checkDlqAlert } from './handlers/dlq-alert.handler';
// ... other handlers

export function registerAllHandlers(): void {
  registerHandler('report.generate-nightly', generateNightlyReport);
  registerHandler('lifecycle.evaluate-users', evaluateUserLifecycle);
  registerHandler('maintenance.cleanup-expired', runMaintenanceCleanup);
  registerHandler('maintenance.alert-dlq', checkDlqAlert);
  registerHandler('event-calendar.process-notifications', processEventCalendarNotifications);
  // Add new handlers here — this is the only place
}
```

**Workers use the registry** — no more hard-coded `if (job.name === ...)` chains:
```ts
// src/server.ts — single worker per queue, all jobs routed via registry
createWorker(QUEUES.LOW, async (job) => {
  const handler = getHandler(job.name);
  if (!handler) {
    logger.warn({ jobName: job.name }, 'No handler registered — job skipped');
    return;
  }
  await handler(job);
});
```

**API validation**: On `POST /api/v1/admin/scheduled-jobs`, `queue.schema.ts` calls `isValidHandlerKey(dto.jobName)` — invalid → `throw new UnprocessableException({ validKeys: getRegisteredHandlerKeys() })`.

**Security guarantee**: User input never reaches `require()`, `eval()`, `exec()`, or `new Function()`. The registry is read-only at runtime — handlers are registered once, at boot, from TypeScript source.

---

## R10 — Cron Semantic Validation (Updated — S4 Remediation)

**Decision**: Replace regex-only validation with `cron-parser` library for full semantic validation.

**Problem**: R08 used `^(\S+\s){4}\S+$` which rejects non-5-part strings but passes semantically invalid values like `0 99 * * *` (hour 99) or `*/0 * * * *` (step of 0). These fail silently at BullMQ runtime.

**Solution**:
```ts
// In queue.schema.ts — semantic cron validation
import { parseExpression } from 'cron-parser';

const semanticCronValidator = (val: string) => {
  try {
    parseExpression(val);
    return true;
  } catch {
    return false;
  }
};

export const cronExpressionSchema = z.string()
  .refine(semanticCronValidator, {
    message: 'Invalid cron expression — out-of-range or invalid syntax',
  });
```

**Installation**: `cron-parser` is already in many Node.js ecosystems. Check if installed; add if not:
```bash
cd backend && npm install cron-parser
```

**Frontend**: `cronstrue` (already planned) handles display; `cron-parser` validation happens server-side only.

---

## R11 — JobExecutionLog Design

**Decision**: New `tbl_job_execution_logs` table, FK to `tbl_scheduled_jobs`, with 90-day TTL pruned by the maintenance job.

**Design**:
```prisma
model JobExecutionLog {
  id              String        @id @default(uuid()) @map("id")
  scheduledJobId  String        @map("scheduled_job_id")
  scheduledJob    ScheduledJob  @relation(fields: [scheduledJobId], references: [id], onDelete: Cascade)
  startedAt       DateTime      @map("started_at") @db.Timestamptz
  finishedAt      DateTime?     @map("finished_at") @db.Timestamptz
  durationMs      Int?          @map("duration_ms")
  success         Boolean       @map("success")
  errorMessage    String?       @map("error_message") @db.Text
  triggeredBy     String        @default("scheduled") @map("triggered_by") // "scheduled" | admin userId
  createdAt       DateTime      @default(now()) @map("created_at") @db.Timestamptz

  @@map("tbl_job_execution_logs")
  @@index([scheduledJobId, startedAt(sort: Desc)])
  @@index([startedAt])
}
```

**Write pattern** — handlers call `schedulerRegistry.recordRun()` which writes to this table (not the single `lastRunSuccess` column pattern):
```ts
// schedulerRegistry.recordRun is extended to write to tbl_job_execution_logs
await schedulerRegistry.recordRun('nightly-report', { success: true, durationMs: 1234 });
// Also updates tbl_scheduled_jobs.last_run_at, last_run_success, last_run_error (convenience cache)
```

---

## R12 — DLQ Alert Suppression

**Decision**: Store alert state in `tbl_settings` with key `queue.alert.state.<queueName>` = `{ alerted: true, alertedAt: ISO-string }`. Reset when failed count drops below threshold.

**Problem**: FR-030 requires alert suppression to prevent repeated alerts for the same incident.

**Pattern**:
```ts
// dlq-alert.handler.ts
async function checkDlqAlert(job: Job): Promise<void> {
  const threshold = await getSetting<number>('queue.alert.dlq_threshold') ?? 10;
  const recipients = await getSetting<string[]>('queue.alert.recipients') ?? [];

  for (const queueName of Object.values(QUEUES)) {
    const stats = await jobDispatcher.getQueueStats(queueName);
    const stateKey = `queue.alert.state.${queueName}`;
    const alreadyAlerted = (await getSetting<{ alerted: boolean }>(stateKey))?.alerted ?? false;

    if (stats.failed >= threshold && !alreadyAlerted) {
      if (recipients.length > 0) {
        await jobDispatcher.enqueue(QUEUES.NOTIFICATION, 'notification.dlq-alert', {
          queueName, failedCount: stats.failed, recipients,
        });
      }
      logger.warn({ queueName, failedCount: stats.failed }, 'DLQ threshold exceeded — alert sent');
      await settingService.set(stateKey, { alerted: true, alertedAt: new Date().toISOString() });
    } else if (stats.failed < threshold && alreadyAlerted) {
      // Queue recovered — reset suppression
      await settingService.set(stateKey, { alerted: false });
    }
  }
}
```

**New settings to seed**:
- `queue.alert.dlq_threshold`: `10` — number of failed jobs before alerting
- `queue.alert.recipients`: `[]` — email list
- `queue.alert.state.*`: managed at runtime, not seeded

---

## R13 — Module Barrel Export Additions Needed

**Decision**: Before the queue module can call cross-module operations, the target modules must expose service functions in their `index.ts`.

**Required additions** (one per module — these are the only cross-module calls job handlers make):

### auth/index.ts — add `revokeExpiredTokens`
```ts
// modules/auth/auth.service.ts — new function
export async function revokeExpiredTokens(): Promise<{ deletedCount: number }> {
  const now = new Date();
  const result = await authRepo.deleteExpiredAndRevokedTokens(now);
  return result;
}

// modules/auth/index.ts — add export
export { revokeExpiredTokens } from './auth.service';
```

### user/index.ts — add `deactivateUser`, `reactivateUser`
```ts
// modules/user/user.service.ts — new functions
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

// modules/user/index.ts — add exports
export { deactivateUser, reactivateUser } from './user.service';
```

### event-calendar/index.ts — add `getUpcomingEventsCount`
```ts
// modules/event-calendar/event-calendar.service.ts — new function
export async function getUpcomingEventsCount(daysAhead: number): Promise<number> {
  const now = new Date();
  const future = addDays(now, daysAhead);
  return eventCalendarRepo.countEventsInRange(now, future);
}

// modules/event-calendar/index.ts — add export
export { getUpcomingEventsCount } from './event-calendar.service';
```

**Why these are barrel exports (not events)**: These calls need a return value synchronously within the job handler. Per the constitution's decision tree (P7): "Module A needs a result from Module B to continue processing → use index.ts import."

---

## Resolution Summary

| ID | Question | Resolution |
|----|----------|------------|
| R01 | Replace or extend existing queue? | Extend — existing BullMQ foundation is solid |
| R02 | BullMQ scheduler API (v4 vs v5)? | Use v5 `upsertJobScheduler` — already in use |
| R03 | Admin dashboard: custom or third-party? | Both: Bull Board for SUPER_ADMIN + custom pages for all queue.read users |
| R04 | How to enforce job timeouts? | BullMQ native `timeout` job option |
| R05 | Which errors trigger retry? | Throw for transient; return early for logic errors |
| R06 | Multi-instance cron safety? | BullMQ deduplication is sufficient for current scale |
| R07 | Where to store job config (grace days, retention)? | Dynamic Settings (`tbl_settings`, `queue.*` prefix) |
| R08 | Cron expression validation? | **Updated**: semantic validation via `cron-parser` (was regex-only — insufficient) |
| R09 | Handler RCE prevention? | Compile-time `HANDLER_REGISTRY` map; admin selects by key; server validates against registry |
| R10 | Cron semantic validation library? | `cron-parser` — `parseExpression()` throws on invalid expressions |
| R11 | Execution history storage? | New `tbl_job_execution_logs` table; 90-day retention via maintenance job |
| R12 | DLQ alert suppression? | State stored in `tbl_settings` per queue; reset when failed count drops |
| R13 | Cross-module calls from handlers? | Add `revokeExpiredTokens` to auth barrel, `deactivateUser`/`reactivateUser` to user barrel, `getUpcomingEventsCount` to event-calendar barrel |
