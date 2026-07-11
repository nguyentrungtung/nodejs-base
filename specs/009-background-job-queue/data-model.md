# Data Model: Background Job Queue Manager

**Date**: 2026-07-05 (v2) | **Branch**: `009-background-job-queue`

**v2 Changes**: Added `max_attempts` and `is_system` columns to `tbl_scheduled_jobs`. Added new `tbl_job_execution_logs` table. Updated validation rules to use `cron-parser` semantic validation instead of regex-only. Updated settings keys to include DLQ alert settings. Permissions updated to include `execution-logs` and handler keys endpoints.

---

## Overview

Three new database tables are introduced. All BullMQ job state (waiting, active, failed, etc.) lives in Redis and is accessed via the BullMQ API — these tables cover only the application-layer data that needs to persist beyond job execution.

---

## 1. ScheduledJob (`tbl_scheduled_jobs`)

Stores the configuration for each recurring scheduled job. This is the authoritative source for the cron registry — loaded on server startup, updated by admin actions at runtime.

### Prisma Schema

```prisma
model ScheduledJob {
  id             String    @id @default(uuid()) @map("id")
  name           String    @unique @map("name")         // e.g. "nightly-report"
  displayName    String    @map("display_name")         // e.g. "Nightly Report Generation"
  cronExpression String    @map("cron_expression")      // e.g. "0 2 * * *"
  queueName      String    @map("queue_name")           // must be a known QUEUES value
  jobName        String    @map("job_name")             // e.g. "report.generate-nightly" — validated against HANDLER_REGISTRY
  jobData        Json      @default("{}") @map("job_data") // static payload injected each run
  maxAttempts    Int       @default(3) @map("max_attempts")   // NEW v2: per-job retry count (1–10)
  enabled        Boolean   @default(true) @map("enabled")
  isSystem       Boolean   @default(false) @map("is_system")  // NEW v2: true = cannot be deleted via API
  description    String?   @map("description")
  lastRunAt      DateTime? @map("last_run_at") @db.Timestamptz
  lastRunSuccess Boolean?  @map("last_run_success")
  lastRunError   String?   @map("last_run_error")
  nextRunAt      DateTime? @map("next_run_at") @db.Timestamptz
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt      DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  createdBy      String?   @map("created_by")
  updatedBy      String?   @map("updated_by")
  executionLogs  JobExecutionLog[]   // NEW v2: relation to execution history

  @@map("tbl_scheduled_jobs")
  @@index([enabled])
  @@index([queueName])
  @@index([isSystem])
}
```

### Field Notes

| Field | Notes |
|-------|-------|
| `name` | Unique slug used as the BullMQ scheduler ID (e.g., `nightly-report`) |
| `displayName` | Human-readable label shown in admin UI |
| `cronExpression` | Standard 5-part cron (`min hr dom mon dow`). Semantically validated by `cron-parser` on create/update. |
| `queueName` | Must match a value in `QUEUES` constant. Not FK-enforced (queue names are code-defined). |
| `jobName` | Job handler identifier (e.g., `report.generate-nightly`). **Validated against `HANDLER_REGISTRY` on create/update** — invalid key rejected with 422. Follows P29 Rule 7 naming. |
| `jobData` | Static JSON injected as job payload each run. Keep minimal — handlers fetch fresh data from DB. |
| `maxAttempts` | *(NEW v2)* Per-job retry count passed as `attempts` to `jobDispatcher.enqueue()`. Overrides queue default. Range: 1–10. |
| `enabled` | When false, scheduler is removed from BullMQ on next registry sync. |
| `isSystem` | *(NEW v2)* `true` for the 5 built-in system jobs seeded in `09_queue.ts`. System jobs cannot be deleted via API (`DELETE` returns 422). Admin can still edit cron, maxAttempts, enabled, description. |
| `lastRunAt` / `lastRunSuccess` / `lastRunError` | Convenience cache updated by `schedulerRegistry.recordRun()`. Not the authoritative history — see `tbl_job_execution_logs`. |
| `nextRunAt` | Computed from cron + last run; updated after each run (approximate — BullMQ is authoritative). |
| `createdBy` / `updatedBy` | UUID of admin user who created/last-modified the record. |

### State Transitions

```
enabled=true, cronExpression=*    →  BullMQ scheduler ACTIVE
enabled=false                     →  BullMQ scheduler PAUSED (removeJobScheduler called)
enabled=true (after false)        →  BullMQ scheduler RE-REGISTERED (upsertJobScheduler called)
cronExpression changed (any)      →  BullMQ upsertJobScheduler called with new pattern
```

---

## 2. JobExecutionLog (`tbl_job_execution_logs`) — NEW v2

Stores per-run execution history for each scheduled job. Replaces the "last run only" pattern from v1. Supports querying the last N runs, viewing error messages for failed runs, and computing average durations.

### Prisma Schema

```prisma
model JobExecutionLog {
  id              String       @id @default(uuid()) @map("id")
  scheduledJobId  String       @map("scheduled_job_id")
  scheduledJob    ScheduledJob @relation(fields: [scheduledJobId], references: [id], onDelete: Cascade)
  startedAt       DateTime     @map("started_at") @db.Timestamptz
  finishedAt      DateTime?    @map("finished_at") @db.Timestamptz
  durationMs      Int?         @map("duration_ms")         // null if job still running or crashed
  success         Boolean      @map("success")
  errorMessage    String?      @map("error_message") @db.Text  // sanitized (stack trimmed to 10 lines, no abs paths)
  triggeredBy     String       @default("scheduled") @map("triggered_by")  // "scheduled" | admin userId
  createdAt       DateTime     @default(now()) @map("created_at") @db.Timestamptz

  @@map("tbl_job_execution_logs")
  @@index([scheduledJobId, startedAt(sort: Desc)])  // primary access pattern: per-job history newest-first
  @@index([startedAt])                               // pruning pass: delete where startedAt < cutoff
}
```

### Field Notes

| Field | Notes |
|-------|-------|
| `scheduledJobId` | Logical Link to `tbl_scheduled_jobs.id` (relationMode = "prisma"). Logs removed logically when job is deleted. |
| `startedAt` | Timestamp when the job handler began execution (set by `schedulerRegistry.recordRun()` before calling the handler). |
| `finishedAt` | Timestamp when the handler returned (success or error). `null` if the process crashed before the finally block. |
| `durationMs` | Derived: `finishedAt - startedAt` in ms. Null if `finishedAt` is null. |
| `success` | `true` if handler completed without throwing. `false` if it threw (error captured in `errorMessage`). |
| `errorMessage` | Sanitized error: first 10 lines of stack trace, absolute file paths replaced with `[path]`. Max 2000 chars. |
| `triggeredBy` | `"scheduled"` for automatic runs; UUID of admin who clicked "Run Now" for manual triggers. |

### Retention

Prune logs older than 90 days via `queue.maintenance.execution_log_retention_days` setting (default: 90). The maintenance job calls `schedulerRegistry.pruneExecutionLogs()` during its nightly run.

### Access Pattern

```ts
// list last 20 runs for a job (API: GET /api/v1/admin/scheduled-jobs/:id/execution-logs)
SELECT * FROM tbl_job_execution_logs
WHERE scheduled_job_id = $1
ORDER BY started_at DESC
LIMIT 20 OFFSET $2
-- Uses index: (scheduledJobId, startedAt DESC)
```

---

## 3. JobReport (`tbl_job_reports`)

Persists the output of the nightly report generation job. Each row represents one report run.

### Prisma Schema

```prisma
model JobReport {
  id           String   @id @default(uuid()) @map("id")
  reportType   String   @map("report_type")    // e.g. "nightly-summary"
  reportDate   DateTime @map("report_date") @db.Date  // the date the report covers
  payload      Json     @map("payload")         // aggregated metrics (JSON)
  fileUrl      String?  @map("file_url")        // optional downloadable file (CSV/PDF)
  emailSent    Boolean  @default(false) @map("email_sent")
  emailSentAt  DateTime? @map("email_sent_at") @db.Timestamptz
  generatedAt  DateTime @default(now()) @map("generated_at") @db.Timestamptz
  generatedBy  String   @map("generated_by")   // "scheduled" | admin userId
  error        String?  @map("error")           // set if generation partially failed
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt    DateTime @updatedAt @map("updated_at") @db.Timestamptz

  @@map("tbl_job_reports")
  @@index([reportType, reportDate])
  @@index([reportDate])
}
```

### Field Notes

| Field | Notes |
|-------|-------|
| `reportType` | Identifies the report kind. Currently: `nightly-summary`. Extensible. |
| `reportDate` | The calendar date the report covers (not the generation timestamp). Type: `@db.Date` (DATE only, no time). |
| `payload` | Structured JSON. For `nightly-summary`: `{ activeUsers, newUsers24h, eventsNext7Days, failedJobCount, uptimeSeconds }` |
| `fileUrl` | If a CSV/PDF is generated, stored via the File Storage module, URL saved here. Optional for v1. |
| `emailSent` | Whether the report was emailed to configured recipients. Updated after mail job completes. |
| `generatedBy` | `"scheduled"` for cron-triggered runs; admin `userId` for manual "Run Now" triggers. |
| `error` | Non-null if the report job completed with partial data (e.g., one aggregation query failed). |

### Payload Schema (nightly-summary)

```ts
interface NightlySummaryPayload {
  activeUsers: number;        // users with status='active'
  newUsers24h: number;        // users created in last 24h
  eventsNext7Days: number;    // events with start_date in next 7 calendar days
  failedJobCount: number;     // total failed jobs across all queues (snapshot at run time)
  maintenanceRuns: {
    tempFilesDeleted: number;
    auditLogsDeleted: number;
    expiredTokensDeleted: number;
  } | null;                   // null if maintenance job hasn't run yet for the day
  generatedDurationMs: number; // report generation time
}
```

---

## 4. Settings Additions (no new table — uses existing `tbl_settings`)

New rows seeded in `05_settings.ts` / `09_queue.ts`:

| Key | Type | Default | Group | Description |
|-----|------|---------|-------|-------------|
| `queue.lifecycle.verification_grace_days` | `number` | `7` | `queue` | Days after registration to verify email |
| `queue.lifecycle.inactivity_threshold_days` | `number` | `180` | `queue` | Days without login before deactivation |
| `queue.maintenance.audit_log_retention_days` | `number` | `90` | `queue` | Purge audit logs older than this |
| `queue.maintenance.temp_file_ttl_seconds` | `number` | `3600` | `queue` | Temp export file lifetime |
| `queue.report.recipients` | `json` (string[]) | `[]` | `queue` | Email addresses for nightly report delivery |
| `queue.report.retention_days` | `number` | `90` | `queue` | Days to keep report records |
| `queue.alert.dlq_threshold` | `number` | `10` | `queue` | *(NEW v2)* Failed job count per queue that triggers DLQ alert |
| `queue.alert.recipients` | `json` (string[]) | `[]` | `queue` | *(NEW v2)* Email addresses for DLQ failure alerts |
| `queue.maintenance.execution_log_retention_days` | `number` | `90` | `queue` | *(NEW v2)* Days to retain execution log rows |
| `queue.alert.state.<queueName>` | `json` | (runtime) | `queue` | *(NEW v2)* DLQ alert suppression state per queue — managed at runtime by dlq-alert handler. Not seeded. Format: `{ alerted: boolean, alertedAt: ISO8601 \| null }` |

---

## 5. Permissions Additions (no new table — seeded into existing `tbl_permissions`)

New permission rows to seed:

| Code | Module | Description |
|------|--------|-------------|
| `queue.read` | `queue` | View queue stats, job details, scheduled jobs, reports, execution history, handler keys |
| `queue.manage` | `queue` | Retry/remove jobs, drain queues, create/update/delete schedules, trigger jobs |

Assigned to roles: `SUPER_ADMIN` (all), `ADMIN` (all).

**Note**: Bull Board (`/admin/queue-board`) requires `SUPER_ADMIN` role (not just `queue.read`) because it exposes raw job payloads which may contain PII/tokens. See FR-024.

---

## 6. No Changes to Existing Tables

The following tables are read but not modified structurally:
- `tbl_users` — read by lifecycle job to check status/last_login
- `tbl_audit_logs` — read/deleted by maintenance job (soft-delete or hard-delete based on retention)
- `tbl_settings` — read by all job handlers for configuration; new rows seeded
- `tbl_permissions` / `tbl_role_permissions` — new permission rows seeded

---

## 7. Validation Rules (Zod — applied at route layer)

### CreateScheduledJobDto (NEW v2)
```ts
import { parseExpression } from 'cron-parser';

const semanticCronSchema = z.string().refine(
  (val) => { try { parseExpression(val); return true; } catch { return false; } },
  { message: 'Invalid cron expression — out-of-range field or invalid syntax' }
);

z.object({
  name: z.string().min(3).max(100).regex(/^[a-z0-9-]+$/, 'Use lowercase letters, digits, and hyphens only'),
  displayName: z.string().min(1).max(200),
  jobName: z.string().min(1),   // validated against HANDLER_REGISTRY in service layer → 422 if not registered
  queueName: z.enum(['mail', 'notification', 'low', 'event-calendar', 'lifecycle']),
  cronExpression: semanticCronSchema,
  maxAttempts: z.number().int().min(1).max(10).default(3),
  description: z.string().max(500).optional(),
  jobData: z.record(z.unknown()).default({}),
})
```

### UpdateScheduledJobDto (updated v2)
```ts
z.object({
  cronExpression: semanticCronSchema.optional(),  // semantic validation via cron-parser (not just regex)
  maxAttempts: z.number().int().min(1).max(10).optional(),  // NEW v2
  enabled: z.boolean().optional(),
  description: z.string().max(500).optional(),  // NEW v2
}).refine(
  data => Object.values(data).some(v => v !== undefined),
  'At least one field must be provided'
)
```

### ListJobsQuery
```ts
z.object({
  state: z.enum(['waiting', 'active', 'completed', 'failed', 'delayed']).default('failed'),
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
})
```

---

## 8. Index Strategy

| Table | Index | Reason |
|-------|-------|--------|
| `tbl_scheduled_jobs` | `(enabled)` | Loader queries only enabled jobs on startup |
| `tbl_scheduled_jobs` | `(queue_name)` | API filters by queue |
| `tbl_scheduled_jobs` | `(is_system)` | Service filters system vs. user-created jobs |
| `tbl_job_execution_logs` | `(scheduled_job_id, started_at DESC)` | Primary access pattern: per-job history sorted newest-first |
| `tbl_job_execution_logs` | `(started_at)` | Pruning pass: `DELETE WHERE started_at < cutoff` |
| `tbl_job_reports` | `(report_type, report_date)` | List reports filtered by type and date |
| `tbl_job_reports` | `(report_date)` | Dashboard queries by date |

---

## 9. HANDLER_REGISTRY (code-only, not persisted)

The `HANDLER_REGISTRY` is a compile-time Map defined in `src/common/queue/handler-registry.ts`. It maps handler keys (strings like `report.generate-nightly`) to their `JobProcessor` functions. It is **never stored in the database** — it is an in-memory registry populated at server startup by `src/jobs/register-handlers.ts`.

**Why it's documented here**: The `jobName` column in `tbl_scheduled_jobs` references a handler key from this registry. The service layer validates `jobName` against `HANDLER_REGISTRY.isValidHandlerKey(dto.jobName)` before persisting any create or update. The endpoint `GET /api/v1/admin/queue-handlers` returns `HANDLER_REGISTRY.getRegisteredHandlerKeys()` for the admin UI dropdown.

**Security guarantee**: Because handler keys are code-registered, an admin can never cause arbitrary code execution by typing a filesystem path, uploading a script file, or entering an `eval()`-able string. The system can only execute handlers that a developer has explicitly registered in the source code and deployed. See FR-008–FR-010 in spec.md.
