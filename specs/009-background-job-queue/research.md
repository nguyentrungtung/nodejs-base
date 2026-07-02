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

## Resolution Summary

| ID | Question | Resolution |
|----|----------|------------|
| R01 | Replace or extend existing queue? | Extend — existing BullMQ foundation is solid |
| R02 | BullMQ scheduler API (v4 vs v5)? | Use v5 `upsertJobScheduler` — already in use |
| R03 | Admin dashboard: custom or third-party? | Both: Bull Board for job details + custom pages for schedule mgmt |
| R04 | How to enforce job timeouts? | BullMQ native `timeout` job option |
| R05 | Which errors trigger retry? | Throw for transient; return early for logic errors |
| R06 | Multi-instance cron safety? | BullMQ deduplication is sufficient for current scale |
| R07 | Where to store job config (grace days, retention)? | Dynamic Settings (`tbl_settings`, `queue.*` prefix) |
| R08 | Cron expression validation? | Structural regex in Zod; semantic validation by BullMQ |
