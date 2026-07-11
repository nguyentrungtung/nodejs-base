import { useMemo } from 'react';
import { subDays } from 'date-fns';
import { ChartCard } from '@shared/ui/charts';
import { CategoryBarChart } from '@shared/ui/charts';
import { useAuditActivityChart } from '@entities/analytics';
import type { ChartDataPoint, TimeRange } from '@entities/analytics';

interface AuditActivityChartProps {
  action?: string;
}

function last30DaysRange(): TimeRange {
  const to = new Date();
  const from = subDays(to, 30);
  return { preset: '30d', from, to };
}

export function AuditActivityChart({ action }: AuditActivityChartProps) {
  const range = useMemo(() => last30DaysRange(), []);
  const { data, isLoading } = useAuditActivityChart(range, action);

  const rows = (data?.rows as ChartDataPoint[] | undefined) ?? [];
  const chartData = rows.map((r) => ({ label: r.date, value: r.value }));
  const isEmpty = !isLoading && chartData.every((r) => r.value === 0);

  return (
    <ChartCard
      title="Audit Activity (Last 30 days)"
      description={action ? `Filtered by action: ${action}` : undefined}
      isLoading={isLoading}
      isEmpty={isEmpty}
      emptyMessage="No audit events in this period"
    >
      <CategoryBarChart data={chartData} height={160} />
    </ChartCard>
  );
}
