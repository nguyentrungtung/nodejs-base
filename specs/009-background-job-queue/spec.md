# Feature Specification: Background Job Queue Manager

**Feature Branch**: `009-background-job-queue`

**Created**: 2026-07-02

**Revised**: 2026-07-05

**Status**: Revised (post-analysis remediation)

**Input**: User description: "Background Jobs / Queue. hãy kiểm tra project backend đã có thiết kế queue job chưa. build queue job cho dự án. có thể thêm path để setting chạy định kỳ queue job như dọn dẹp tối ưu. queue định kỳ chạy tối có thể làm report báo cáo lúc đêm. hoặc active, deavtive user không thoả mãn. có giao diện quản lý trực quan. có design pattern queue, để project sử dụng cho các logic, và các mục đích nên dùng. viết theo hướng modular để không ảnh hưởng tới các modular khác, giảm phụ thuộc và có thể bóc tách riêng được."

**Revision reason**: `/speckit-analyze` identified 7 critical issues — 4 missing user requirements (add job UI, configurable retry, failure alerts, execution history), 2 security risks (handler RCE vector, cron semantic validation), and 3 module boundary violations. This revision incorporates all findings.

---

## Current State Analysis

The project **already has a foundational queue system** using BullMQ with:

- `JobDispatcher` interface with `enqueue` / `enqueueDelayed` methods and dual adapters (BullMQ for production, in-memory for testing)
- `createWorker` factory for registering queue workers
- Per-module job handlers: `mail.jobs.ts`, `notification.jobs.ts`, `user.jobs.ts`, `event-calendar.jobs.ts`, `auth.jobs.ts`
- A single hardcoded cron scheduler in `jobs/scheduler.ts` that triggers event-calendar notifications at midnight daily

**Gaps this feature fills**:

1. No admin-configurable scheduled job registry (cron expressions are hardcoded)
2. No way to create new scheduled job entries from the admin UI
3. No per-job configurable retry count
4. No failure alert / notification system
5. No execution history log (only last-run stored)
6. No built-in nightly report, user lifecycle, or maintenance jobs
7. No admin UI to monitor queue state, view job history, retry failures, or manage schedules

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Queue Admin Dashboard (Priority: P1)

An administrator opens a dedicated dashboard page and sees all queues (mail, notification, user-export, event-calendar, etc.) with their current state: how many jobs are waiting, active, completed, or failed. They can drill into a queue, inspect individual job payloads and error messages, and retry failed jobs without restarting the server.

**Why this priority**: Operations staff need visibility into the job processing pipeline to diagnose delivery failures, export errors, and scheduler misfires. Without this, failures are invisible until users complain.

**Independent Test**: Navigate to `/admin/queues`, verify all registered queues appear, click a failed job, read its error trace, and click Retry — all without deploying any other part of this feature.

**Acceptance Scenarios**:

1. **Given** the queue dashboard is open, **When** a mail job fails due to SMTP timeout, **Then** the job appears in the "Failed" list with error message and timestamps visible (stack trace truncated to 10 lines, absolute file paths stripped).
2. **Given** a failed job is selected, **When** the admin clicks Retry, **Then** the job is re-queued with the same payload and moves back to the "Active" state within 5 seconds.
3. **Given** there are no queues registered, **When** the admin opens the dashboard, **Then** an empty-state message is displayed rather than an error page.
4. **Given** the admin is not authenticated as a role with `queue.read` permission, **When** they navigate to the queue dashboard URL, **Then** they are redirected to the login page or receive a 403 response.

---

### User Story 2 — Configurable Scheduled Jobs (Priority: P1)

An administrator opens a "Scheduled Jobs" section and sees all registered recurring jobs with their handler name, cron expressions, retry count, next run time, last run time, and status. They can toggle a schedule on or off, change the cron expression and retry count, and trigger a job immediately for testing.

**Why this priority**: Hardcoded cron patterns require a code deployment to adjust timing. Configurable schedules allow operations teams to adapt maintenance windows, report delivery times, and cleanup cadences without engineer involvement.

**Independent Test**: Change the nightly report job's cron expression from `0 2 * * *` to `* * * * *`, save, observe the job fire within 60 seconds in the execution log, then revert — all without code changes.

**Acceptance Scenarios**:

1. **Given** a scheduled job exists, **When** the admin saves a new cron expression, **Then** the cron is validated semantically (not just syntactically), the next-run time updates immediately, and the job fires according to the new schedule.
2. **Given** an invalid cron expression is entered (e.g., `99 25 * * *` or `*/0 * * * *`), **When** the admin tries to save, **Then** an inline validation error explains the specific format issue before submission.
3. **Given** a scheduled job is toggled off, **When** the scheduled time arrives, **Then** the job does not fire; any currently running instance of that job completes normally.
4. **Given** an admin clicks "Run Now" on a scheduled job, **Then** the job is enqueued immediately and appears in the execution history within 10 seconds.
5. **Given** the admin changes the retry count from 3 to 5, **When** the job next fails, **Then** BullMQ retries it up to 5 times before marking it failed.

---

### User Story 3 — Create New Scheduled Job (Priority: P1)

An administrator creates a new recurring background job by selecting an available handler from a dropdown list of registered handlers, entering a cron expression, setting a retry count, and providing a description. The new job is saved and begins running according to the schedule.

**Why this priority**: The system must allow admins to configure and add new recurring tasks without requiring a code deployment. This is the primary "add background job" feature the user requested.

**Security constraint** (non-negotiable): The handler selection MUST be restricted to a pre-registered code-defined handler registry. Admins select a handler by its registered name/key — they never upload a file, enter a filesystem path, or provide any value that the system passes to `require()`, `exec()`, `eval()`, or `child_process`. This prevents Remote Code Execution (RCE) on the Linux host.

**Independent Test**: Open the "Create Job" form, select the `report.generate-nightly` handler from the dropdown, set cron to `0 6 * * *`, retry count to 3, save, then verify the new job appears in the list and fires at 6 AM without a code deployment.

**Acceptance Scenarios**:

1. **Given** the admin opens "Create Job", **When** they select a handler from the dropdown, **Then** the dropdown lists ONLY handlers registered in the server-side `HANDLER_REGISTRY` — free-text entry of handler names is NOT available.
2. **Given** an invalid cron expression is entered, **When** the admin submits, **Then** the form shows a semantic validation error and the job is not saved.
3. **Given** a new job is created with retry count = 5, **When** the job fails, **Then** BullMQ retries it 5 times before marking it as failed.
4. **Given** an admin attempts to send an arbitrary string as the handler key via the API directly, **When** the server receives the request, **Then** the server validates the key against `HANDLER_REGISTRY` and returns 400 with a list of valid handler keys if the key is not registered.
5. **Given** a created job, **When** the admin navigates to the scheduled jobs list, **Then** the new job appears with its handler name, cron expression, retry count, and next run time.

---

### User Story 4 — Job Execution History & Failure Alerts (Priority: P2)

An administrator can view the execution history for any scheduled job — a chronological list of past runs showing start time, duration, success or failure, and the error message if it failed. When a queue's failed job count exceeds a configurable threshold, the system automatically sends an alert to configured recipients.

**Why this priority**: A single "last run" field is insufficient for debugging. Admins need history to identify patterns (e.g., "this job fails every Monday"). Proactive alerts reduce the time between failure and detection.

**Independent Test**: Trigger a job that will fail, wait for it to record in the history log, open the job's history panel and verify the error message is visible. Then configure a DLQ threshold of 1 failure and verify an alert notification is sent after the next failure.

**Acceptance Scenarios**:

1. **Given** a scheduled job completes (success or failure), **When** the admin views that job's execution history, **Then** a log entry appears with: run timestamp, duration in seconds, success/failure status, and error message if failed.
2. **Given** a job has run 20 times, **When** the admin views the history, **Then** all 20 runs are listed, paginated by 20 per page, most recent first.
3. **Given** the DLQ threshold is set to 5 failures, **When** any queue accumulates 5+ failed jobs, **Then** the system enqueues an alert notification to all configured `queue.alert.recipients`.
4. **Given** a DLQ alert is sent, **When** the admin retries and clears the failed jobs, **Then** the alert is not re-sent until the failed count drops and rises above threshold again (no repeated alerts for same incident).
5. **Given** no alert recipients are configured, **When** the threshold is exceeded, **Then** the event is logged at WARN level but no notification is sent.

---

### User Story 5 — Nightly Report Generation Job (Priority: P2)

The system automatically generates a configurable nightly summary report — covering active users, events scheduled for the next 7 days, failed job counts, and other configured metrics — and persists it so admins can download it or have it emailed automatically.

**Why this priority**: Report generation demonstrates the scheduler's value to business stakeholders and validates the cron framework with a real payload.

**Independent Test**: Trigger the nightly report job manually from the dashboard, verify a report record appears with correct `activeUsers`, `eventsNext7Days`, and `failedJobCount` fields.

**Acceptance Scenarios**:

1. **Given** the nightly report job fires, **When** it completes successfully, **Then** a report record is created with generation timestamp, metrics payload, and an execution history entry showing success.
2. **Given** the report is configured to send via email, **When** the job completes, **Then** the system enqueues a mail job with the report summary and the configured recipient list.
3. **Given** the report job fails halfway, **When** BullMQ retries it, **Then** the previous partial report is discarded and a fresh report is generated.

---

### User Story 6 — Automated User Lifecycle Job (Priority: P2)

The system runs a configurable periodic job that evaluates all user accounts against defined rules (e.g., email not verified within N days, account inactive for N months) and automatically deactivates or reactivates them. Status changes go through the user module's domain service to ensure proper event emission and auditing.

**Why this priority**: Automated user lifecycle management reduces manual administrative work and enforces business rules consistently.

**Independent Test**: Create a test user with an expired verification window, trigger the lifecycle job manually, and confirm the user's status changes to "inactive" and an audit log entry is created by the user module.

**Acceptance Scenarios**:

1. **Given** a user has not verified their email within the configured grace period, **When** the lifecycle job runs, **Then** the user's status changes to `inactive` via the user module's service (not a direct DB write), and a notification is enqueued.
2. **Given** the lifecycle job encounters a database error mid-batch, **When** the error is raised, **Then** the job fails and is retried without partially updating user statuses (atomic batch behavior).
3. **Given** the lifecycle job rule configuration is changed (e.g., grace period extended), **When** the admin saves the change, **Then** the next job run applies the new rules without a server restart.

---

### User Story 7 — Scheduled Maintenance / Cleanup Job (Priority: P3)

The system runs nightly maintenance jobs that clean up stale data: expired temporary files, old audit log entries beyond the retention window, and expired/revoked refresh tokens. Each cleanup type is independently toggleable. Cleanup of auth-owned data (refresh tokens) is delegated to the auth module's service, not performed via direct DB access.

**Why this priority**: Cleanup jobs prevent unbounded storage growth. Lower priority because the in-memory temp-file purge already partially handles one case.

**Independent Test**: Create expired records, trigger the maintenance job manually, verify records are removed and each cleanup type logs a row count.

**Acceptance Scenarios**:

1. **Given** temporary export files older than the configured TTL exist, **When** the cleanup job runs, **Then** those files are deleted and a count is logged in the execution history.
2. **Given** a specific cleanup type is toggled off in configuration, **When** the maintenance job runs, **Then** that cleanup type is skipped and a log entry confirms it was intentionally bypassed.
3. **Given** the refresh token cleanup runs, **When** it completes, **Then** the cleanup is performed by calling the auth module's published service function — not by a direct Prisma query on the auth module's table.

---

### Edge Cases

- What happens when two scheduler instances start simultaneously (horizontal scaling)? Each cron job must fire exactly once across all instances.
- What happens when Redis is unavailable? The queue module must fail gracefully without crashing the rest of the application.
- What happens if a report generation job takes longer than its next scheduled interval? The overlapping run is skipped or queued safely, not run concurrently.
- What happens when the job processing function throws an unhandled exception? BullMQ's retry policy applies, with the error captured in both the job's failure record and the execution history log.
- What happens when an admin enters a handler key that is not registered? The API returns 400 with the list of valid handler keys. The job is never saved.
- What happens to in-flight jobs when a schedule is disabled? Currently running instances complete normally; only future scheduled firings are cancelled.
- What happens when the DLQ threshold is hit repeatedly? Alert is sent once per incident; subsequent alerts only fire after the queue recovers and fails again.
- What happens when failed jobs accumulate in Redis? Each queue has a capped `removeOnFail` limit (default 500 entries) to prevent unbounded Redis growth.

---

## Requirements *(mandatory)*

### Functional Requirements

**Queue Infrastructure (existing — document pattern)**

- **FR-001**: The system MUST expose a `JobDispatcher` pattern that any module can import to enqueue jobs without coupling to BullMQ internals, enabling future driver swaps.
- **FR-002**: The system MUST support named queues (e.g., `mail`, `low`, `notification`) with independently configurable concurrency, retry policies, and priority levels.
- **FR-003**: The system MUST support at-least-once delivery with configurable retry attempts and exponential back-off.

**Scheduler Registry**

- **FR-004**: The system MUST maintain a central scheduler registry where all recurring jobs are registered by name, cron expression, and handler reference.
- **FR-005**: The system MUST allow each scheduled job's cron expression to be overridden via persisted configuration, without requiring a code change.
- **FR-006**: The system MUST ensure each cron job fires exactly once across all horizontally-scaled instances (BullMQ built-in deduplication).
- **FR-007**: The system MUST support enabling or disabling individual scheduled jobs at runtime. Disabling cancels future scheduled runs only; any currently running instance completes normally.

**Handler Registry (Security)**

- **FR-008**: The system MUST maintain a compile-time `HANDLER_REGISTRY` — a typed map of handler key strings to handler function references, populated at server startup via TypeScript imports.
- **FR-009**: The system MUST validate any admin-supplied handler key against `HANDLER_REGISTRY` before persisting or enqueuing. Invalid keys MUST return HTTP 400 with the list of registered valid keys.
- **FR-010**: File upload for job handlers is EXPLICITLY PROHIBITED. Admin-supplied handler values are NEVER passed to `require()`, `exec()`, `eval()`, or `child_process`. Arbitrary filesystem path execution is prohibited.

**Create / Edit Scheduled Jobs (Admin)**

- **FR-011**: The system MUST allow admins with `queue.manage` permission to create a new scheduled job by selecting a handler from a UI control populated from the server-side `HANDLER_REGISTRY`, setting a cron expression, retry count (1–10), and description.
- **FR-012**: The system MUST allow admins to edit an existing scheduled job's cron expression, retry count, enabled status, and description.
- **FR-013**: The system MUST validate cron expressions semantically (out-of-range values, invalid step values MUST be rejected with a descriptive error message before saving).
- **FR-014**: The system MUST allow admins with `queue.manage` permission to delete user-created scheduled jobs. Built-in system jobs (seeded at startup) MUST NOT be deletable from the UI.

**Admin Queue Dashboard (UI)**

- **FR-015**: The system MUST provide an authenticated admin interface listing all registered queues with real-time counts for: waiting, active, completed, failed, and delayed jobs.
- **FR-016**: The system MUST allow admins to inspect individual job payloads, options, timestamps, and error details. Stack traces MUST be truncated to 10 lines and have absolute file paths stripped before transmission to the client.
- **FR-017**: The system MUST allow admins to retry a failed job, remove a job, or drain a queue from the UI.
- **FR-018**: The system MUST display all configured scheduled jobs with their handler name, cron expression, retry count, enabled status, last run time, and next run time.
- **FR-019**: The system MUST allow admins to trigger any registered scheduled job on demand ("Run Now") from the UI.

**REST API**

- **FR-020**: The system MUST expose authenticated REST endpoints for: listing queues, listing jobs by state within a queue, fetching a single job, retrying a job, and removing a job.
- **FR-021**: The system MUST expose endpoints for: listing scheduled jobs, creating a scheduled job, updating a scheduled job's cron / retry count / enabled status, triggering immediately, and deleting a user-created job.
- **FR-022**: The system MUST expose an endpoint listing available handler keys from `HANDLER_REGISTRY` (used to populate the "Create Job" dropdown in the UI).
- **FR-023**: All queue management endpoints MUST be protected by RBAC: `queue.read` for inspection, `queue.manage` for mutations.
- **FR-024**: Bull Board, if mounted, MUST be restricted to `SUPER_ADMIN` role only and inaccessible to users with only `queue.read` permission.

**Per-Job Configurable Retry**

- **FR-025**: Each scheduled job record MUST have a `max_attempts` field (default: 3, minimum: 1, maximum: 10) configurable by admins. This value overrides the queue-default retry count for that specific job's runs.

**Execution History Log**

- **FR-026**: The system MUST record an execution history entry for every scheduled job run: start time, finish time, duration in milliseconds, success flag, and error message (if failed).
- **FR-027**: The system MUST provide a REST endpoint and admin UI panel to view the execution history for a specific scheduled job, paginated most-recent-first.
- **FR-028**: Execution history entries MUST be automatically pruned after the configured retention period (default: 90 days).

**Failure Alert System**

- **FR-029**: The system MUST run a periodic DLQ-alert job that checks all queue failed-job counts against a configurable threshold. When any queue's failed count reaches or exceeds the threshold, the system enqueues a notification to all configured `queue.alert.recipients`.
- **FR-030**: The DLQ-alert MUST implement alert-suppression: once an alert fires for a queue, no further alert fires until the failed count drops below threshold and rises again.
- **FR-031**: Failed job retention in Redis MUST be capped per queue (default: 500, configurable via settings) to prevent unbounded Redis growth.

**Nightly Report Job**

- **FR-032**: The system MUST include a built-in nightly report job aggregating: total active users, new users in last 24 hours, events in next 7 days, failed job count, and system uptime.
- **FR-033**: Each report MUST be persisted as a database record linked to an execution history entry.
- **FR-034**: The system MUST optionally enqueue an email delivery job with the report when recipients are configured.

**User Lifecycle Job**

- **FR-035**: The system MUST include a configurable periodic job that evaluates user accounts and deactivates those not meeting defined criteria (configurable: email verification grace period, inactivity threshold).
- **FR-036**: The lifecycle job MUST process users in batches. Status changes MUST be applied via the user module's published service function — direct Prisma access to user tables is prohibited from job handlers.
- **FR-037**: The lifecycle job MUST enqueue a notification to affected users when their status changes.

**Maintenance / Cleanup Jobs**

- **FR-038**: The system MUST include a nightly cleanup job that removes: expired temporary files, soft-deleted records past the purge window, and audit logs beyond the retention period.
- **FR-039**: Cleanup of expired/revoked refresh tokens MUST be performed by calling the auth module's published service function — direct Prisma access to auth tables is prohibited from job handlers.
- **FR-040**: Each cleanup type MUST be independently toggleable via configuration.

**Modularity**

- **FR-041**: The queue module MUST be self-contained under `src/common/queue/` and `src/jobs/`, with no circular dependencies to feature modules.
- **FR-042**: Cross-module data access from job handlers MUST go through the target module's barrel export (`index.ts`) — direct Prisma access to another module's tables from a job handler is prohibited.
- **FR-043**: Adding a new scheduled job MUST require changes only to: the job handler file, `HANDLER_REGISTRY`, the seeder, and optionally a configuration row — no modifications to existing handler files.

### Key Entities

- **ScheduledJob**: A recurring background task configuration. Key attributes: name (unique slug), display name, handler key (from HANDLER_REGISTRY), cron expression, target queue name, max attempts (retry count, 1–10), enabled flag, static job data payload, description, system flag (system jobs cannot be deleted), last/next run timestamps, last run success/error.
- **JobExecutionLog**: A historical record of one execution of a scheduled job. Key attributes: scheduled job ID (FK), started at, finished at, duration in milliseconds, success flag, error message (null if successful).
- **JobReport**: A persisted record of a nightly report. Key attributes: report date, metrics payload (JSON), file URL (optional), email delivery status, link to execution log entry.
- **HandlerRegistry** *(code-only, not persisted)*: A compile-time map of handler key strings to handler function references, populated at server startup.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Administrators can view queue status and job details within 3 clicks from the main admin menu, with queue counts reflecting real-time state within 5 seconds.
- **SC-002**: Failed jobs can be retried from the dashboard in under 30 seconds, with no code deployment required.
- **SC-003**: An administrator can create a new scheduled job by selecting from available handlers in under 2 minutes — with zero possibility of RCE (handler selection is server-validated against HANDLER_REGISTRY; free-text handler input is not accepted).
- **SC-004**: Nightly report and cleanup jobs complete successfully on ≥ 99% of scheduled nights, with failures automatically retried and recorded in execution history.
- **SC-005**: Adding a new scheduled recurring job requires changes to at most 3 files (handler file + HANDLER_REGISTRY + seeder) and zero changes to existing handler files.
- **SC-006**: Scheduled job cron expressions and retry counts can be changed by an admin in the UI and take effect within 60 seconds, without a server restart.
- **SC-007**: The user lifecycle job processes up to 10,000 user accounts per run in under 5 minutes, with no duplicate status changes within a single run.
- **SC-008**: When Redis is unavailable, the application starts successfully with queue features degraded gracefully, logging a warning instead of crashing.
- **SC-009**: Queue dashboard pages and API endpoints return 403 to any user without the required `queue.read` permission, regardless of how the request is made.
- **SC-010**: Execution history for any scheduled job shows all runs within the retention window, paginated, with error messages visible for failed runs within 3 seconds of page load.
- **SC-011**: DLQ alert notifications are delivered within 5 minutes of a queue's failed job count reaching the configured threshold.
- **SC-012**: Invalid handler keys supplied to the API are rejected with a 400 response containing the list of valid keys.

---

## Assumptions

- The existing BullMQ setup, Redis connection, and `JobDispatcher` pattern are the correct foundation — this feature extends, not replaces, them.
- The admin UI is implemented as a new section of the existing admin frontend (React), not a separate standalone app.
- Bull Board, if integrated, is a supplementary tool for SUPER_ADMIN only; it is not a substitute for the custom React admin pages.
- Handler functions are always async/await safe and never accept or execute raw shell commands. The handler registry is populated at server startup via TypeScript imports — no runtime `require()` with dynamic strings.
- Report output format is JSON summary + optional file attachment; the exact format is finalized during planning.
- User lifecycle criteria (inactivity threshold, verification grace period) are stored in the existing `settings` module and reuse the admin settings UI pattern.
- The `queue.read` and `queue.manage` RBAC permissions are new and must be seeded.
- Mobile support for the queue dashboard is out of scope for v1.
- Execution history older than the configured retention window (default 90 days) is pruned automatically by the maintenance job.
- The `tbl_settings` table is used for all queue configuration values; seeder inserts rows directly via Prisma (not via the settings service), which is the established seeder pattern across the codebase.
- Cross-module service calls from job handlers (auth, user, event-calendar modules) require those modules to expose the necessary functions in their `index.ts` barrel export before implementation begins.
- Horizontal scaling is handled by BullMQ's built-in repeatable job deduplication; no additional Redis locks are needed.
- Built-in system jobs (nightly-report, user-lifecycle, maintenance-cleanup, event-notifications, dlq-alert) are seeded at startup and cannot be deleted by admins; only their cron, retry count, and enabled flag are editable.
