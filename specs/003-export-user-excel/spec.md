# Feature Specification: Export User List to Excel

**Feature Branch**: `003-export-user-excel`

**Created**: 2026-06-23

**Status**: Draft

**Input**: User description: "thêm chức năng export báo cáo user ra file Excel. xuất excel : ví dụ danh sách user."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Export Full User List (Priority: P1)

An administrator needs a complete snapshot of all users in the system for reporting, auditing, or sharing with management. They click an "Export Excel" button on the Users management page and immediately receive a downloadable `.xlsx` file containing all users with their key information.

**Why this priority**: This is the core request and delivers standalone value — an admin can audit all accounts without needing any other export capability.

**Independent Test**: Navigate to Users page → click "Export Excel" → file downloads with all visible columns populated for every non-deleted user.

**Acceptance Scenarios**:

1. **Given** the admin is on the Users management page, **When** they click "Export to Excel", **Then** a `.xlsx` file is downloaded immediately with columns: Full Name, Email, Username, Status, Roles, Created Date.
2. **Given** there are 0 users (edge case), **When** export is triggered, **Then** the file downloads with header row only and a note indicating no data.
3. **Given** there are 500+ users, **When** export is triggered, **Then** all users are included in the file without truncation.

---

### User Story 2 — Export Filtered User List (Priority: P2)

An administrator has already applied a search or status filter on the Users page and wants to export only the filtered results — for example, only "Suspended" users or users matching a search term.

**Why this priority**: Reduces the time an admin spends manually filtering the exported file. Filtered exports cover 80% of real reporting needs.

**Independent Test**: Apply status filter "Suspended" → click "Export Excel" → downloaded file contains only suspended users.

**Acceptance Scenarios**:

1. **Given** the admin has filtered users by status "Suspended", **When** they click "Export Excel", **Then** the file contains only suspended users, not the full list.
2. **Given** the admin has searched for "nguyen", **When** they click "Export Excel", **Then** the file contains only users whose name or email matches "nguyen".
3. **Given** no filter is active, **When** they click "Export Excel", **Then** all users are exported (same as Story 1).

---

### User Story 3 — Export with Visible Feedback (Priority: P3)

While the export is being generated (especially for large datasets), the admin sees clear loading feedback so they know the system is working. Once complete, a success toast notification confirms the file was downloaded.

**Why this priority**: UX polish — prevents confusion when exporting large lists.

**Independent Test**: Trigger export with 1000+ users → button shows loading state → file downloads → success toast appears.

**Acceptance Scenarios**:

1. **Given** the export is in progress, **When** the user waits, **Then** the Export button shows a loading indicator and is disabled to prevent duplicate requests.
2. **Given** the export completes successfully, **When** the file downloads, **Then** a toast notification confirms "Export successful — X users exported".
3. **Given** the export fails (network error), **When** the error occurs, **Then** a toast notification shows a descriptive error message and the button returns to its normal state.

---

### Edge Cases

- What happens when the user list has 0 entries after filtering? → File downloads with header row only.
- What if the user does not have permission to view all users? → Export button is hidden; attempting via direct API returns 403.
- What happens when the file contains special characters (e.g., Vietnamese names with diacritics)? → File must be UTF-8 encoded and display correctly when opened in Excel.
- What if the export takes too long? → Request times out after 30 seconds and a friendly error message is shown.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide an "Export to Excel" button on the Users management page, visible only to users with the `user.export` permission.
- **FR-002**: Clicking the export button MUST initiate a download of a `.xlsx` file named `users-export-YYYY-MM-DD.xlsx`.
- **FR-003**: The exported file MUST contain the following columns in order: No., Full Name, Email, Username, Status, Roles, Created Date.
- **FR-004**: If a search term or status filter is active on the Users page, the export MUST apply the same filters (export what is shown, not all records).
- **FR-005**: The export MUST include all matching users regardless of the current pagination page (not just the current page view).
- **FR-006**: The exported file MUST correctly encode Vietnamese and other Unicode characters so they render correctly in Excel.
- **FR-007**: The Export button MUST show a loading state while the file is being generated and MUST be disabled to prevent duplicate requests.
- **FR-008**: On successful download, the system MUST display a success notification showing the count of exported users.
- **FR-009**: On failure, the system MUST display a descriptive error notification and restore the Export button to its default state.
- **FR-010**: The export action MUST be recorded in the audit log with the actor ID, timestamp, filter parameters used, and the number of rows exported.

### Key Entities

- **User Export Request**: Triggered by an admin; carries optional filter parameters (search term, status). Returns a binary file stream.
- **Exported Row**: One row per user — Full Name, Email, Username, Status (human-readable), Roles (comma-separated role names), Created Date (formatted `DD/MM/YYYY`).
- **Audit Log Entry**: Records who exported, when, what filters were applied, and how many records were included.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin can trigger and receive an Excel export of the full user list within 5 seconds for up to 1,000 users.
- **SC-002**: The exported file opens correctly in Microsoft Excel and WPS Office without encoding errors for names containing Vietnamese characters.
- **SC-003**: 100% of users matching the active filter are present in the exported file — no records are omitted due to pagination.
- **SC-004**: The Export button is visually disabled and shows a loading indicator within 200ms of being clicked, preventing accidental duplicate downloads.
- **SC-005**: Every export action appears in the Audit Log with the correct actor, timestamp, and row count within 1 second of file delivery.
- **SC-006**: An admin without the `user.export` permission cannot see or access the export functionality (button absent, API returns 403).

---

## Assumptions

- Only administrators (users with role `ADMIN` or `SUPER_ADMIN`, or those with `user.export` permission) can access the export feature.
- The export is synchronous for up to 10,000 users; async job queuing for larger datasets is out of scope for this version.
- The export format is `.xlsx` (Excel 2007+). CSV and PDF exports are out of scope.
- Date values in the export are formatted as `DD/MM/YYYY` to match the Vietnamese locale convention used in the rest of the application.
- The Roles column displays role names (not codes) separated by commas (e.g., "Administrator, Regular User").
- Soft-deleted users are excluded from the export.
- The backend already has a paginated `listUsers` endpoint; the export endpoint will reuse the same query logic without pagination limits.
- A new permission code `user.export` will be introduced and assigned to `ADMIN` and `SUPER_ADMIN` roles by default.
