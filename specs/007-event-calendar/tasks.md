# Tasks: Event Calendar

**Input**: Design documents from `specs/007-event-calendar/`

**Stack**: Node.js 20 / Express / Prisma / PostgreSQL / Redis / React 18 / Tailwind / @dnd-kit

**Organization**: Tasks are grouped by user story to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared state dependencies)
- **[Story]**: Which user story this task belongs to
- All paths are relative to repo root

---

## Phase 1: Setup (Infrastructure & Constants)

**Purpose**: Scaffolding, dependency installation, and shared constants. No business logic.

- [ ] T001 Run `./scripts/scaffold/module.sh event-calendar` inside `backend/` to generate all layer stubs for `backend/src/modules/event-calendar/`
- [ ] T002 Run `npm install @dnd-kit/core @dnd-kit/utilities` inside `frontend/` and verify package-lock.json is updated
- [ ] T003 [P] Create `backend/src/common/constants/event-color.constant.ts` — define `EventColor` const object (red/orange/yellow/green/blue/purple/pink/gray) + `EventColorType` + `EVENT_COLOR_VALUES` array export
- [ ] T004 [P] Create `backend/src/common/constants/event-notification-status.constant.ts` — define `EventNotificationStatus` const (pending/dismissed) + `EventNotificationStatusType`
- [ ] T005 [P] Add event error codes to `backend/src/common/constants/error-code.constant.ts`: `EVENT_NOT_FOUND`, `EVENT_ACCESS_DENIED`, `INVALID_COLOR_TAG`, `INVALID_ADVANCE_DAYS`, `NOTIFICATION_NOT_FOUND`; re-export from `backend/src/common/constants/index.ts`

**Checkpoint**: Scaffold stubs created, deps installed, constants defined. No DB changes yet.

---

## Phase 2: Foundational (Backend Module — DB + All Layers)

**Purpose**: Complete backend implementation including schema, migration, seeder, and all API layers. This phase BLOCKS all frontend user story phases.

**⚠️ CRITICAL**: No frontend user story work can begin until this phase is complete.

- [ ] T006 Add all 3 new Prisma models to `backend/prisma/schema.prisma` exactly per `data-model.md`: `Event` (`tbl_events`), `EventNotificationSetting` (`tbl_event_notification_settings`), `EventNotification` (`tbl_event_notifications`) — include all fields, indexes, relations, and `@@map` directives
- [ ] T007 Run `npx prisma migrate dev --name create_event_calendar_tables` then `npx prisma generate` — verify migration SQL matches `data-model.md` migration section
- [ ] T008 Create `backend/prisma/seeds/07_event_calendar.ts` — seed 7 event permissions (`event.create`, `event.view.me`, `event.update.me`, `event.delete.me`, `event.notification.view`, `event.notification.dismiss`, `event.notification_settings.manage`) and assign all to `USER` role using upsert; register it in `backend/prisma/seed.ts`; run `npx tsx prisma/seed.ts` to verify
- [ ] T009 [P] Write domain types in `backend/src/modules/event-calendar/event-calendar.types.ts` — `EventSummary`, `EventDetail`, `EventNotificationSummary`, `EventNotificationSettingDto`, `CreateEventDto`, `UpdateEventDto`, `UpdateNotificationSettingDto` (pure TS interfaces, no Prisma imports)
- [ ] T010 [P] Write Zod validation schemas in `backend/src/modules/event-calendar/event-calendar.schema.ts` — `createEventSchema` (title required max 255, colorTag enum from EVENT_COLOR_VALUES, eventDate date string, timeOfDay optional `/^\d{2}:\d{2}$/` regex, description optional max 500), `updateEventSchema` (all fields optional), `monthQuerySchema` (`/^\d{4}-\d{2}$/`), `updateNotificationSettingSchema` (advanceDays z.union([3,5,10]), isEnabled boolean)
- [ ] T011 Implement `backend/src/modules/event-calendar/event-calendar.repository.ts` — import singleton prisma from `@common/db/prisma`; implement: `findByMonth(userId, year, month)`, `findByIdAndUserId(id, userId)`, `create(userId, dto)`, `update(id, dto)`, `softDelete(id)`, `findAllEnabledNotificationSettings()`, `findUpcomingEvents(userId, fromDate, toDate)`, `upsertEventNotification(data)`, `findPendingNotifications(userId)`, `dismissNotification(id, userId)`, `deletePendingForPastEvents(userId)`, `getNotificationSetting(userId)`, `upsertNotificationSetting(userId, dto)` — return domain types from event-calendar.types.ts, never raw Prisma types
- [ ] T012 Implement `backend/src/modules/event-calendar/event-calendar.service.ts` — pure TypeScript, no Express/Prisma imports; methods: `listEventsByMonth(userId, month)`, `getEvent(id, userId)`, `createEvent(userId, dto)`, `updateEvent(id, userId, dto)` (validates ownership, throws NotFoundException if not found), `deleteEvent(id, userId)`, `getPendingNotifications(userId)`, `dismissNotification(id, userId)`, `getNotificationSettings(userId)` (returns default if none), `updateNotificationSettings(userId, dto)`
- [ ] T013 Implement `backend/src/modules/event-calendar/event-calendar.controller.ts` — thin HTTP layer only: parse req, call service, call `success(data)` / throw typed exceptions; methods: `listEvents`, `getEvent`, `createEvent`, `updateEvent`, `deleteEvent`, `listNotifications`, `dismissNotification`, `getNotificationSettings`, `updateNotificationSettings`
- [ ] T014 Implement `backend/src/modules/event-calendar/event-calendar.routes.ts` — mount all routes under prefix `/api/v1/events`; guard every route with `requireAuth` + appropriate `requirePermission` per `data-model.md` permissions table; order static routes before `:id` params (e.g., `/notifications` before `/:id`)
- [ ] T015 Register event-calendar routes in `backend/app.ts` (`app.use('/api/v1/events', eventCalendarRouter)`); update `backend/src/modules/event-calendar/index.ts` (leave empty — no public cross-module exports needed for v1)

**Checkpoint**: Backend fully operational. Verify with Quickstart Scenario B (create event via curl) and Scenario D (user isolation → 403).

---

## Phase 3: User Story 1 — Monthly Calendar View & Navigation (Priority: P1) 🎯 MVP

**Goal**: User opens `/calendar`, sees the current month grid with correct day count; can click Next/Previous to navigate months.

**Independent Test**: Open the calendar page → current month displays with correct day alignment; navigate forward to next month (day count changes correctly); navigate to February 2024 → 29 days; February 2025 → 28 days.

- [ ] T016 [P] [US1] Create `frontend/src/entities/event/Event.ts` — define `EventSummary`, `EventDetail`, `EventColor`, `EventColorType` TypeScript types (matches API contract); create `frontend/src/entities/event/index.ts` re-export
- [ ] T017 [P] [US1] Create `frontend/src/features/event-calendar/api/event.api.ts` — typed Axios calls: `listEvents(month: string): Promise<EventSummary[]>`, `getEvent(id)`, `createEvent(dto)`, `updateEvent(id, dto)`, `deleteEvent(id)` using the typed Axios client from `shared/api/`
- [ ] T018 [P] [US1] Create `frontend/src/features/event-calendar/model/useCalendar.ts` — client state: `currentYear`, `currentMonth` (initialized to today); `nextMonth()`, `prevMonth()` handlers (handle year wrap); `monthLabel` (formatted "June 2026"); `getMonthGrid(year, month): Date[][]` using date-fns (6×7 grid aligned to weekday of first day)
- [ ] T019 [US1] Create `frontend/src/features/event-calendar/ui/CalendarHeader.tsx` — renders month/year label, Prev/Next buttons; accepts `onPrev`, `onNext`, `label`, optional `onSettings` prop; styled with Tailwind
- [ ] T020 [US1] Create `frontend/src/features/event-calendar/ui/CalendarCell.tsx` — renders a single day cell with day number; accepts `date`, `isCurrentMonth`, `events` array (empty for now); marks today with highlight style
- [ ] T021 [US1] Create `frontend/src/features/event-calendar/ui/CalendarGrid.tsx` — uses `useCalendar` + `useEvents` (TanStack Query calling `listEvents`); renders 7-column week header (Sun–Sat) + 6×7 grid of CalendarCells; passes events filtered by date to each cell
- [ ] T022 [US1] Create `frontend/src/pages/CalendarPage.tsx` — composes CalendarHeader + CalendarGrid; add `/calendar` protected route to `frontend/src/app/router.tsx`; add "Calendar" link to sidebar navigation

**Checkpoint**: Navigate to `/calendar` in browser; grid shows correct month; Prev/Next buttons change month; February 2024 has 29 cells active.

---

## Phase 4: User Story 2 — Create and View Events on Specific Days (Priority: P1)

**Goal**: Click any day cell → form appears; fill title + color + optional fields; submit → event chips appear in that day's cell; multiple events on same day all visible.

**Independent Test**: Create two events on the same day → both appear in that cell; each shows title and color; delete one → it disappears; remaining event still visible.

- [ ] T023 [P] [US2] Create `frontend/src/features/event-calendar/model/useEvents.ts` — TanStack Query: `useEventList(month)` query, `useCreateEvent()` mutation (optimistic: add to month cache), `useUpdateEvent()` mutation, `useDeleteEvent()` mutation (optimistic: remove from cache); invalidate `['events', month]` on success
- [ ] T024 [US2] Create `frontend/src/features/event-calendar/ui/EventCard.tsx` — small chip component; shows colored dot (using Tailwind class map for EventColor values) + truncated title; accepts `event`, `onClick`; drag handle placeholder (filled in US3)
- [ ] T025 [US2] Create `frontend/src/features/event-calendar/ui/EventFormModal.tsx` — shadcn/ui Dialog; React Hook Form + Zod client-side validation; fields: title (text, required), colorTag (color swatches row, required), eventDate (date picker or hidden when opened from cell), timeOfDay (time input, optional), description (textarea, optional); submit calls `createEvent` or `updateEvent` mutation; cancel dismisses
- [ ] T026 [US2] Wire EventCard and EventFormModal into CalendarCell.tsx and CalendarGrid.tsx — cell click opens EventFormModal with pre-filled `eventDate`; each event in cell renders as EventCard; EventCard click opens modal in edit mode; delete button in modal calls `deleteEvent` mutation with confirmation

**Checkpoint**: Create two events on July 10 → both chips visible in grid; click event chip → edit modal opens; delete one → grid updates immediately (optimistic).

---

## Phase 5: User Story 3 — Drag and Drop Event Rescheduling (Priority: P2)

**Goal**: Click-hold an event chip and drag it to another day cell; release → event moves to new date with visual feedback.

**Independent Test**: Create an event, drag it to a different day cell, release → event now appears only on the target day; original day cell is empty; reload page confirms persistence.

- [ ] T027 [US3] Wrap `CalendarGrid.tsx` in `<DndContext onDragEnd={handleDragEnd}>`; implement `handleDragEnd(event)` — extract `eventId` from active.id and `targetDate` from over.id; call `updateEvent(eventId, { eventDate: targetDate })` mutation; skip if dropped on same date
- [ ] T028 [US3] Make `EventCard.tsx` a draggable item using `useDraggable` from `@dnd-kit/core` — set `id={event.id}`; apply `transform` style from dnd-kit during drag; show drag cursor; disable pointer events on card while dragging
- [ ] T029 [US3] Make `CalendarCell.tsx` a droppable target using `useDroppable` from `@dnd-kit/core` — set `id={dateString}` (YYYY-MM-DD); highlight cell background when `isOver` is true to signal valid drop zone

**Checkpoint**: Drag event from one cell to another → visual highlight on target cell during hover; release → event moves; browser reload confirms date persisted in DB.

---

## Phase 6: User Story 4 — Color Tag Categorization (Priority: P2)

**Goal**: Events display their assigned color as a clear visual indicator; color picker in create/edit form offers all 8 options.

**Independent Test**: Create three events with different color tags (e.g., red, blue, green) on the same day → each chip shows a clearly distinguishable color; edit an event and change color → chip updates color immediately.

- [ ] T030 [US4] Update `EventFormModal.tsx` to render a full color picker row — 8 circular color swatches (one per `EVENT_COLOR_VALUES`); active color has ring/border highlight; accessible `aria-label` per swatch; validates required on submit
- [ ] T031 [US4] Update `EventCard.tsx` to map `event.colorTag` to a Tailwind background color class — use a `COLOR_CLASS_MAP` lookup object (e.g., `{ red: 'bg-red-400', blue: 'bg-blue-400', ... }`); render as a colored left border or filled dot on the chip

**Checkpoint**: Create events with all 8 colors — each visually distinct in the grid; color persists on page reload.

---

## Phase 7: User Story 5 — In-App Notifications on Event Day (Priority: P3)

**Goal**: Daily background job marks upcoming events as pending notification; user sees banner on next app open; user must click to dismiss each notification; background job auto-removes stale notifications for past events.

**Independent Test**: Create an event for today → manually trigger job → `GET /api/v1/events/notifications` returns a pending notification → dismiss it → list is empty.

- [ ] T032 [US5] Implement `backend/src/modules/event-calendar/event-calendar.jobs.ts` — export `processEventNotifications(): Promise<void>`: (1) fetch all users with `isEnabled: true` notification settings; (2) for each user compute `windowEnd = addDays(today, advanceDays)`; (3) find events where `eventDate >= today AND eventDate <= windowEnd AND deletedAt IS NULL`; (4) upsert `tbl_event_notifications` per event (`triggerType: daysUntil === 0 ? 'day_of' : 'advance'`); (5) delete `pending` notifications where event `eventDate < today`; log start/end/count with `logger`
- [ ] T033 [US5] Create `backend/src/jobs/scheduler.ts` — call `dispatcher.schedule('event-calendar.process-notifications', '0 0 * * *', {})` to register daily midnight cron; import and register the job handler via BullMQ worker; import scheduler in `backend/app.ts` as side-effect
- [ ] T034 [P] [US5] Create `frontend/src/features/event-calendar/api/event-notification.api.ts` — typed Axios calls: `listPendingNotifications(): Promise<EventNotificationSummary[]>`, `dismissNotification(id: string): Promise<void>`, `getNotificationSettings(): Promise<EventNotificationSettingDto>`, `updateNotificationSettings(dto): Promise<EventNotificationSettingDto>`
- [ ] T035 [P] [US5] Create `frontend/src/features/event-calendar/model/useEventNotifications.ts` — TanStack Query: `usePendingNotifications()` query (fetches on mount); `useDismissNotification()` mutation (optimistic: remove from list); refetch when tab regains focus
- [ ] T036 [US5] Create `frontend/src/features/event-calendar/ui/CalendarNotificationBanner.tsx` — renders one dismissible alert card per pending notification; each card shows event title, event date, triggerType label ("Today" or "In N days"); dismiss button calls `useDismissNotification` mutation; empty state: renders nothing
- [ ] T037 [US5] Mount `CalendarNotificationBanner` at top of `frontend/src/pages/CalendarPage.tsx` using `usePendingNotifications` hook — appears above the calendar grid

**Checkpoint**: Run `processEventNotifications()` manually for a test user with an event today → `GET /api/v1/events/notifications` returns 1 result → banner appears in UI → dismiss → banner disappears.

---

## Phase 8: User Story 6 — Configure Advance Notification Lead Time (Priority: P3)

**Goal**: User opens notification settings; selects 3, 5, or 10 days advance lead time; saves; subsequent background job runs use the new setting.

**Independent Test**: Set advance days to 5; create event 5 days from now; trigger job; notification appears. Change setting to 3; event 5 days away no longer triggers new notification.

- [ ] T038 [P] [US6] Create `frontend/src/features/event-calendar/model/useNotificationSettings.ts` — TanStack Query: `useNotificationSettings()` query; `useUpdateNotificationSettings()` mutation (optimistic cache update)
- [ ] T039 [US6] Create `frontend/src/features/event-calendar/ui/NotificationSettingsModal.tsx` — shadcn/ui Dialog; radio group for advance days (3/5/10 options with labels "3 days before", "5 days before", "10 days before"); toggle switch for `isEnabled`; submit calls `useUpdateNotificationSettings`; initialized with current settings from `useNotificationSettings`
- [ ] T040 [US6] Add "Notification Settings" icon button to `CalendarHeader.tsx` — click opens `NotificationSettingsModal`; pass `onSettings` prop down from CalendarPage; export all new components from `frontend/src/features/event-calendar/index.ts`

**Checkpoint**: Open settings modal → select 10 days → save → change back to 3 days → save → API confirms setting persists across page reload.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Test coverage, documentation, final validation.

- [ ] T041 Write backend unit tests for `event-calendar.service.ts` in `backend/tests/unit/event-calendar.service.test.ts` — cover all 10 test cases from plan.md (ownership, past event lookup, notification upsert, duplicate prevention, stale cleanup)
- [ ] T042 [P] Write API integration tests in `backend/tests/integration/event-calendar.api.test.ts` — cover all 11 endpoint tests from plan.md using Supertest; use test DB with transaction rollback
- [ ] T043 [P] Write frontend unit tests: `useCalendar.test.ts` (month navigation + year wrap), `CalendarGrid.test.tsx` (Feb 2024 leap = 29 cells, Feb 2025 = 28 cells), `EventFormModal.test.tsx` (missing title validation)
- [ ] T044 Run `npm run lint && npm run typecheck` in both `backend/` and `frontend/` — fix all errors; ensure no `any` types without justification
- [ ] T045 Run `npm test` in both `backend/` and `frontend/` — confirm coverage ≥ 80% for `backend/src/modules/event-calendar/` and ≥ 70% for `frontend/src/features/event-calendar/`
- [ ] T046 Add entry to `docs/CHANGELOG.md` under "Unreleased": `- [feat] (event-calendar) Monthly event calendar with drag-and-drop, color tags, and advance notifications (#007)`
- [ ] T047 Execute all 7 scenarios from `specs/007-event-calendar/quickstart.md` in the running app (Scenarios A–G) — confirm each expected result

**Checkpoint**: All tests green, lint clean, quickstart scenarios pass end-to-end.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 — BLOCKS all frontend phases
- **Phase 3 (US1)**: Depends on Phase 2 — can start once backend is running
- **Phase 4 (US2)**: Depends on Phase 3 (EventCard goes into CalendarCell)
- **Phase 5 (US3)**: Depends on Phase 4 (EventCard must exist to be draggable)
- **Phase 6 (US4)**: Depends on Phase 4 (EventFormModal must exist for color picker)
- **Phase 7 (US5)**: Depends on Phase 2 (backend job) + Phase 3 (CalendarPage must exist for banner mount)
- **Phase 8 (US6)**: Depends on Phase 7 (notification settings affect the job behavior)
- **Phase 9 (Polish)**: Depends on all story phases

### User Story Dependencies

| Story | Can start after | Depends on |
|-------|-----------------|------------|
| US1 (P1) | Phase 2 complete | None |
| US2 (P1) | US1 frontend ready | CalendarCell must exist |
| US3 (P2) | US2 complete | EventCard must be draggable source |
| US4 (P2) | US2 complete | EventFormModal must exist |
| US5 (P3) | Phase 2 + US1 | CalendarPage must exist for banner |
| US6 (P3) | US5 complete | Notification settings feed the job |

### Within Each Phase

- Tasks marked [P] can run in parallel (different files)
- Repository → Service → Controller → Routes (T011 → T012 → T013 → T014)
- Entity → Hook → Component (T016 → T018 → T021)

---

## Parallel Opportunities

### Phase 2 (Foundational) parallelism
```
T009 (types.ts) ──┐
T010 (schema.ts) ─┤→ T011 (repository.ts) → T012 (service.ts) → T013 → T014 → T015
```

### Phase 3 (US1) parallelism
```
T016 (entity)  ──┐
T017 (api.ts)  ──┤
T018 (hook)    ──┘→ T019 (Header) → T020 (Cell) → T021 (Grid) → T022 (Page+Router)
```

### Phase 7 (US5) parallelism
```
T032 (job handler) ──┐
T034 (api.ts)      ──┤→ T033 (scheduler) → T035 → T036 → T037
T035 (hook)        ──┘
```

---

## Implementation Strategy

### MVP (User Story 1 + 2 only — Phases 1–4)

1. Phase 1: Setup (T001–T005)
2. Phase 2: Backend module complete (T006–T015)
3. Phase 3: Calendar grid with navigation (T016–T022)
4. Phase 4: Event CRUD in the grid (T023–T026)
5. **STOP and VALIDATE**: Full calendar with create/edit/delete works end-to-end
6. Ship MVP

### Incremental Delivery

| Milestone | Phases | What users get |
|-----------|--------|----------------|
| MVP | 1–4 | Calendar grid, create/view/delete events |
| Reschedule | +5 | Drag events between days |
| Color UX | +6 | Color picker + color chips |
| Notifications | +7 | Day-of and advance reminder banners |
| Settings | +8 | Customizable lead time (3/5/10 days) |
| Shipped | +9 | Tested, documented, production-ready |

---

## Notes

- [P] tasks operate on different files — safe to run in parallel within the same phase
- Each user story phase is independently demoed and validated before the next starts
- Backend is **fully complete** after Phase 2 — frontend phases add no new backend code except Phase 7 (job) and Phase 8 (uses existing endpoints)
- The drag-and-drop (`@dnd-kit`) installation in T002 requires explicit approval before running (P26 — no new packages without user sign-off)
- Color class mapping in T031 must use a static lookup object, not dynamic class concatenation (Tailwind purges dynamic classes)
- The daily cron in T033 uses `upsertJobScheduler` (idempotent) — safe to call on every app restart
