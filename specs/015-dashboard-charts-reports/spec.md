# Feature Specification: Dashboard Charts & Reports

**Feature Branch**: `015-dashboard-charts-reports`

**Created**: 2026-07-07

**Status**: Draft

**Input**: User description: "phân tích dashboard bảng điều khiển, cần thêm có chart để nhìn biểu đồ trực quan 1 số thông tin cần thiết. và sẵn dùng làm chức năng report báo cáo biểu đồ."

---

## Context: Current Dashboard State

The existing dashboard (`DashboardPage`) shows only 4 static number cards: total users, role count, a static "System" label, and a static "Active" status. There are no trends, no charts, and no way to understand system health over time. This feature upgrades the dashboard with real-time visual charts and adds a dedicated Reports page for time-range analytics.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Visual Dashboard Overview (Priority: P1)

An admin opens the dashboard and immediately sees visual charts showing system health at a glance: a user registration trend line, a storage usage breakdown, a job success/failure distribution, and a notification delivery chart. Numbers no longer stand alone — they are understood in context of history and proportions.

**Why this priority**: The dashboard is the first screen after login. Empty number cards provide no insight. Charts turn raw counts into actionable information and are the minimum required upgrade.

**Independent Test**: Deploy only the dashboard chart panels without the Reports page. An admin should be able to log in, see at least 3 charts with real data, and understand user growth, storage usage, and system activity without navigating away.

**Acceptance Scenarios**:

1. **Given** an admin is logged in, **When** they open the dashboard, **Then** they see a line chart of new user registrations grouped by day for the last 30 days.
2. **Given** files are uploaded across multiple providers, **When** the admin views the dashboard, **Then** a donut/pie chart shows storage usage breakdown by file category (image, document, video, audio) with byte counts.
3. **Given** background jobs have been running, **When** the admin views the dashboard, **Then** a bar chart shows job counts by status (success, failed, pending) for the last 7 days.
4. **Given** notifications have been sent, **When** the admin views the dashboard, **Then** a horizontal bar or stacked chart shows notification delivery count per channel (in-app, email, push, SMS).
5. **Given** no data exists yet (fresh install), **When** the admin views the dashboard, **Then** each chart shows an empty state message ("No data yet") rather than a blank/broken chart.
6. **Given** the admin is viewing the dashboard, **When** they hover over a chart data point, **Then** a tooltip shows the exact value and date/label.

---

### User Story 2 — Summary KPI Strip Upgrade (Priority: P1)

The existing 4 static stat cards are replaced by a richer KPI strip that shows: Total Users + new this week, Total Files + total storage size, Active Notifications (last 24h), and Job Success Rate (last 24h). Each card shows a trend indicator (up/down/flat arrow with percentage change vs prior period).

**Why this priority**: The stat cards are already there and users expect them. Upgrading them with trend deltas requires the same data calls as the charts, so this comes for free. A "10% up vs last week" arrow on the user count card is far more useful than just "245".

**Independent Test**: After deployment, open the dashboard — all 4 stat cards must show numeric values AND a trend arrow (↑/↓/→) with a percentage. Can be validated independently of the chart panels.

**Acceptance Scenarios**:

1. **Given** 10 new users registered this week vs 8 last week, **When** the admin views the KPI strip, **Then** the Users card shows total count with "↑ 25% vs last week".
2. **Given** storage used decreased (e.g., files deleted), **When** the admin views the storage card, **Then** the Storage card shows "↓ 5% vs last week" in red/warning color.
3. **Given** the trend cannot be computed (first week of data), **When** the admin views the KPI strip, **Then** no trend arrow is shown — just the absolute value.

---

### User Story 3 — Dedicated Reports Page (Priority: P2)

A new "Reports" section in the sidebar lets admins select a report type (User Activity, Storage Analysis, Notification Delivery, Job Performance) and a time range (last 7 days, last 30 days, last 90 days, custom date range). The page renders a full-page chart with a data table below it. Admins can export the table data to Excel.

**Why this priority**: The dashboard charts are snapshots; the Reports page is where deeper analysis happens. It reuses the chart data infrastructure from P1 with added time-range controls and export capability.

**Independent Test**: Navigate to Reports → select "User Activity" → choose "Last 30 days" → verify a chart and table appear with data. Export to Excel and verify the file contains the data rows.

**Acceptance Scenarios**:

1. **Given** the admin navigates to Reports, **When** they select "User Activity" and "Last 30 days", **Then** a line chart shows daily new user registrations for the selected period, with a table below showing date, new users, and cumulative total.
2. **Given** the admin selects a report, **When** they change the time range from 30 to 90 days, **Then** the chart and table update immediately without a full page reload.
3. **Given** a report is displayed, **When** the admin clicks "Export to Excel", **Then** a `.xlsx` file is downloaded with columns matching the table, and a summary row at the top.
4. **Given** the admin selects a custom date range of 2026-01-01 to 2026-03-31, **When** they apply it, **Then** the chart shows data for that exact period.
5. **Given** an admin with read-only role (no admin permissions) opens Reports, **When** they access the page, **Then** they can view charts but the Export button is hidden (export requires manage permission).

---

### User Story 4 — Audit Log Activity Chart (Priority: P2)

The existing Audit Log page gets an activity heat map or bar chart at the top showing event frequency per day for the last 30 days. This gives a quick sense of "busy" vs "quiet" days before scrolling through the log table.

**Why this priority**: Audit logs are paginated text — hard to see patterns. A chart on the audit log page makes it immediately obvious if a particular day had unusual activity (e.g., mass permission changes, many failed logins).

**Independent Test**: Open Audit Log page → verify a bar chart appears above the table showing event counts per day for the last 30 days. Chart and table are independent; the chart does not affect table pagination.

**Acceptance Scenarios**:

1. **Given** audit log has entries, **When** the admin opens the Audit Log page, **Then** a bar chart shows daily event counts for the past 30 days above the log table.
2. **Given** the admin filters the audit log by action type (e.g., "login"), **When** the filter is applied, **Then** the chart updates to show only events matching that action type.
3. **Given** a day has zero events, **When** the chart renders, **Then** that day appears with a 0-height bar (no gap in the chart).

---

### Edge Cases

- What happens when a chart time range returns 0 data points? → Show empty state with a descriptive message, not a blank/broken chart.
- What happens when the user has partial permissions (can view users but not storage)? → Only charts for data they can access are shown; others are hidden or shown with a permission notice.
- What happens if chart data API is slow (> 3 seconds)? → Show skeleton loading animation while data loads; do not block the rest of the page.
- What happens if exported Excel file has 10,000+ rows? → Server generates the file server-side and streams it; client shows a loading indicator during generation.
- What happens on mobile screens (< 768px)? → Charts stack vertically, each full-width; tooltips are touch-friendly.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The dashboard MUST display at least 4 visual charts: user registration trend, storage breakdown, job status distribution, and notification channel distribution.
- **FR-002**: Each dashboard chart MUST include a tooltip showing exact values when the user hovers/taps a data point.
- **FR-003**: Dashboard charts MUST auto-refresh every 5 minutes while the user remains on the page. The backend MUST cache analytics query results with a 5-minute TTL so that all concurrent users share the same pre-computed snapshot — the DB aggregate query executes at most once per 5-minute window, not once per user per refresh.
- **FR-004**: The KPI stat cards MUST show a trend indicator (percentage change vs prior equivalent period) alongside the absolute value.
- **FR-005**: The system MUST provide a dedicated Reports page accessible from the main navigation sidebar.
- **FR-006**: The Reports page MUST support at least 4 report types: User Activity, Storage Analysis, Notification Delivery, Job Performance.
- **FR-007**: The Reports page MUST support time-range selection: Last 7 days, Last 30 days, Last 90 days, and a custom date-range picker. Report results MUST be cached server-side keyed by `{reportType}:{from}:{to}` with a 2-minute TTL, shared across all users requesting the same report and range combination.
- **FR-008**: Each report MUST render both a chart view and a data table below it showing the underlying values.
- **FR-009**: Users with appropriate permissions MUST be able to export any report table to Excel (.xlsx format).
- **FR-010**: The Audit Log page MUST display an activity frequency chart above the log table.
- **FR-011**: The audit log chart MUST respond to the same filters applied to the log table (action type, user).
- **FR-012**: All chart data MUST be sourced from new dedicated analytics API endpoints that aggregate data by time period — chart data MUST NOT be derived from paginated list endpoints.
- **FR-013**: Empty states MUST be handled gracefully — no chart should render as blank or throw an error when there is no data.
- **FR-014**: Charts MUST be accessible (screen-reader compatible, color contrast meets WCAG AA, no color-only encoding of information).
- **FR-015**: The Reports page and dashboard charts MUST be protected by role-based access — users without analytics permission cannot access raw data endpoints.
- **FR-016**: Analytics results MUST be cached in the existing Redis instance. Dashboard chart data: TTL 5 minutes, key `analytics:dashboard:{metric}`. Report data: TTL 2 minutes, key `analytics:report:{type}:{from}:{to}`. Cache MUST be shared across all backend process instances so that horizontal scaling does not multiply DB aggregate query load.

### Key Entities

- **ChartDataPoint**: A time-stamped metric value — `{date: date, value: number, label?: string}`
- **ReportDefinition**: Defines a report type — `{id, name, description, availableMetrics, defaultTimeRange}`
- **TimeRange**: A selected period — `{preset: '7d'|'30d'|'90d'|'custom', from: date, to: date}`
- **KPIMetric**: A dashboard KPI card value — `{label, current: number, previous: number, unit: string}`
- **ReportExport**: Represents an Excel export request — `{reportType, timeRange, requestedBy, format: 'xlsx'}`
- **AnalyticsCacheEntry**: A Redis-stored result — `{key: string, data: ChartDataPoint[], cachedAt: date, ttlSeconds: number}`

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admin can understand user growth trend without leaving the dashboard — measured by task completion rate ≥ 90% in usability test ("find how many new users joined this week").
- **SC-002**: Dashboard page fully loads with all charts populated within 3 seconds on a standard connection.
- **SC-003**: Reports page renders the selected chart within 2 seconds of changing time range. Cache hits (same report+range requested within 2 minutes) MUST respond in under 500ms; cache misses (first query for a new combination) MUST respond in under 2 seconds.
- **SC-004**: Excel export for any 90-day report completes and downloads within 10 seconds.
- **SC-005**: All charts pass WCAG AA color contrast validation.
- **SC-006**: Dashboard charts auto-refresh without causing visible page flicker or losing user scroll position. With N concurrent admin users, the backend issues at most 1 analytics DB query per 5-minute window (not N queries), validated by checking DB query logs under simulated concurrent load.
- **SC-007**: 100% of chart components handle the empty-data case without console errors or blank renders.
- **SC-008**: The Reports page covers at least 4 distinct data domains (users, storage, notifications, jobs) from day 1.

---

## Assumptions

- The analytics data will be aggregated server-side (not computed in the browser from raw list endpoints) to handle large datasets efficiently.
- The dashboard charts default to showing the last 30 days; the KPI trend compares current week vs prior week.
- Reports page access requires the same permission as admin settings (`admin` role or equivalent); read-only dashboard charts are visible to all authenticated users with basic access.
- Mobile support is included (responsive charts) but the Reports export feature is desktop-primary.
- Chart library selection is a planning decision; the spec does not prescribe a specific library.
- The existing Excel export infrastructure (from spec 003-export-user-excel) MUST be reused for report exports.
- Real-time WebSocket-based chart updates are out of scope for v1; polling-based auto-refresh is sufficient.
- Historical data before this feature is deployed will be included in charts if the underlying data was already stored (e.g., users.created_at, files.created_at, audit_logs.created_at already exist in the database).

---

## Clarifications

### Session 2026-07-07

- Q: Should analytics query results be cached server-side so all concurrent users share the same pre-computed result, or should each request hit the DB fresh? → A: Server-side TTL cache (5-minute TTL, shared across all users). All users see the same snapshot; the backend executes at most one aggregate query per 5-minute window regardless of how many users are on the dashboard.
- Q: On the Reports page, when the user changes the time range or report type, should the system always fetch fresh data or serve from cache? → A: Keyed cache — cache key = `{reportType}:{from}:{to}`, TTL 2 minutes. Changing time range automatically produces a new cache key and triggers a fresh query only if that combination isn't cached yet. Shared across all users viewing the same report+range.
- Q: Where should the analytics cache live — Redis, in-process Map, or DB materialized view? → A: Reuse the existing Redis instance (already running for BullMQ). Cache is shared across all backend process instances, so horizontal scaling does not multiply DB query load.
