# Feature Specification: Background Job Queue Manager

**Feature Branch**: `009-background-job-queue`

**Created**: 2026-07-02

**Status**: Draft

**Input**: User description: "Background Jobs / Queue. hãy kiểm tra project backend đã có thiết kế queue job chưa. build queue job cho dự án. có thể thêm path để setting chạy định kỳ queue job như dọn dẹp tối ưu. queue định kỳ chạy tối có thể làm report báo cáo lúc đêm. hoặc active, deavtive user không thoả mãn. có giao diện quản lý trực quan. có design pattern queue, để project sử dụng cho các logic, và các mục đích nên dùng. viết theo hướng modular để không ảnh hưởng tới các modular khác, giảm phụ thuộc và có thể bóc tách riêng được."

---

## Current State Analysis

The project **already has a foundational queue system** using BullMQ with the following components in place:

- `JobDispatcher` interface with `enqueue` / `enqueueDelayed` methods and dual adapters (BullMQ for production, in-memory for testing)
- `createWorker` factory for registering queue workers
- Per-module job handlers: `mail.jobs.ts`, `notification.jobs.ts`, `user.jobs.ts`, `event-calendar.jobs.ts`, `auth.jobs.ts`
- A single hardcoded cron scheduler in `jobs/scheduler.ts` that triggers event-calendar notifications at midnight daily

**Gaps identified** (what this feature adds):

1. No admin-configurable scheduled job registry (cron expressions are hardcoded)
2. No centralized job registry pattern or documentation for adding new queue consumers
3. No nightly report generation jobs
4. No automated user lifecycle jobs (activate / deactivate based on criteria)
5. No scheduled maintenance / cleanup jobs beyond an in-memory temp-file purge
6. No admin UI to monitor queue state, view job history, retry failures, or manage schedules
7. No REST API for queue introspection

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Queue Admin Dashboard (Priority: P1)

An administrator opens a dedicated dashboard page and sees all queues (mail, notification, user-export, event-calendar, etc.) with their current state: how many jobs are waiting, active, completed, or failed. They can drill into a queue, inspect individual job payloads and error messages, and retry failed jobs without restarting the server.

**Why this priority**: Operations staff need visibility into the job processing pipeline to diagnose delivery failures, export errors, and scheduler misfires. Without this, failures are invisible until users complain.

**Independent Test**: Can be fully tested by navigating to `/admin/queues`, verifying all registered queues appear, clicking a failed job, reading its error trace, and clicking Retry — all without deploying any other part of this feature.

**Acceptance Scenarios**:

1. **Given** the queue dashboard is open, **When** a mail job fails due to SMTP timeout, **Then** the job appears in the "Failed" list with error message, stack trace, and timestamps visible.
2. **Given** a failed job is selected, **When** the admin clicks Retry, **Then** the job is re-queued with the same payload and moves back to the "Active" state within 5 seconds.
3. **Given** there are no queues registered, **When** the admin opens the dashboard, **Then** an empty-state message is displayed rather than an error page.
4. **Given** the admin is not authenticated as a role with `queue.read` permission, **When** they navigate to the queue dashboard URL, **Then** they are redirected to the login page or receive a 403 response.

---

### User Story 2 — Configurable Scheduled Jobs (Priority: P1)

An administrator opens a "Scheduled Jobs" section of the queue dashboard and sees all registered recurring jobs with their cron expressions, next run time, last run time, and status. They can toggle a schedule on or off, change the cron expression for a job without touching code, and trigger a job immediately for testing.

**Why this priority**: Hardcoded cron patterns require a code deployment to adjust timing. Configurable schedules allow operations teams to adapt maintenance windows, report delivery times, and cleanup cadences without engineer involvement.

**Independent Test**: Can be fully tested by changing the nightly report job's cron expression from `0 2 * * *` to `* * * * *`, saving, observing the job fire within 60 seconds in the dashboard, then reverting — all without code changes.

**Acceptance Scenarios**:

1. **Given** a scheduled job exists, **When** the admin saves a new cron expression, **Then** the next-run time updates immediately in the UI and the job fires according to the new schedule.
2. **Given** a scheduled job is toggled off, **When** the scheduled time arrives, **Then** the job does not fire and the dashboard shows the schedule as "Paused".
3. **Given** an invalid cron expression is entered (e.g., `99 25 * * *`), **When** the admin tries to save, **Then** an inline validation error explains the format issue before submission.
4. **Given** an admin clicks "Run Now" on a scheduled job, **Then** the job is enqueued immediately and appears in the "Active" state in the dashboard.

---

### User Story 3 — Nightly Report Generation Job (Priority: P2)

The system automatically generates a configurable nightly summary report — covering active users, events scheduled for the next 7 days, failed job counts, and any other configured metrics — and persists it so admins can download it or have it emailed automatically.

**Why this priority**: Report generation is the most commonly requested scheduled-job use case described by the user. It demonstrates the scheduler's value to business stakeholders and validates the cron framework with a real payload.

**Independent Test**: Can be fully tested by triggering the nightly report job manually from the dashboard, then downloading the generated report file or checking that the report record appears in the database — independent of email delivery.

**Acceptance Scenarios**:

1. **Given** the nightly report job fires, **When** it completes successfully, **Then** a report record is created with generation timestamp, file size, and download URL.
2. **Given** the report is configured to send via email, **When** the job completes, **Then** the system enqueues a mail job with the report attached and the configured recipient list.
3. **Given** the report job fails halfway through, **When** BullMQ retries it, **Then** the previous partial report is discarded and a fresh report is generated.
4. **Given** an admin navigates to the reports section, **When** they select a date, **Then** the system displays the report generated for that night (or a message if none exists).

---

### User Story 4 — Automated User Lifecycle Job (Priority: P2)

The system runs a configurable periodic job that evaluates all user accounts against defined rules (e.g., email not verified within N days, account inactive for N months, subscription expired) and automatically deactivates or reactivates them. Admins can configure the rules and schedule in the dashboard.

**Why this priority**: Automated user lifecycle management reduces manual administrative work and enforces business rules consistently. The user explicitly requested this as a key use case.

**Independent Test**: Can be fully tested by creating a test user account with an expired verification window, triggering the lifecycle job manually, and confirming the user's status changes to "inactive" — independent of any other scheduled jobs.

**Acceptance Scenarios**:

1. **Given** a user has not verified their email within the configured grace period, **When** the lifecycle job runs, **Then** the user's status changes to `inactive` and a notification is enqueued to inform them.
2. **Given** a previously inactive user completes email verification, **When** the lifecycle job runs, **Then** the user's status is restored to `active`.
3. **Given** the lifecycle job rule configuration is changed (e.g., grace period extended), **When** the admin saves the change, **Then** the next job run applies the new rules without restarting the server.
4. **Given** the lifecycle job encounters a database error mid-batch, **When** the error is raised, **Then** the job fails and is retried without partially updating user statuses (atomic batch behavior).

---

### User Story 5 — Scheduled Maintenance / Cleanup Job (Priority: P3)

The system runs nightly maintenance jobs that clean up stale data: expired temporary files, old audit log entries beyond the retention window, orphaned notification records, and soft-deleted records past the purge window. Each cleanup type is independently toggleable and configurable.

**Why this priority**: Cleanup jobs are operational hygiene. They prevent unbounded storage growth without manual intervention. Lower priority because the in-memory temp-file purge already partially handles one case.

**Independent Test**: Can be fully tested by artificially creating expired records, triggering the cleanup job manually, and verifying the records are removed — independently of report or lifecycle jobs.

**Acceptance Scenarios**:

1. **Given** temporary export files older than the configured TTL exist, **When** the cleanup job runs, **Then** those files are deleted and a count is logged.
2. **Given** audit log entries older than the configured retention period exist, **When** the cleanup job runs, **Then** they are permanently removed from the database.
3. **Given** a specific cleanup type is toggled off in configuration, **When** the maintenance job runs, **Then** that cleanup type is skipped and a log entry confirms it was intentionally bypassed.

---

### Edge Cases

- What happens when two scheduler instances start simultaneously (e.g., horizontal scaling)? Each cron job must fire exactly once across all instances, not once per instance.
- How does the system behave when Redis is unavailable? The queue module must fail gracefully without crashing the rest of the application.
- What happens if a report generation job takes longer than its next scheduled interval? The overlapping run must be skipped or queued safely, not run concurrently.
- What happens when the job processing function throws an unhandled exception? BullMQ's retry policy must apply, with the error captured in the job's failure record.
- How are queue dashboard permissions enforced on the API level? API routes must validate permissions server-side, not rely on frontend-only guards.

---

## Requirements *(mandatory)*

### Functional Requirements

**Queue Infrastructure (existing — document pattern)**

- **FR-001**: The system MUST expose a `JobDispatcher` pattern that any module can import to enqueue jobs without coupling to BullMQ internals, enabling future driver swaps.
- **FR-002**: The system MUST support named queues (e.g., `mail`, `low`, `notification`) with independently configurable concurrency, retry policies, and priority levels.
- **FR-003**: The system MUST support at-least-once delivery with configurable retry attempts and exponential back-off.

**Scheduler Registry**

- **FR-004**: The system MUST maintain a central scheduler registry where all recurring jobs are registered by name, cron expression, and handler reference.
- **FR-005**: The system MUST allow each scheduled job's cron expression to be overridden via environment variable or persisted configuration, without requiring a code change.
- **FR-006**: The system MUST ensure each cron job fires exactly once across all horizontally-scaled instances (distributed lock / BullMQ built-in deduplication).
- **FR-007**: The system MUST support enabling or disabling individual scheduled jobs at runtime.

**Admin Queue Dashboard (UI)**

- **FR-008**: The system MUST provide an authenticated admin interface listing all registered queues with real-time counts for: waiting, active, completed, failed, and delayed jobs.
- **FR-009**: The system MUST allow admins to inspect individual job payloads, options, timestamps, and error details.
- **FR-010**: The system MUST allow admins to retry a failed job, remove a job, or drain a queue from the UI.
- **FR-011**: The system MUST display all configured scheduled jobs with their cron expression, enabled status, last run time, and next run time.
- **FR-012**: The system MUST allow admins with the `queue.manage` permission to edit a scheduled job's cron expression or toggle it on/off and persist the change.
- **FR-013**: The system MUST allow admins to trigger any registered scheduled job on demand ("Run Now") from the UI.

**REST API for Queue Introspection**

- **FR-014**: The system MUST expose authenticated REST endpoints for: listing queues, listing jobs by state within a queue, fetching a single job, retrying a job, and removing a job.
- **FR-015**: The system MUST expose endpoints for: listing scheduled jobs, updating a scheduled job's cron or enabled status, and triggering a scheduled job immediately.
- **FR-016**: All queue management endpoints MUST be protected by RBAC with `queue.read` (for inspection) and `queue.manage` (for mutations) permissions.

**Nightly Report Job**

- **FR-017**: The system MUST include a built-in nightly report job that aggregates: total active users, new users in last 24 hours, events in next 7 days, failed job count, and system uptime.
- **FR-018**: The system MUST persist each report as a database record with a generated timestamp and optional file attachment.
- **FR-019**: The system MUST optionally enqueue an email delivery job with the report when recipients are configured.

**User Lifecycle Job**

- **FR-020**: The system MUST include a configurable periodic job that evaluates user accounts and deactivates those not meeting defined criteria (configurable: email verification grace period, inactivity threshold).
- **FR-021**: The lifecycle job MUST process users in batches to avoid memory overload and MUST log each status change.
- **FR-022**: The lifecycle job MUST enqueue a notification to affected users when their status changes.

**Maintenance / Cleanup Jobs**

- **FR-023**: The system MUST include a nightly cleanup job that removes: expired temporary files, soft-deleted records past the purge window, and audit logs beyond the retention period.
- **FR-024**: Each cleanup type MUST be independently toggleable via configuration.

**Modularity**

- **FR-025**: The queue module MUST be self-contained under `src/common/queue/` and `src/jobs/`, with no circular dependencies to feature modules — feature modules depend on queue, not the reverse.
- **FR-026**: Adding a new scheduled job MUST require changes only to: the job handler file, the scheduler registry entry, and optionally a configuration row — no modifications to existing files.

### Key Entities

- **ScheduledJobConfig**: Represents a registered recurring job — name, cron expression, enabled flag, last run timestamp, next run timestamp, handler reference (by name/key, not function pointer — for persistence).
- **JobReport**: A persisted record of a nightly report — ID, report date, payload (JSON or file path), generation timestamp, email delivery status.
- **QueueJobRecord** *(optional, if DB-backed history is required)*: A persisted log of individual job executions — job ID, queue name, job name, status, started at, completed at, error message. Kept only if Redis-based history is insufficient.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Administrators can view queue status and job details within 3 clicks from the main admin menu, with queue counts reflecting real-time state within 5 seconds.
- **SC-002**: Failed jobs can be retried from the dashboard in under 30 seconds, with no code deployment required.
- **SC-003**: Nightly report and cleanup jobs complete successfully on ≥ 99% of scheduled nights, with failures automatically retried and logged.
- **SC-004**: Adding a new scheduled recurring job requires changes to at most 2 files (job handler + registry entry) and zero changes to existing files.
- **SC-005**: Scheduled job cron expressions can be changed by an admin in the UI and take effect within 60 seconds, without a server restart.
- **SC-006**: The user lifecycle job processes up to 10,000 user accounts per run in under 5 minutes, with no duplicate status changes within a single run.
- **SC-007**: When Redis is unavailable, the application starts successfully with queue features degraded gracefully, logging a warning instead of crashing.
- **SC-008**: Queue dashboard pages and API endpoints return 403 to any user without the required `queue.read` permission, regardless of how the request is made.

---

## Assumptions

- The existing BullMQ setup, Redis connection, and `JobDispatcher` pattern are the correct foundation — this feature extends, not replaces, them.
- The admin UI is implemented as a new section of the existing admin frontend (React), not a separate standalone app.
- A dedicated "Bull Board" or similar third-party queue visualization library may be integrated server-side as a mounted Express middleware for the dashboard, supplemented by custom REST endpoints for schedule management.
- Horizontal scaling (multiple server instances) is a near-future concern; BullMQ's built-in repeatable job deduplication handles this without additional infrastructure.
- Report output format is JSON summary + optional PDF/Excel file attachment; the exact format will be finalized during planning.
- User lifecycle criteria (inactivity threshold, verification grace period) are stored in the existing `settings` module and reuse the admin settings UI pattern.
- The `queue.read` and `queue.manage` RBAC permissions are new and must be seeded.
- Mobile support for the queue dashboard is out of scope for v1.
- Job execution history older than 30 days is automatically pruned by BullMQ's `removeOnComplete` / `removeOnFail` configuration; no separate archiving is required for v1.
