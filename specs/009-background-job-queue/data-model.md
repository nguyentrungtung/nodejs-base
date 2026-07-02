# Data Model: Background Job Queue Manager

**Date**: 2026-07-02 | **Branch**: `009-background-job-queue`

---

## Overview

Two new database tables are introduced. All BullMQ job state (waiting, active, failed, etc.) lives in Redis and is accessed via the BullMQ API — these tables cover only the application-layer data that needs to persist beyond job execution.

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
  jobName        String    @map("job_name")             // e.g. "report.generate-nightly"
  jobData        Json      @default("{}") @map("job_data") // static payload injected each run
  enabled        Boolean   @default(true) @map("enabled")
  description    String?   @map("description")
  lastRunAt      DateTime? @map("last_run_at") @db.Timestamptz
  lastRunSuccess Boolean?  @map("last_run_success")
  lastRunError   String?   @map("last_run_error")
  nextRunAt      DateTime? @map("next_run_at") @db.Timestamptz
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt      DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  createdBy      String?   @map("created_by")
  updatedBy      String?   @map("updated_by")

  @@map("tbl_scheduled_jobs")
  @@index([enabled])
  @@index([queueName])
}
```

### Field Notes

| Field | Notes |
|-------|-------|
| `name` | Unique slug used as the BullMQ scheduler ID (e.g., `nightly-report`) |
| `displayName` | Human-readable label shown in admin UI |
| `cronExpression` | Standard 5-part cron (`min hr dom mon dow`). Validated by Zod on update. |
| `queueName` | Must match a value in `QUEUES` constant. Not FK-enforced (queue names are code-defined). |
| `jobName` | Job handler identifier (e.g., `report.generate-nightly`). Follows P29 Rule 7 naming. |
| `jobData` | Static JSON injected as job payload each run. Keep minimal — handlers fetch fresh data from DB. |
| `enabled` | When false, scheduler is removed from BullMQ on next registry sync. |
| `lastRunAt` / `lastRunSuccess` / `lastRunError` | Updated by handler after each run via `schedulerRegistry.recordRun()`. |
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

## 2. JobReport (`tbl_job_reports`)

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

## 3. Settings Additions (no new table — uses existing `tbl_settings`)

New rows seeded in `05_settings.ts` / `09_queue.ts`:

| Key | Type | Default | Group | Description |
|-----|------|---------|-------|-------------|
| `queue.lifecycle.verification_grace_days` | `number` | `7` | `queue` | Days after registration to verify email |
| `queue.lifecycle.inactivity_threshold_days` | `number` | `180` | `queue` | Days without login before deactivation |
| `queue.maintenance.audit_log_retention_days` | `number` | `90` | `queue` | Purge audit logs older than this |
| `queue.maintenance.temp_file_ttl_seconds` | `number` | `3600` | `queue` | Temp export file lifetime |
| `queue.report.recipients` | `json` (string[]) | `[]` | `queue` | Email addresses for nightly report delivery |
| `queue.report.retention_days` | `number` | `90` | `queue` | Days to keep report records |

---

## 4. Permissions Additions (no new table — seeded into existing `tbl_permissions`)

New permission rows to seed:

| Code | Module | Description |
|------|--------|-------------|
| `queue.read` | `queue` | View queue stats, job details, scheduled jobs, reports |
| `queue.manage` | `queue` | Retry/remove jobs, drain queues, update schedules, trigger jobs |

Assigned to roles: `SUPER_ADMIN` (all), `ADMIN` (all).

---

## 5. No Changes to Existing Tables

The following tables are read but not modified structurally:
- `tbl_users` — read by lifecycle job to check status/last_login
- `tbl_audit_logs` — read/deleted by maintenance job (soft-delete or hard-delete based on retention)
- `tbl_settings` — read by all job handlers for configuration; new rows seeded
- `tbl_permissions` / `tbl_role_permissions` — new permission rows seeded

---

## 6. Validation Rules (Zod — applied at route layer)

### UpdateScheduledJobDto
```ts
z.object({
  cronExpression: z.string()
    .regex(/^(\S+\s){4}\S+$/, 'Must be 5-part cron (min hr dom mon dow)')
    .optional(),
  enabled: z.boolean().optional(),
}).refine(
  data => data.cronExpression !== undefined || data.enabled !== undefined,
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

## 7. Index Strategy

| Table | Index | Reason |
|-------|-------|--------|
| `tbl_scheduled_jobs` | `(enabled)` | Loader queries only enabled jobs on startup |
| `tbl_scheduled_jobs` | `(queue_name)` | API filters by queue |
| `tbl_job_reports` | `(report_type, report_date)` | List reports filtered by type and date |
| `tbl_job_reports` | `(report_date)` | Dashboard queries by date |
