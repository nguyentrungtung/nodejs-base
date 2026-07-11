import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import type { DashboardChartsData, KPIMetric, ReportData, ReportType, TimeRange } from './analytics.types';

const DASHBOARD_TTL = 5 * 60 * 1000;
const REPORT_TTL = 2 * 60 * 1000;

export function useDashboardCharts() {
  return useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: DashboardChartsData }>('/api/v1/analytics/dashboard')
        .then((r) => r.data.data),
    staleTime: DASHBOARD_TTL,
    refetchInterval: DASHBOARD_TTL,
  });
}

export function useKPIs() {
  return useQuery({
    queryKey: ['analytics', 'kpis'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: KPIMetric[] }>('/api/v1/analytics/kpis')
        .then((r) => r.data.data),
    staleTime: DASHBOARD_TTL,
    refetchInterval: DASHBOARD_TTL,
  });
}

export function useReport(type: ReportType, range: TimeRange | null) {
  const fromStr = range?.from.toISOString().slice(0, 10);
  const toStr = range?.to.toISOString().slice(0, 10);
  return useQuery({
    queryKey: ['analytics', 'report', type, fromStr, toStr],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: ReportData }>(`/api/v1/analytics/reports/${type}`, {
          params: { from: fromStr, to: toStr },
        })
        .then((r) => r.data.data),
    enabled: !!range,
    staleTime: REPORT_TTL,
  });
}

export function useAuditActivityChart(range: TimeRange | null, action?: string) {
  const fromStr = range?.from.toISOString().slice(0, 10);
  const toStr = range?.to.toISOString().slice(0, 10);
  return useQuery({
    queryKey: ['analytics', 'audit-activity', fromStr, toStr, action ?? 'all'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: ReportData }>('/api/v1/analytics/reports/audit-activity', {
          params: { from: fromStr, to: toStr, ...(action ? { action } : {}) },
        })
        .then((r) => r.data.data),
    enabled: !!range,
    staleTime: REPORT_TTL,
  });
}
