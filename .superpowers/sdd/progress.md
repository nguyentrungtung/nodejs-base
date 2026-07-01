# SDD Progress Ledger — 007-event-calendar

**Branch**: 007-event-calendar
**Baseline commit**: c23f29d
**Started**: 2026-06-29

## Task Status

<!-- Format: Task N: complete (commits BASE..HEAD, review clean) -->
<!-- Or: Task N: BLOCKED — reason -->

Task 1: complete (commits c23f29d..905e10f, review clean)
Task 2: complete (commits 905e10f..5e50977, review clean — 2 Important findings fixed: EventNotificationStatus constants, dismissNotification O(1) lookup)
  Minor findings noted (not blocking): findByMonth missing timeOfDay secondary sort; any types in mappers; no UUID param validation on /:id routes
Task 3: complete (commits 5e50977..25d8eaf, review clean — 3 rounds of fixes: i18n keys, error guard, wired CalendarGrid to useCalendar hook)
Task 4: complete (commits 25d8eaf..1bd0184, review clean)
  Minor findings noted: useEffect stale closure in EventFormModal (latent, not current bug); duplicate color lookup tables; div-role-button pattern
Task 5: complete (commits 1bd0184..b33a4b1, review clean — 1 Critical fix: handleDragEnd guard comparing UUID vs date string)
Task 6: complete (commits b33a4b1..cd7dadc, review clean — Critical: upsert no longer resets dismissed status; I1: Queue closed on shutdown; I2: barrel import)
  Minor noted: single dismiss mutation disables all buttons during pending (M1 — acceptable UX tradeoff)
Task 7: complete (commits cd7dadc..eae302f, review clean — Important: quickstart Scenario D updated 403→404 with info-hiding note; CHANGELOG count fixed)
  Minor noted: processEventNotifications has no unit tests (jobs.ts); integration test filename differs from tasks.md spec

ALL TASKS COMPLETE — Feature 007-event-calendar fully implemented and reviewed.

## Final whole-branch review
Commit range: c23f29d..9331ae8 (14 commits)
Verdict: Ready to merge
Important fix applied: DTO types now derived from Zod schema inference (no duplication)
Remaining minor findings (acceptable, tracked for follow-up):
  - findByMonth missing secondary timeOfDay sort
  - Notification scanner timezone skew (UTC assumption on server)
  - N+1 in job loop (acceptable at personal-calendar scale)
  - GET /api/v1/events/:id + fetchEvent are dead code (YAGNI)
  - Zod validation returns 422, OpenAPI documents 400 (project-wide issue, not this branch)
  - repository.update/softDelete scoped by id only (service pre-checks ownership)
  - List responses omit pagination meta (bounded month query, acceptable)

