# Tasks: Dashboard Charts & Reports

**Input**: Design documents from `specs/015-dashboard-charts-reports/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/openapi-analytics.yaml ✅ | quickstart.md ✅

**Chart library**: Recharts 2.x (see research.md Decision 1)
**Cache**: Redis TTL — dashboard 5 min, reports 2 min keyed by `{type}:{from}:{to}` (see research.md Decision 2)
**No new DB migrations** — all queries on existing tables (see data-model.md)

## Format: `[ID] [P?] [Story] Description — file path`

- **[P]**: Can run in parallel (touches different files, no incomplete dependencies)
- **[US#]**: Which user story this belongs to (from spec.md)
- **No [P] = sequential** — must complete before the next task starts

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install dependencies and scaffold empty files. No user story work begins until Phase 2 is complete.

- [X] T001 Install Recharts in frontend: run `cd frontend && npm install recharts` — `frontend/package.json`
- [X] T002 Add `analytics.view` and `analytics.export` permissions to RBAC seeder — `backend/prisma/seeds/01_permissions.ts`
- [X] T003 [P] Create backend analytics module: create empty files `analytics.types.ts`, `analytics.schema.ts`, `analytics.repository.ts`, `analytics.service.ts`, `analytics.controller.ts`, `analytics.routes.ts`, `index.ts` in `backend/src/modules/analytics/`
- [X] T004 [P] Create frontend analytics entity layer: create empty files `analytics.types.ts`, `analytics.api.ts`, `index.ts` in `frontend/src/entities/analytics/`
- [X] T005 [P] Create frontend shared chart components directory: create `frontend/src/shared/ui/charts/` with empty files `ChartCard.tsx`, `TrendLineChart.tsx`, `CategoryBarChart.tsx`, `ProportionDonutChart.tsx`, `index.ts`

**Checkpoint**: All empty file scaffolds exist. `npm install` completed. Proceed to Phase 2.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Backend analytics module skeleton — types, validation, cache helper, routing. MUST be complete before any user story implementation.

⚠️ **CRITICAL**: Complete all Phase 2 tasks before beginning Phase 3.

- [X] T006 Implement all domain types in `backend/src/modules/analytics/analytics.types.ts`: `ChartDataPoint`, `CategoryDataPoint`, `KPIMetric`, `DashboardChartsData`, `ReportData`, `TimeRange`, `AnalyticsCacheEntry` — see `data-model.md` for exact field definitions
- [X] T007 [P] Implement Zod validation schemas in `backend/src/modules/analytics/analytics.schema.ts`: `TimeRangeSchema` (validates `from` + `to` as ISO dates, from < to, max range 365 days), `ExportReportSchema` (reportType enum + from + to)
- [X] T008 Implement `getCached<T>(key: string, ttl: number, fetch: () => Promise<T>): Promise<T>` helper at the top of `backend/src/modules/analytics/analytics.service.ts`. Uses `getRedis()` from `../../common/cache/redis`. SET key as JSON string with `EX ttl`. On Redis error, fall through to `fetch()` (graceful degradation).
- [X] T009 Implement MIME → category mapping helper `getMimeCategory(mimeType: string): string` in `backend/src/modules/analytics/analytics.service.ts`. Maps `image/*` → `image`, `video/*` → `video`, `audio/*` → `audio`, `application/pdf` + `application/vnd.ms-*` + `application/msword` → `document`, `text/*` → `text`, everything else → `other`
- [X] T010 Implement `fillDateGaps(rows: {date: Date, count: bigint}[], from: Date, to: Date): ChartDataPoint[]` helper in `backend/src/modules/analytics/analytics.service.ts`. Builds ISO date range array using a for loop (one entry per day). Merges DB rows via a Map keyed by `YYYY-MM-DD`. Days with no DB row get `value: 0`.
- [X] T011 Create `backend/src/modules/analytics/analytics.controller.ts` — full implementation (not stub), all endpoints wired
- [X] T012 Create `backend/src/modules/analytics/analytics.routes.ts`: wire all routes. All routes: `authMiddleware` + `requirePermission('analytics.view')`.
- [X] T013 Register analytics router in `backend/src/app.ts`: `safeRegister(app, '/api/v1/analytics', './modules/analytics/analytics.routes', 'analyticsRouter')`
- [X] T014 Create `backend/src/modules/analytics/index.ts` barrel: export all public service functions and domain types needed by other modules

**Checkpoint**: Backend compiles (`npx tsc --noEmit` passes). All analytics routes return 501. Proceed to Phase 3.

---

## Phase 3: User Story 1+2 — Visual Dashboard Charts + KPI Strip (Priority: P1) 🎯 MVP

**Goal**: Admin opens the dashboard and sees 4 visual charts + 4 KPI cards with trend arrows.

**Independent test**: `curl -s http://localhost:3000/api/v1/analytics/dashboard -H "Authorization: Bearer $TOKEN"` returns 200 with `userRegistrations`, `storageByCategory`, `jobsByStatus`, `notificationsByChannel` arrays. `curl http://localhost:3000/api/v1/analytics/kpis` returns 4 KPI objects each with `trend`, `changePercent`, `current`, `previous`.

### Backend — Aggregate Queries

- [X] T015 Implement `analyticsRepo.getUserRegistrationTrend(from: Date, to: Date)` — `backend/src/modules/analytics/analytics.repository.ts`
- [X] T016 [P] [US1] Implement `analyticsRepo.getStorageByCategory()` — `backend/src/modules/analytics/analytics.repository.ts`
- [X] T017 [P] [US1] Implement `analyticsRepo.getNotificationsByChannel()` — `backend/src/modules/analytics/analytics.repository.ts`
- [X] T018 [P] [US1] Implement `analyticsRepo.getJobCountsByStatus()` (stub — BullMQ Redis-only) — `backend/src/modules/analytics/analytics.repository.ts`
- [X] T019 [US1] Implement `analyticsRepo.getKPIMetrics()` — `backend/src/modules/analytics/analytics.repository.ts`
- [X] T020 [US1] Implement `analyticsService.getDashboardCharts()` with Redis cache 5min — `backend/src/modules/analytics/analytics.service.ts`
- [X] T021 [P] [US2] Implement `analyticsService.getKPIs()` with Redis cache 5min — `backend/src/modules/analytics/analytics.service.ts`
- [X] T022 [US1] Implement `analyticsController.getDashboardCharts` and `analyticsController.getKPIs` — `backend/src/modules/analytics/analytics.controller.ts`

### Frontend — Shared Chart Primitives

- [X] T023 [P] [US1] Implement `frontend/src/shared/ui/charts/ChartCard.tsx`. Props: `title: string`, `description?: string`, `isLoading: boolean`, `isEmpty: boolean`, `emptyMessage?: string`, `children: ReactNode`, `className?: string`. Renders: (a) `animate-pulse` skeleton div when `isLoading`; (b) centered "No data yet" message when `isEmpty`; (c) `children` otherwise. Wraps in a `div` with Tailwind card styling matching existing dashboard card style.
- [X] T024 [P] [US1] Implement `frontend/src/shared/ui/charts/TrendLineChart.tsx`. Props: `data: {date: string, value: number}[]`, `color?: string` (default `#3b82f6`), `unit?: string`, `height?: number` (default 200). Uses Recharts `AreaChart` inside `ResponsiveContainer`. Include `XAxis` (show every 5th date label), `YAxis` (hidden), `Tooltip` (custom formatter showing date + value + unit), `Area` (fill with 20% opacity). Add `aria-label` on wrapper div.
- [X] T025 [P] [US1] Implement `frontend/src/shared/ui/charts/CategoryBarChart.tsx`. Props: `data: {label: string, value: number, color?: string}[]`, `orientation?: 'vertical'|'horizontal'` (default `vertical`), `unit?: string`, `height?: number` (default 200). Uses Recharts `BarChart`. Include `Tooltip`, `XAxis`/`YAxis`. For horizontal: swap axes. Map `color` prop to `fill` on each `Cell`.
- [X] T026 [P] [US1] Implement `frontend/src/shared/ui/charts/ProportionDonutChart.tsx`. Props: `data: {name: string, value: number, color?: string}[]`, `unit?: string`, `height?: number` (default 200). Uses Recharts `PieChart` with `innerRadius={60}` (donut). Include `Tooltip`, `Legend` (showing name + formatted value). Use `formatBytes` helper for byte values if `unit === 'bytes'`.
- [X] T027 [US1] Create `frontend/src/shared/ui/charts/index.ts`: export all 4 chart components. Add their exports to `frontend/src/shared/ui/index.ts` (append to existing exports).

### Frontend — Entity Layer

- [X] T028 [US1] Implement `frontend/src/entities/analytics/analytics.types.ts`: TypeScript interfaces mirroring `data-model.md` domain types — `ChartDataPoint`, `CategoryDataPoint`, `KPIMetric`, `DashboardChartsData`, `ReportData`, `TimeRange`, `ReportType`
- [X] T029 [P] [US1] Implement `frontend/src/entities/analytics/analytics.api.ts`: add `useDashboardCharts()` (GET `/api/v1/analytics/dashboard`, `staleTime: 5 * 60 * 1000`, `refetchInterval: 5 * 60 * 1000`) and `useKPIs()` (same TTL). Use `apiClient` from `@shared/api/client`.
- [X] T030 [US1] Create `frontend/src/entities/analytics/index.ts`: export types and hooks

### Frontend — Dashboard Feature

- [X] T031 [US2] Create `frontend/src/features/analytics-dashboard/KPIStrip.tsx`. Uses `useKPIs()`. Renders 4 cards in a responsive grid (`grid-cols-2 lg:grid-cols-4`). Each card: label, formatted value (use `Intl.NumberFormat` for counts, `formatBytes` for bytes), trend arrow (↑ green / ↓ red / → gray) with `changePercent` text. Show skeleton when loading. Show `—` for `changePercent: null`.
- [X] T032 [P] [US1] Create `frontend/src/features/analytics-dashboard/DashboardCharts.tsx`. Uses `useDashboardCharts()`. Renders 4 `ChartCard` wrappers each containing: (1) `TrendLineChart` for `userRegistrations`; (2) `ProportionDonutChart` for `storageByCategory` (unit: `bytes`); (3) `CategoryBarChart` for `jobsByStatus`; (4) `CategoryBarChart` orientation `horizontal` for `notificationsByChannel`. Each card shows `generatedAt` as "Updated at HH:mm" in subtitle.
- [X] T033 [US1] Create `frontend/src/features/analytics-dashboard/index.ts`: export `KPIStrip` and `DashboardCharts`
- [X] T034 [US1] Update `frontend/src/pages/DashboardPage.tsx`: import `KPIStrip` + `DashboardCharts` from `@features/analytics-dashboard`. Replace the existing 4 static stat cards with `<KPIStrip />`. Add `<DashboardCharts />` below the KPI strip. Keep any existing non-stat-card content.

**Checkpoint (US1+US2)**: Dashboard shows 4 charts and KPI trend arrows. Run quickstart scenarios A + B from `quickstart.md`.

---

## Phase 4: User Story 3 — Dedicated Reports Page (Priority: P2)

**Goal**: Admin selects report type + time range → sees chart + table → exports to Excel.

**Independent test**: `GET /api/v1/analytics/reports/user-activity?from=2026-06-07&to=2026-07-07` returns 30 gap-filled rows. `POST /api/v1/analytics/reports/export` with body `{reportType:'user-activity',from:'...',to:'...'}` streams a non-empty `.xlsx` file.

### Backend — Report Queries

- [X] T035 [US3] Implement `analyticsRepo.getUserActivityReport(from: Date, to: Date)` in `backend/src/modules/analytics/analytics.repository.ts`. Returns `{date: Date, count: bigint}[]`. Same GROUP BY DATE_TRUNC query as `getUserRegistrationTrend` plus cumulative total calculation in service layer.
- [X] T036 [P] [US3] Implement `analyticsRepo.getStorageReport(from: Date, to: Date)` in `backend/src/modules/analytics/analytics.repository.ts`. Returns storage bytes per MIME category for files uploaded in the date range.
- [X] T037 [P] [US3] Implement `analyticsRepo.getNotificationsReport(from: Date, to: Date)` in `backend/src/modules/analytics/analytics.repository.ts`. Returns count per channel for notifications created in the date range.
- [X] T038 [P] [US3] Implement `analyticsRepo.getJobsReport(from: Date, to: Date)` in `backend/src/modules/analytics/analytics.repository.ts`. Returns count per status. Check if DB table exists (same caveat as T018 for BullMQ).
- [X] T039 [US3] Implement `analyticsService.getReport(type: ReportType, from: Date, to: Date): Promise<ReportData>` in `backend/src/modules/analytics/analytics.service.ts`. Cache key: `analytics:report:${type}:${from.toISOString().slice(0,10)}:${to.toISOString().slice(0,10)}`, TTL 120s. Dispatches to the correct repo method based on `type`. Applies `fillDateGaps` for time-series reports. Adds `summary` object (total, new_this_period). Sets `generatedAt`.
- [X] T040 [US3] Implement `analyticsService.exportReport(type: ReportType, from: Date, to: Date): Promise<Buffer>` in `backend/src/modules/analytics/analytics.service.ts`. Calls `getReport()` to get data (no extra DB hit — uses cached result if available). Maps `ReportData.rows` to `ExportConfig<Row>` column definitions. Calls `buildExcel(config)` from `../../common/export`. Returns the resulting Buffer.
- [X] T041 [US3] Implement GET report endpoints and POST export in `backend/src/modules/analytics/analytics.controller.ts` (replace stubs from T011). For GET routes: validate with `TimeRangeSchema`, call `getReport`, return JSON. For POST export: validate with `ExportReportSchema`, call `exportReport`, set `Content-Disposition: attachment; filename="report-{type}-{from}-{to}.xlsx"`, `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, send buffer.

### Frontend — Reports Feature

- [X] T042 [US3] Add `useReport(type: ReportType, range: TimeRange): UseQueryResult<ReportData>` hook to `frontend/src/entities/analytics/analytics.api.ts`. Query key: `['report', type, range.from, range.to]`. `staleTime: 2 * 60 * 1000`. `enabled: !!range.from && !!range.to`.
- [X] T043 [US3] Create `frontend/src/features/analytics-reports/TimeRangePicker.tsx`. Props: `value: TimeRange`, `onChange: (range: TimeRange) => void`. Renders 3 preset buttons (7 days / 30 days / 90 days) + a custom date range input (two `<input type="date">` fields). On preset click: compute `{from, to}` from `subDays(new Date(), N)` using `date-fns`. On custom input: validate `from < to` before calling `onChange`.
- [X] T044 [P] [US3] Create `frontend/src/features/analytics-reports/ReportTable.tsx`. Props: `data: ReportData | undefined`, `isLoading: boolean`. Renders a `DataTable` (from `shared/ui/data-table`) with columns derived from the report type. Handles loading state (skeleton rows) and empty state.
- [X] T045 [P] [US3] Create `frontend/src/features/analytics-reports/ReportExportButton.tsx`. Props: `reportType: ReportType`, `range: TimeRange`, `disabled?: boolean`. Uses `apiClient.post('/api/v1/analytics/reports/export', {reportType, from, to}, {responseType:'blob'})`. On success: create `<a>` element with `URL.createObjectURL(blob)`, set `download` attribute, click it programmatically. Show `Loader2` spinner while request is in flight. Wraps `ExportButton` from `shared/ui`.
- [X] T046 [US3] Create `frontend/src/features/analytics-reports/ReportPanel.tsx`. Props: `reportType: ReportType`, `range: TimeRange`. Uses `useReport(reportType, range)`. Renders: chart (pick chart component based on reportType — `TrendLineChart` for user-activity/jobs, `CategoryBarChart` for notifications/storage), then `ReportTable`, then `ReportExportButton`. Wraps all in `ChartCard` (loading + empty state handled there).
- [X] T047 [US3] Create `frontend/src/features/analytics-reports/index.ts`: export `ReportPanel`, `TimeRangePicker`, `ReportExportButton`, `ReportTable`
- [X] T048 [US3] Create `frontend/src/pages/ReportsPage.tsx`. State: `selectedType: ReportType` (default `user-activity`), `range: TimeRange` (default last 30 days). Layout: page title "Reports", report type tabs (4 tabs using `Tabs`/`TabsList`/`TabsTrigger` from `shared/ui`), `TimeRangePicker`, `ReportPanel`. Wrap page in `Can` component checking `analytics.view` permission.
- [X] T049 [US3] Add `/reports` route to frontend router (check existing router file, typically `frontend/src/app/router.tsx` or similar). Add "Reports" nav item to `frontend/src/widgets/AppSidebar.tsx` using `BarChart2` icon from lucide-react. Guard with `analytics.view` permission using `Can`.

**Checkpoint (US3)**: Navigate to `/reports`, select "User Activity" + "Last 30 days" → chart and table render. Export button downloads `.xlsx`. Run quickstart scenarios C–F from `quickstart.md`.

---

## Phase 5: User Story 4 — Audit Log Activity Chart (Priority: P2)

**Goal**: Audit Log page shows a daily event frequency bar chart above the log table. Chart responds to action-type filter.

**Independent test**: Open Audit Log page → bar chart appears above table. Apply action filter "login" → chart counts change. `GET /api/v1/analytics/reports/audit-activity?from=...&to=...&action=login` returns filtered day counts.

### Backend

- [X] T050 [US4] Implement `analyticsRepo.getAuditActivity(from: Date, to: Date, action?: string): Promise<{date: Date, count: bigint}[]>` in `backend/src/modules/analytics/analytics.repository.ts`. Query `tbl_audit_logs` with optional `AND action = ${action}` clause. GROUP BY DATE_TRUNC day.
- [X] T051 [P] [US4] Implement `analyticsService.getAuditActivity(from: Date, to: Date, action?: string): Promise<ReportData>` in `backend/src/modules/analytics/analytics.service.ts`. Cache key includes action: `analytics:report:audit-activity:${from}:${to}:${action ?? 'all'}`. TTL 120s. Applies `fillDateGaps`.
- [X] T052 [US4] Implement `analyticsController.getAuditActivityReport` in `backend/src/modules/analytics/analytics.controller.ts` (replace stub). Reads optional `action` query param. Returns `ReportData`.

### Frontend

- [X] T053 [US4] Add `useAuditActivityChart(range: TimeRange, action?: string)` hook to `frontend/src/entities/analytics/analytics.api.ts`. Query key: `['audit-activity', range.from, range.to, action ?? 'all']`. `staleTime: 2 * 60 * 1000`.
- [X] T054 [US4] Create `frontend/src/features/audit-log/AuditActivityChart.tsx`. Props: `action?: string`. State: `range: TimeRange` (default last 30 days, fixed — not user-selectable on this page). Uses `useAuditActivityChart(range, action)`. Renders `ChartCard` wrapping `CategoryBarChart` (vertical bars, one per day). Shows zero-height bars for empty days (gap-filled by backend). Height: 160px (compact, sits above the log table).
- [X] T055 [US4] Update `frontend/src/pages/AuditLogPage.tsx` to render `<AuditActivityChart action={currentActionFilter} />` above the existing log table. Pass the current action filter value from the table's existing filter state into `AuditActivityChart`. Import from `@features/audit-log`.

**Checkpoint (US4)**: Audit Log page shows activity bar chart. Apply action filter → chart updates. Run quickstart scenario I from `quickstart.md`.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T056 Update constitution `shared/ui` component registry table in `.specify/memory/constitution.md`: add 4 new rows for `ChartCard`, `TrendLineChart`, `CategoryBarChart`, `ProportionDonutChart` following existing table format
- [X] T057 [P] Run `npx tsc --noEmit` in `backend/` and `frontend/` — fix any TypeScript errors before marking complete
- [ ] T058 [P] Run all quickstart scenarios A–I from `specs/015-dashboard-charts-reports/quickstart.md` — requires live dev server against the running dev server — all 9 must return expected status codes and response shapes
- [ ] T059 Verify Redis cache sharing: run `redis-cli monitor` while two browser tabs both open `/dashboard` — confirm `analytics:dashboard` key appears at most once per 5-minute window across both tabs (not once per tab)

---

## Dependency Graph

```
Phase 1 (T001–T005)
    │
    ▼
Phase 2 (T006–T014) — all must complete before Phase 3
    │
    ▼
Phase 3 (T015–T034) ──── can start Phase 4 (T035+) once T014 (controller stubs) done
    │                         │
    ▼                         ▼
Phase 5 (T050–T055) ◄── both Phase 3 and Phase 4 can run concurrently after Phase 2
    │
    ▼
Phase 6 (T056–T059) — final polish after all user stories done
```

**US3 and US4 are independent** — after Phase 2 is complete, Phase 4 and Phase 5 can be worked in parallel.

---

## Parallel Execution Examples

### Within Phase 3 (US1+US2) — after T014 complete:

```
T015 getUserRegistrationTrend
T016 getStorageByCategory          ← parallel
T017 getNotificationsByChannel     ← parallel
T018 getJobCountsByStatus          ← parallel
T019 getKPIMetrics                 ← after T015–T018
```

```
T023 ChartCard.tsx
T024 TrendLineChart.tsx            ← parallel
T025 CategoryBarChart.tsx          ← parallel
T026 ProportionDonutChart.tsx      ← parallel
T027 charts/index.ts               ← after T023–T026
```

### After Phase 2 complete:

```
Phase 3 (US1+US2): T015–T034
Phase 4 (US3):     T035–T049   ← parallel with Phase 3 (different files)
```

---

## Implementation Strategy

**MVP scope**: Phase 1 + Phase 2 + Phase 3 (US1+US2) — delivers the upgraded dashboard with charts and KPI trend cards. This can be deployed independently and provides immediate value.

**Increment 2**: Phase 4 (US3) — adds the Reports page. Reuses all chart primitives from Phase 3.

**Increment 3**: Phase 5 (US4) — adds the Audit Log activity chart. Smallest increment.

**Increment 4**: Phase 6 — polish, typecheck, E2E verification.

---

## Task Summary

| Phase | Tasks | Stories | Parallelizable |
|-------|-------|---------|----------------|
| 1: Setup | T001–T005 | — | T003, T004, T005 |
| 2: Foundational | T006–T014 | — | T007 |
| 3: US1+US2 (P1) | T015–T034 | US1, US2 | T016–T018, T023–T026, T029, T032 |
| 4: US3 (P2) | T035–T049 | US3 | T036–T038, T044–T045 |
| 5: US4 (P2) | T050–T055 | US4 | T051, T053–T054 |
| 6: Polish | T056–T059 | — | T057, T058 |
| **Total** | **59 tasks** | | **20 parallelizable** |
