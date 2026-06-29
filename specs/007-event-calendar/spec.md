# Feature Specification: Event Calendar

**Feature Branch**: `007-event-calendar`

**Created**: 2026-06-29

**Status**: Draft

**Input**: User description: "tạo tính năng lịch sự kiện, có thể thêm nhiều sự kiện trong ngày, điều chỉnh drag, kéo thả để chuyển sự kiện move sang ngày khác. có thể tag thêm color màu để phân loại sự kiện, view calendar theo tháng tự biết được số ngày của tháng, có thể next để chuyển sang tháng mới để xem, hay quay lùi tháng xem lại. đến ngày sự kiện có notification thông báo. có thể setting cài đặt thông báo sự kiện sớm như thông báo trước 3 ngày hoặc 5 , 10 ngày tuỳ setting,"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - View and Navigate Monthly Calendar (Priority: P1)

A user opens the calendar page and sees the current month displayed in a grid showing all days with their correct dates. They can click "Next" to move to the following month or "Previous" to go back, with the calendar automatically recalculating days for each month.

**Why this priority**: The calendar grid is the core interface — every other feature depends on it being visible and correct. Without this, no other functionality is accessible.

**Independent Test**: Can be fully tested by opening the calendar page and verifying the correct days appear for the current month, then navigating forward and backward between months to confirm day counts update correctly.

**Acceptance Scenarios**:

1. **Given** a user is on the calendar page, **When** the page loads, **Then** the current month and year are displayed in the header, and the grid shows the correct number of days (e.g., 28, 29, 30, or 31) aligned to the correct weekday.
2. **Given** a user is viewing any month, **When** they click "Next Month", **Then** the calendar transitions to the next month with the correct day count and layout.
3. **Given** a user is viewing any month, **When** they click "Previous Month", **Then** the calendar transitions to the previous month with the correct day count and layout.
4. **Given** a user is viewing February in a leap year, **When** the calendar renders, **Then** 29 days are displayed.

---

### User Story 2 - Create and View Events on Specific Days (Priority: P1)

A user clicks on any day in the calendar to add one or more events. Each event has a title and a color label. Multiple events can exist on the same day, and they are all displayed within that day's cell.

**Why this priority**: Creating and viewing events is the fundamental value of an event calendar — without this, the calendar is just a date grid.

**Independent Test**: Can be tested by creating two events on the same day, then verifying both appear within that day's cell on the calendar.

**Acceptance Scenarios**:

1. **Given** a user is viewing the calendar, **When** they click on a day cell, **Then** a form appears to enter event details (title and color tag).
2. **Given** a user completes the event form, **When** they submit it, **Then** the event appears in the corresponding day cell with the chosen color indicator.
3. **Given** a day already has one event, **When** a user adds a second event to the same day, **Then** both events are visible in that day's cell without hiding each other.
4. **Given** a day has multiple events, **When** the user views the calendar, **Then** all events are listed or stacked within that day's cell.

---

### User Story 3 - Drag and Drop Events Between Days (Priority: P2)

A user can click and hold an event, then drag it to a different day on the calendar. When released, the event moves to the target day and is saved in its new position.

**Why this priority**: Drag-and-drop rescheduling is a key interaction that saves users from deleting and re-creating events, significantly improving the scheduling experience.

**Independent Test**: Can be tested independently by creating an event, dragging it to a different day, and verifying the event now appears on the target day and no longer on the original day.

**Acceptance Scenarios**:

1. **Given** an event exists on a day, **When** the user drags it to a different day cell, **Then** the event appears on the target day and is removed from the original day.
2. **Given** a user is dragging an event, **When** they hover over a valid target day, **Then** the target day provides a visual indicator that a drop is possible.
3. **Given** a user drags an event and releases it outside any day cell, **When** the drop is cancelled, **Then** the event returns to its original day unchanged.
4. **Given** a target day already has events, **When** another event is dropped onto it, **Then** all events (existing and newly dropped) are shown together on that day.

---

### User Story 4 - Color Tag Events for Categorization (Priority: P2)

When creating or editing an event, the user can select from a predefined set of color labels to categorize the event (e.g., work, personal, urgent). The chosen color is displayed as a visual indicator on the event in the calendar.

**Why this priority**: Color categorization helps users quickly scan and differentiate event types, providing value to users who manage multiple categories of activities.

**Independent Test**: Can be tested by creating events with different color tags and verifying each event displays its assigned color consistently on the calendar.

**Acceptance Scenarios**:

1. **Given** a user is creating or editing an event, **When** they open the color picker, **Then** a set of distinct color options is presented.
2. **Given** a user selects a color and saves the event, **When** the event appears on the calendar, **Then** the event displays a visible indicator in the chosen color.
3. **Given** multiple events on the same day with different colors, **When** the user views the calendar, **Then** each event's color indicator is clearly distinguishable.

---

### User Story 5 - Receive Notifications on Event Day (Priority: P3)

When an event's date arrives, the user receives an in-app notification alerting them that they have an event today.

**Why this priority**: Day-of notifications close the loop between scheduling and awareness, making the calendar actionable rather than just a record.

**Independent Test**: Can be tested independently by creating an event for today's date and verifying that a notification appears indicating the event is today.

**Acceptance Scenarios**:

1. **Given** an event exists for today's date, **When** the user opens the application or the calendar, **Then** a notification is displayed indicating the event is happening today.
2. **Given** multiple events exist for today, **When** notifications trigger, **Then** the user is notified of all events occurring today.
3. **Given** no events exist for today, **When** the user opens the application, **Then** no notification is shown.

---

### User Story 6 - Configure Advance Notification Lead Time (Priority: P3)

A user can open notification settings and choose how many days in advance they want to be reminded before an event. The supported options include at least 3, 5, and 10 days in advance, and the setting applies to all future notifications.

**Why this priority**: Advance notifications enable proactive planning, particularly for events that require preparation. Settings allow personal preference flexibility.

**Independent Test**: Can be tested independently by setting a 3-day advance notice, creating an event 3 days from now, and verifying a notification appears today.

**Acceptance Scenarios**:

1. **Given** a user opens notification settings, **When** they view the advance reminder options, **Then** they can select from at least: 3 days, 5 days, or 10 days before the event.
2. **Given** a user selects 5 days advance notice and saves, **When** an event is 5 days away, **Then** a notification is displayed reminding the user of the upcoming event.
3. **Given** a user changes the advance setting from 5 to 10 days, **When** a new check occurs, **Then** notifications for events within 10 days are triggered.
4. **Given** the user has set an advance notice, **When** the event date itself arrives, **Then** a day-of notification is also displayed (in addition to the advance notice).

---

### Edge Cases

- What happens when a user drags an event to the same day it already belongs to?
- How does the calendar handle months with 28, 29, 30, or 31 days (correct rendering at boundaries)?
- What happens when an event title is very long and overflows the day cell?
- How does the system handle timezone differences if the user's local time differs from the server time?
- What happens if a user has set advance notifications and they reschedule an event — does the notification update accordingly?
- If the user does not open the app on the notification trigger day, the background job still marks the notification as pending; the user sees it on their next login and must manually dismiss it. If by that time the event date has already passed, the background job will have auto-removed the pending notification — the user will not be shown a stale alert.

## Clarifications

### Session 2026-06-29

- Q: Are events private per user, or can users see each other's events? → A: Each user has their own private calendar; events are strictly scoped to the individual user and are completely invisible to all other users. No sharing or collaborative calendar features in v1.
- Q: Should the system run a scheduled background job to scan upcoming events for notifications, or only check when the user opens the app? → A: Hybrid — a lightweight background job runs daily to mark events as "due for notification"; actual delivery happens in-app the next time the user opens the application.
- Q: What is the allowed dependency boundary for the calendar/events module? → A: Standalone business module — may import from common/ (shared utilities, middleware, response helpers) and the auth/user identity layer only; zero imports from other feature modules.
- Q: How should the calendar treat events whose dates have already passed? → A: Past events remain fully visible when navigating to previous months — no automatic hiding, archiving, or deletion.
- Q: Should an event support additional fields beyond title and color tag? → A: Yes — title and color tag (required) plus an optional short description/note and an optional time of day.
- Q: How should in-app notifications be dismissed? → A: Manual dismiss — user must click to close each notification; the daily background job auto-clears any pending notifications whose event date has already passed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to view the current month in a grid calendar layout showing all days correctly aligned by weekday.
- **FR-002**: Users MUST be able to navigate to the next or previous month, with the calendar automatically displaying the correct day count for each month.
- **FR-003**: Users MUST be able to create one or more events on any calendar day by selecting a day cell.
- **FR-004**: Each event MUST have a title (required) and a color category label (required); it MAY also include an optional short description/note and an optional time of day.
- **FR-005**: Multiple events on the same day MUST all be visible within that day's calendar cell.
- **FR-006**: Users MUST be able to drag an event from one day and drop it onto a different day to reschedule it.
- **FR-007**: The system MUST persist the event's new day after a drag-and-drop move.
- **FR-008**: Users MUST be able to assign a color tag to each event from a predefined palette of distinct colors.
- **FR-009**: The system MUST display an in-app notification on the day an event is scheduled.
- **FR-010**: Users MUST be able to configure advance notification lead time, selecting from at least: 3 days, 5 days, or 10 days before the event date.
- **FR-011**: A background job MUST run on a daily schedule, scan all upcoming events across all users, and mark any event within the user's configured lead-time window as "pending notification".
- **FR-011b**: When a user opens the application, the system MUST check for any pending notifications and display them immediately in-app.
- **FR-011c**: Each in-app notification MUST require explicit user dismissal (a close/dismiss action); notifications do NOT auto-clear on page load.
- **FR-011d**: The daily background job MUST automatically remove pending notifications for events whose date has already passed, so stale alerts never appear to the user.
- **FR-012**: Notification settings MUST persist across sessions and apply globally to all events.
- **FR-013**: Users MUST be able to edit or delete an existing event.
- **FR-014**: The system MUST enforce strict data isolation — a user can only view, create, modify, and delete their own events; no user can access or discover another user's events.

### Key Entities

- **Event**: Represents a scheduled item owned exclusively by one user. Required fields: title, date, color tag, owner reference, created/updated timestamps. Optional fields: short description/note, time of day. Events are never shared between users. Past events remain stored and visible indefinitely — no automatic expiry or deletion.
- **Color Tag**: A predefined category label represented by a color; used to visually classify events.
- **Notification Setting**: A user-level preference storing the configured advance notification lead time (in days).
- **Notification**: An in-app alert linked to a specific event. States: `pending` (marked by background job, not yet seen), `displayed` (shown to user, awaiting dismissal), `dismissed` (user explicitly closed it). The background job also auto-removes `pending` notifications for events whose date has already passed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can create a new event in under 30 seconds from clicking a day cell to the event appearing on the calendar.
- **SC-002**: Users can reschedule an event via drag-and-drop in under 5 seconds without losing any event data.
- **SC-003**: The calendar correctly renders the number of days for any month (including February in leap and non-leap years) 100% of the time.
- **SC-004**: Users receive an advance notification at least once within the configured lead time window before each upcoming event.
- **SC-005**: Notification settings changes take effect for all subsequent notification checks without requiring re-entry of event data.
- **SC-006**: 90% of users can navigate to a target month within 2 clicks without consulting help documentation.
- **SC-007**: All events on a given day remain visible simultaneously in the day cell without any event being hidden by default.

## Module Boundary

The calendar/events feature is implemented as a **standalone business module** within the modular monolith:

- **Allowed dependencies**: `common/` (shared utilities, middleware, response helpers) and the auth/user identity layer (for ownership enforcement).
- **Prohibited dependencies**: No imports from any other feature module (e.g., users profile details beyond identity, export, maintenance, etc.).
- The module exposes its own routes, service layer, and data access layer internally; other modules must not import directly from it.
- The background notification scanner is a job within this module's boundary and does not reach into other modules' data.

## Assumptions

- The calendar is a frontend-rendered component; all day-count logic is handled on the client.
- Users are authenticated before accessing the calendar — events are stored per user account with strict ownership enforcement.
- Events are private by design: no sharing, delegation, or visibility between users exists in v1.
- The predefined color palette consists of 5–8 distinct colors (exact palette determined during design/planning).
- Notifications are delivered as in-app alerts (browser or app notifications); email or SMS notifications are out of scope for v1.
- Notification delivery is hybrid: a daily background job marks events as "pending notification"; the pending alerts are then surfaced in-app the next time the user opens the application.
- Timezone is assumed to match the server's configured timezone for v1; per-user timezone support is out of scope.
- The drag-and-drop interaction is limited to days visible within the current month view; dragging across month boundaries is out of scope for v1.
- Event editing is accessible by clicking on an existing event; a modal or inline form appears.
- The notification setting is a single global preference per user (not per-event customization).
- Past events are never automatically hidden or deleted; users can manually delete events if needed.
