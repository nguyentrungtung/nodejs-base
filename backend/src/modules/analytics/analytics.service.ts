import { getRedis } from '../../common/cache/redis';
import { buildExcel } from '../../common/export';
import type { ChartDataPoint, CategoryDataPoint, KPIMetric, DashboardChartsData, ReportData, ReportType } from './analytics.types';
import * as analyticsRepo from './analytics.repository';

// ─── Cache helper ────────────────────────────────────────────────────────────

async function getCached<T>(key: string, ttl: number, fetch: () => Promise<T>): Promise<T> {
  const redis = getRedis();
  try {
    const cached = await redis.get(key);
    if (cached) {
      return JSON.parse(cached) as T;
    }
  } catch {
    // Redis unavailable — fall through to live query
  }
  const result = await fetch();
  try {
    await redis.set(key, JSON.stringify(result), 'EX', ttl);
  } catch {
    // Redis write failure is non-fatal
  }
  return result;
}

// ─── MIME → category ─────────────────────────────────────────────────────────

export function getMimeCategory(mimeType: string): string {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('text/')) return 'text';
  if (
    mimeType === 'application/pdf' ||
    mimeType === 'application/msword' ||
    mimeType.includes('vnd.ms-') ||
    mimeType.includes('vnd.openxmlformats') ||
    mimeType.includes('officedocument')
  )
    return 'document';
  return 'other';
}

// ─── Date gap-fill ────────────────────────────────────────────────────────────

export function fillDateGaps(
  rows: { date: Date; count: bigint }[],
  from: Date,
  to: Date
): ChartDataPoint[] {
  const map = new Map<string, number>();
  for (const r of rows) {
    const key = r.date.toISOString().slice(0, 10);
    map.set(key, Number(r.count));
  }

  const result: ChartDataPoint[] = [];
  const cursor = new Date(from);
  cursor.setUTCHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setUTCHours(0, 0, 0, 0);

  while (cursor <= end) {
    const key = cursor.toISOString().slice(0, 10);
    result.push({ date: key, value: map.get(key) ?? 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}

// ─── Trend helper ─────────────────────────────────────────────────────────────

function computeTrend(current: number, previous: number): Pick<KPIMetric, 'trend' | 'changePercent'> {
  if (previous === 0) return { trend: current > 0 ? 'up' : 'flat', changePercent: null };
  const pct = ((current - previous) / previous) * 100;
  return {
    trend: pct > 1 ? 'up' : pct < -1 ? 'down' : 'flat',
    changePercent: Math.round(pct * 10) / 10,
  };
}

// ─── Dashboard charts ─────────────────────────────────────────────────────────

export async function getDashboardCharts(): Promise<DashboardChartsData> {
  return getCached<DashboardChartsData>('analytics:dashboard', 300, async () => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);

    const [trendRaw, storageRaw, jobsRaw, notifRaw] = await Promise.all([
      analyticsRepo.getUserRegistrationTrend(thirtyDaysAgo, now),
      analyticsRepo.getStorageByCategory(),
      analyticsRepo.getJobCountsByStatus(),
      analyticsRepo.getNotificationsByChannel(),
    ]);

    const storageByCategory: CategoryDataPoint[] = storageRaw.map((r) => ({
      name: getMimeCategory(r.mimeType),
      value: Number(r.totalBytes),
    }));

    // Merge duplicate categories (multiple MIME types may map to the same category)
    const categoryMap = new Map<string, number>();
    for (const d of storageByCategory) {
      categoryMap.set(d.name, (categoryMap.get(d.name) ?? 0) + d.value);
    }
    const mergedStorage: CategoryDataPoint[] = Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value }));

    return {
      userRegistrations: fillDateGaps(trendRaw, thirtyDaysAgo, now),
      storageByCategory: mergedStorage,
      jobsByStatus: jobsRaw.map((r) => ({ name: r.status, value: Number(r.count) })),
      notificationsByChannel: notifRaw.map((r) => ({ name: r.channel, value: Number(r.count) })),
      generatedAt: new Date().toISOString(),
    };
  });
}

// ─── KPI metrics ──────────────────────────────────────────────────────────────

export async function getKPIs(): Promise<KPIMetric[]> {
  return getCached<KPIMetric[]>('analytics:kpis', 300, async () => {
    const raw = await analyticsRepo.getKPIMetrics();
    return [
      {
        key: 'total_users',
        label: 'Total Users',
        current: raw.totalUsers,
        previous: raw.totalUsersLastWeek,
        unit: 'count',
        ...computeTrend(raw.totalUsers, raw.totalUsersLastWeek),
      },
      {
        key: 'total_storage',
        label: 'Total Storage',
        current: Number(raw.totalStorageBytes),
        previous: Number(raw.totalStorageBytesLastWeek),
        unit: 'bytes',
        ...computeTrend(Number(raw.totalStorageBytes), Number(raw.totalStorageBytesLastWeek)),
      },
      {
        key: 'active_notifications',
        label: 'Notifications (24h)',
        current: raw.notificationsLast24h,
        previous: raw.notificationsPrev24h,
        unit: 'count',
        ...computeTrend(raw.notificationsLast24h, raw.notificationsPrev24h),
      },
      {
        key: 'job_success_rate',
        label: 'Job Success Rate (24h)',
        current: raw.jobSuccessRate,
        previous: raw.jobSuccessRatePrev24h,
        unit: 'percent',
        ...computeTrend(raw.jobSuccessRate, raw.jobSuccessRatePrev24h),
      },
    ];
  });
}

// ─── Reports ──────────────────────────────────────────────────────────────────

export async function getReport(type: ReportType, from: Date, to: Date): Promise<ReportData> {
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);
  const cacheKey = `analytics:report:${type}:${fromStr}:${toStr}`;

  return getCached<ReportData>(cacheKey, 120, async () => {
    let rows: ChartDataPoint[] | CategoryDataPoint[];
    let summary: Record<string, number>;

    switch (type) {
      case 'user-activity': {
        const raw = await analyticsRepo.getUserActivityReport(from, to);
        const filled = fillDateGaps(raw, from, to);
        const total = await analyticsRepo.getTotalUserCount();
        const newThisPeriod = filled.reduce((sum, d) => sum + d.value, 0);
        rows = filled;
        summary = { total, new_this_period: newThisPeriod };
        break;
      }
      case 'storage': {
        const raw = await analyticsRepo.getStorageReport(from, to);
        const categoryMap = new Map<string, number>();
        for (const r of raw) {
          const cat = getMimeCategory(r.mimeType);
          categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + Number(r.totalBytes));
        }
        rows = Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value }));
        const totalBytes = (rows as CategoryDataPoint[]).reduce((s, r) => s + r.value, 0);
        summary = { total_bytes: totalBytes, file_count: raw.length };
        break;
      }
      case 'notifications': {
        const raw = await analyticsRepo.getNotificationsReport(from, to);
        rows = raw.map((r) => ({ name: r.channel, value: Number(r.count) }));
        summary = { total: (rows as CategoryDataPoint[]).reduce((s, r) => s + r.value, 0) };
        break;
      }
      case 'jobs': {
        const raw = await analyticsRepo.getJobsReport(from, to);
        rows = raw.map((r) => ({ name: r.status, value: Number(r.count) }));
        summary = { total: (rows as CategoryDataPoint[]).reduce((s, r) => s + r.value, 0) };
        break;
      }
      case 'audit-activity': {
        const raw = await analyticsRepo.getAuditActivity(from, to);
        rows = fillDateGaps(raw, from, to);
        summary = { total: (rows as ChartDataPoint[]).reduce((s, r) => s + r.value, 0) };
        break;
      }
    }

    return { type, from: fromStr, to: toStr, rows, summary, generatedAt: new Date().toISOString() };
  });
}

// ─── Export ───────────────────────────────────────────────────────────────────

export async function exportReport(type: ReportType, from: Date, to: Date): Promise<Buffer> {
  const report = await getReport(type, from, to);
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);
  const filename = `report-${type}-${fromStr}-${toStr}.xlsx`;

  const isTimeSeries = type === 'user-activity' || type === 'audit-activity';

  let result;
  if (isTimeSeries) {
    result = await buildExcel<ChartDataPoint>({
      sheetName: type,
      filename,
      columns: [
        { header: 'Date', key: 'date', width: 15 },
        { header: 'Count', key: 'value', width: 12 },
      ],
      fetcher: async () => report.rows as ChartDataPoint[],
    });
  } else {
    result = await buildExcel<CategoryDataPoint>({
      sheetName: type,
      filename,
      columns: [
        { header: 'Category', key: 'name', width: 20 },
        { header: 'Value', key: 'value', width: 15 },
      ],
      fetcher: async () => report.rows as CategoryDataPoint[],
    });
  }

  return result.buffer;
}

export async function getAuditActivityReport(from: Date, to: Date, action?: string): Promise<ReportData> {
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);
  const cacheKey = `analytics:report:audit-activity:${fromStr}:${toStr}:${action ?? 'all'}`;

  return getCached<ReportData>(cacheKey, 120, async () => {
    const raw = await analyticsRepo.getAuditActivity(from, to, action);
    const rows = fillDateGaps(raw, from, to);
    return {
      type: 'audit-activity',
      from: fromStr,
      to: toStr,
      rows,
      summary: { total: rows.reduce((s, r) => s + r.value, 0) },
      generatedAt: new Date().toISOString(),
    };
  });
}
