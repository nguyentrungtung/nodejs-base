# Research: Dashboard Charts & Reports

**Feature**: 015-dashboard-charts-reports
**Date**: 2026-07-07

---

## Decision 1: Chart Library — Recharts

**Decision**: Use **Recharts 2.x** (`recharts` npm package).

**Rationale**:
- Pure React component API — composable like shadcn/ui primitives (`<AreaChart><XAxis /><Tooltip /></AreaChart>`). This fits the existing codebase pattern where UI is built from composable primitives.
- First-class TypeScript types included.
- Responsive by default via `<ResponsiveContainer>` — no extra config.
- Tree-shakeable — only imported chart types land in the bundle.
- 6.4M weekly downloads (2026), most popular React chart library; active maintenance.
- Works with Tailwind CSS color tokens via `stroke`/`fill` props.
- WCAG AA compliant via `aria-label` + tooltip (data not encoded by color only).

**Alternatives considered**:

| Library | Reason rejected |
|---------|----------------|
| Chart.js + react-chartjs-2 | Canvas-based — less composable, harder to style with Tailwind tokens, no native React SSR support |
| Tremor | Pre-styled chart components are opinionated; would conflict with existing shadcn/ui design system |
| Victory | Smaller community (~400k/week), less maintained in 2025–2026 |
| Nivo | ~1.4M/week, good but heavier bundle; D3 dependency complicates tree-shaking |
| D3 directly | Too low-level for this use case; would require building all chart abstractions from scratch |

**Installation**: `npm install recharts` (frontend only)

---

## Decision 2: Analytics Cache Strategy — Redis TTL, Shared Across Instances

**Decision**: Use the existing `getRedis()` singleton (ioredis) with explicit TTL keys. Dashboard cache: 5-minute TTL. Reports cache: 2-minute TTL, keyed by `{reportType}:{from}:{to}`.

**Rationale**:
- Redis is already running in the project (BullMQ uses it). No new infrastructure.
- Shared external cache → N backend instances still execute at most 1 aggregate query per TTL window (horizontal scale safety).
- Redis `SET key value EX <ttl>` is atomic — no thundering herd concern for this scale (~10 concurrent admin users).
- Simple TTL expiry is sufficient for analytics (stale-by-N-minutes is acceptable, unlike financial data).

**Cache key design**:
```
analytics:dashboard           → entire dashboard dataset (all 4 chart metrics)
analytics:kpis                → KPI strip values + trend deltas
analytics:report:user-activity:2026-06-07:2026-07-07  → normalized ISO dates
analytics:report:storage:2026-06-07:2026-07-07
analytics:report:notifications:2026-06-07:2026-07-07
analytics:report:jobs:2026-06-07:2026-07-07
analytics:report:audit-activity:2026-06-07:2026-07-07:{action|all}
```

**TTL alignment with frontend**:
- `useKPIs()` and `useDashboardCharts()` set `staleTime: 5 * 60 * 1000` (5 min) in React Query.
- `useReport()` sets `staleTime: 2 * 60 * 1000` (2 min).
- This means the frontend won't re-fetch until the server cache has also expired — no wasteful cache-miss requests from the client.

**Alternatives considered**:

| Approach | Reason rejected |
|----------|----------------|
| In-process Map | Not shared across instances; N instances = N × DB queries |
| Background cron pre-computation | More reliable under heavy load, but adds complexity (cron management, stale-if-error logic). Overkill for ~10 concurrent admin users. Can be upgraded later. |
| No cache (fresh DB queries) | Under even modest concurrent load (5 admins, each refreshing every 5 min), would generate 1 query/min per metric = ~20 aggregate queries/min. Unnecessary DB pressure. |

---

## Decision 3: Aggregate Query Approach — Prisma $queryRaw with Gap-Filling

**Decision**: Use `prisma.$queryRaw<Row[]>` with parameterized SQL for GROUP BY DATE aggregations. Fill date gaps via a JavaScript `generate_series` equivalent (build date array in JS, LEFT JOIN with query results).

**Rationale**:
- Prisma's fluent API does not support `GROUP BY DATE(created_at)` or `DATE_TRUNC('day', created_at)` — must use raw SQL.
- PostgreSQL `DATE_TRUNC('day', created_at AT TIME ZONE 'UTC')` gives consistent UTC grouping.
- Gap-filling in JS (not SQL generate_series) is simpler to maintain and test — generate the date range array in the service layer, then merge with DB results using a Map lookup.

**Pattern**:
```ts
// repository: returns only days with data
const rows = await prisma.$queryRaw<{date: Date, count: bigint}[]>`
  SELECT DATE_TRUNC('day', created_at) AS date, COUNT(*) AS count
  FROM tbl_users
  WHERE created_at >= ${from} AND created_at < ${to}
  GROUP BY 1 ORDER BY 1
`;

// service: fills gaps
function fillDateGaps(rows, from, to): ChartDataPoint[] {
  const map = new Map(rows.map(r => [r.date.toISOString().slice(0,10), Number(r.count)]));
  return eachDayOfInterval({ start: from, end: to }).map(d => ({
    date: format(d, 'yyyy-MM-dd'),
    value: map.get(format(d, 'yyyy-MM-dd')) ?? 0,
  }));
}
```

**Sources**: Prisma raw query docs; `date-fns` `eachDayOfInterval` (already in frontend, acceptable to add `date-fns` to backend too for gap-filling).

---

## Decision 4: No New DB Tables or Migrations

**Decision**: Zero new Prisma schema changes. All analytics data comes from existing tables.

**Data sources confirmed**:
| Chart | Source table | Aggregate |
|-------|-------------|-----------|
| User registration trend | `tbl_users.created_at` | COUNT by day |
| Storage by category | `tbl_files.mime_type`, `tbl_files.size_bytes` | SUM bytes, GROUP BY MIME category |
| Job status distribution | `tbl_queue_jobs.status`, `tbl_queue_jobs.created_at` | COUNT by status by day |
| Notification by channel | `tbl_notifications.channel`, `tbl_notifications.created_at` | COUNT by channel |
| Audit activity | `tbl_audit_logs.created_at`, `tbl_audit_logs.action` | COUNT by day |
| KPI totals + trend | All above tables | Total this period vs same-length prior period |

**MIME category mapping** (in service layer, not DB):
```
image/* → image
video/* → video
audio/* → audio
application/pdf, application/vnd.ms-*, application/msword → document
text/* → text
*       → other
```

---

## Decision 5: Reusable Chart Components — `shared/ui/charts/`

**Decision**: All Recharts wrapper components live in `shared/ui/charts/`, not inside any single feature directory.

**Rationale**: Constitution P4 rule: *"Component vào `shared/ui/` khi (a) ≥2 feature dùng chung"*. Both `features/analytics-dashboard` and `features/analytics-reports` use the same chart components. Moving them to `shared/ui/` prevents code duplication and ensures both features evolve together.

**Component registry additions** (to add to constitution P4 table):

| Component | File | When to use |
|-----------|------|-------------|
| `ChartCard` | `shared/ui/charts/ChartCard.tsx` | Wrapper for any chart — handles loading skeleton + empty state |
| `TrendLineChart` | `shared/ui/charts/TrendLineChart.tsx` | Line/area chart for time-series trends |
| `CategoryBarChart` | `shared/ui/charts/CategoryBarChart.tsx` | Bar chart for categorical or time-bucketed distributions |
| `ProportionDonutChart` | `shared/ui/charts/ProportionDonutChart.tsx` | Donut/pie for proportional breakdowns |
