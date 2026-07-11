# Data Model: Dashboard Charts & Reports

**Feature**: 015-dashboard-charts-reports
**Date**: 2026-07-07

---

## No New Tables

This feature adds **zero new Prisma schema changes**. All analytics data is derived from existing tables via aggregate queries. See `research.md` Decision 4 for rationale.

---

## Read Sources (Existing Tables)

### `tbl_users` — User Registration Trend

| Column used | Aggregate |
|-------------|-----------|
| `created_at` | `COUNT(*) GROUP BY DATE_TRUNC('day', created_at)` |
| `deleted_at` | Exclude soft-deleted: `WHERE deleted_at IS NULL` |

**KPI**: Total users now vs total users at (now - period_length).

---

### `tbl_files` — Storage Analysis

| Column used | Aggregate |
|-------------|-----------|
| `mime_type` | Map to category (image/video/audio/document/text/other) in service layer |
| `size_bytes` | `SUM(size_bytes) GROUP BY category` |
| `created_at` | For time-range filtering |
| `deleted_at` | Exclude soft-deleted |

**MIME → Category mapping** (applied in `analytics.service.ts`, not DB):
```
image/*                                         → image
video/*                                         → video
audio/*                                         → audio
application/pdf, application/msword,
application/vnd.ms-*, application/vnd.*word*,
application/vnd.*excel*, application/vnd.*powerpoint* → document
text/*                                          → text
everything else                                 → other
```

---

### `tbl_notifications` — Notification Delivery by Channel

| Column used | Aggregate |
|-------------|-----------|
| `channel` | `COUNT(*) GROUP BY channel` — values: `in_app`, `email`, `push`, `sms` |
| `created_at` | For time-range filtering |
| `status` | Optional: `GROUP BY channel, status` for delivery success rate |

---

### Queue job table — Job Performance

> **Confirmed**: BullMQ stores jobs in Redis only — no `tbl_*` table exists. `getJobCountsByStatus()` returns a stub (all zeros) with a TODO comment. Implement once BullMQ job history is persisted to DB.

| Column used | Aggregate |
|-------------|-----------|
| `status` | `COUNT(*) GROUP BY status` — values: `completed`, `failed`, `waiting`, `active` |
| `created_at` | For time-range filtering |

---

### `tbl_audit_logs` — Audit Activity

| Column used | Aggregate |
|-------------|-----------|
| `created_at` | `COUNT(*) GROUP BY DATE_TRUNC('day', created_at)` |
| `action` | Optional filter — `WHERE action = $action` |

---

## Domain Types (TypeScript — no DB schema)

These types exist only in TypeScript (`analytics.types.ts`). They are the contract between the backend service and the API response.

### `ChartDataPoint`
```ts
interface ChartDataPoint {
  date: string;   // ISO date string 'YYYY-MM-DD'
  value: number;
  label?: string; // optional — for categorical charts
}
```

### `CategoryDataPoint`
```ts
interface CategoryDataPoint {
  name: string;   // category label
  value: number;  // count or bytes
  color?: string; // optional UI hint (hex or Tailwind token name)
}
```

### `KPIMetric`
```ts
interface KPIMetric {
  key: string;           // e.g. 'total_users'
  label: string;         // display label
  current: number;       // value for current period
  previous: number;      // value for comparison period
  unit: 'count' | 'bytes' | 'percent';
  trend: 'up' | 'down' | 'flat';
  changePercent: number | null;  // null if previous = 0
}
```

### `DashboardChartsData`
```ts
interface DashboardChartsData {
  userRegistrations: ChartDataPoint[];   // last 30 days by day
  storageByCategory: CategoryDataPoint[]; // by MIME category (bytes)
  jobsByStatus: CategoryDataPoint[];      // last 7 days by status
  notificationsByChannel: CategoryDataPoint[]; // last 7 days by channel
  generatedAt: string; // ISO timestamp — client shows "last updated X"
}
```

### `ReportData`
```ts
interface ReportData {
  type: 'user-activity' | 'storage' | 'notifications' | 'jobs' | 'audit-activity';
  from: string;          // ISO date
  to: string;            // ISO date
  rows: ChartDataPoint[] | CategoryDataPoint[];
  summary: Record<string, number>; // e.g. {total: 245, new_this_period: 12}
  generatedAt: string;
}
```

### `TimeRange`
```ts
interface TimeRange {
  preset: '7d' | '30d' | '90d' | 'custom';
  from: Date;
  to: Date;
}
```

### `AnalyticsCacheEntry`
```ts
// Stored as JSON string in Redis
interface AnalyticsCacheEntry<T> {
  data: T;
  cachedAt: string;      // ISO timestamp
  ttlSeconds: number;
}
```

---

## Permissions (New — added to existing RBAC seed)

Two new permission strings added to the RBAC seeder (no schema change — permissions are stored as strings in `tbl_permissions`):

| Permission | Assigned to role | Purpose |
|-----------|-----------------|---------|
| `analytics.view` | `Super Administrator`, `Administrator` | Access all analytics API endpoints |
| `analytics.export` | `Super Administrator`, `Administrator` | POST /analytics/reports/export (Excel download) |
