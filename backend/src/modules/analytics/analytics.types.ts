export interface ChartDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface CategoryDataPoint {
  name: string;
  value: number;
  color?: string;
}

export interface KPIMetric {
  key: string;
  label: string;
  current: number;
  previous: number;
  unit: 'count' | 'bytes' | 'percent';
  trend: 'up' | 'down' | 'flat';
  changePercent: number | null;
}

export interface DashboardChartsData {
  userRegistrations: ChartDataPoint[];
  storageByCategory: CategoryDataPoint[];
  jobsByStatus: CategoryDataPoint[];
  notificationsByChannel: CategoryDataPoint[];
  generatedAt: string;
}

export type ReportType = 'user-activity' | 'storage' | 'notifications' | 'jobs' | 'audit-activity';

export interface ReportData {
  type: ReportType;
  from: string;
  to: string;
  rows: ChartDataPoint[] | CategoryDataPoint[];
  summary: Record<string, number>;
  generatedAt: string;
}

export interface TimeRange {
  preset: '7d' | '30d' | '90d' | 'custom';
  from: Date;
  to: Date;
}

export interface AnalyticsCacheEntry<T> {
  data: T;
  cachedAt: string;
  ttlSeconds: number;
}
