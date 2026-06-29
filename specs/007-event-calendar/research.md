# Research: Event Calendar

**Feature**: `007-event-calendar`
**Date**: 2026-06-29

---

## R1 — Notification Storage: Self-Contained vs Existing Notification Module

**Question**: Should calendar event notifications reuse `tbl_notifications` + the existing notification module, or maintain a self-contained notification state table owned by the calendar module?

**Decision**: Self-contained. The calendar module owns a dedicated `tbl_event_notifications` table (states: `pending` → `displayed` → `dismissed`). It exposes its own API endpoints (`GET /api/v1/events/notifications`, `PATCH /api/v1/events/notifications/:id/dismiss`) and its background job manages the full notification lifecycle without touching other modules' data.

**Rationale**: The spec clarification explicitly states "the background notification scanner is a job within this module's boundary and does not reach into other modules' data." Self-contained storage avoids any runtime dependency on the notification module. The existing `tbl_notifications` covers system/admin notifications; `tbl_event_notifications` covers personal calendar reminders. Frontend renders them in separate UI areas.

**Alternatives considered**:
- Domain event → notification module listener: cleaner per P7, but notification module must be modified to understand calendar events — couples two previously independent modules.
- Reusing `tbl_notifications` directly: violates module boundary (calendar module would query another module's table).

---

## R2 — Color Tag Storage: Code Constants vs Database

**Question**: Should the available color options be stored in `tbl_settings` (dynamic, admin-configurable) or as code constants?

**Decision**: Code constants in `src/common/constants/event-color.constant.ts`. Define 8 fixed colors: `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `pink`, `gray`. Stored as the color key string in `tbl_events.color_tag`.

**Rationale**: Per constitution P30, code constants are appropriate when "code has `if/switch` on these values" and when "developer must review changes." The color palette is a security/design-level decision (number of distinct colors affects UI parsing logic). Users cannot add arbitrary colors; the set is curated. Per P30 guidelines, "allowed file types" is a code constant for the same security-review reason — color palette follows the same logic.

**Alternatives considered**:
- Dynamic settings: overkill; a business admin doesn't need to add new CSS colors; they don't own the design system.
- Free-text hex color: no guardrails on what the user submits; breaks consistent categorization.

---

## R3 — Drag-and-Drop Date Reschedule

**Question**: How should drag-and-drop rescheduling be implemented — a dedicated endpoint or reuse the generic event update?

**Decision**: Reuse `PATCH /api/v1/events/:id` with `{ eventDate: "YYYY-MM-DD" }` in the body. No separate drag-and-drop endpoint is needed. The service validates ownership before updating.

**Rationale**: A dedicated `/move` endpoint adds no behavioral difference — it's just a date field update. The generic `PATCH` with partial body is idiomatic REST. Frontend calls the same endpoint whether the user edits the date in a form or drops the event on a new day.

**Alternatives considered**:
- `POST /api/v1/events/:id/move` with `{ targetDate }`: semantically clear but redundant; adds an extra route to maintain.

---

## R4 — Background Job: BullMQ Cron vs Node-Cron

**Question**: Should the daily notification scanner use BullMQ's built-in job scheduler or a lightweight in-process cron (e.g., `node-cron`)?

**Decision**: BullMQ cron scheduler via `dispatcher.schedule('event-calendar.process-notifications', '0 0 * * *', {})`. Register in a new `backend/src/jobs/scheduler.ts` file. The job handler lives in `event-calendar.jobs.ts` inside the module.

**Rationale**: BullMQ is already the project's queue backbone (P29). Using BullMQ cron: (a) survives app restarts (job is stored in Redis), (b) is idempotent via `upsertJobScheduler`, (c) supports retry and DLQ, (d) is observable via the admin queue endpoint. Adding `node-cron` would introduce a second dependency for the same use case.

**Alternatives considered**:
- `node-cron` (lightweight): doesn't survive restarts, no built-in retry, no observability. Rejected.
- External cron (OS-level / K8s CronJob): valid at scale, but overkill for v1 monolith.

---

## R5 — Frontend Calendar Grid & Drag-and-Drop Library

**Question**: Should the calendar grid be built from scratch or use a third-party calendar/DnD library?

**Decision**:
- **Calendar grid**: built from scratch using `date-fns` (already available or easily added). A monthly grid is ~50 lines of date math; no library needed.
- **Drag and drop**: use `@dnd-kit/core` + `@dnd-kit/sortable`. It is the modern, accessibility-first DnD library for React (replaces `react-dnd`). Zero implicit DOM manipulation.

**Rationale**: Full-calendar libraries (FullCalendar, react-big-calendar) are heavy and opinionated about rendering — they fight with Tailwind CSS and shadcn/ui. The spec only requires month view, which is trivial to build. For DnD, `@dnd-kit` is the industry standard and integrates cleanly with custom components.

**Alternatives considered**:
- `react-big-calendar`: heavy (200KB+), requires its own CSS, hard to theme with Tailwind.
- `react-dnd`: older API, less ergonomic, smaller community momentum vs dnd-kit.
- Native HTML5 drag-and-drop API: poor touch support; no accessibility out of the box.

---

## R6 — Notification Settings: Seeded Default vs User-Created on First Access

**Question**: Should `tbl_event_notification_settings` be pre-seeded for all users, or created lazily when a user first configures their settings?

**Decision**: Lazy creation. On `GET /api/v1/events/notification-settings`, if no row exists for the user, return the default (`{ advanceDays: 3, isEnabled: true }`). On `PUT /api/v1/events/notification-settings`, upsert (create or update). No seeder needed for user-level settings.

**Rationale**: There can be thousands of users; pre-seeding all of them is wasteful. Default values are code constants. Upsert on write is idempotent and simple.

**Alternatives considered**:
- Pre-seeding on user registration via domain event listener: adds coupling (calendar module must listen to `user.registered`), which contradicts minimal-dependency design.
