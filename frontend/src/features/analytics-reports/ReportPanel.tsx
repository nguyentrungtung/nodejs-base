import { ChartCard, TrendLineChart, CategoryBarChart } from '@shared/ui/charts';
import { useReport } from '@entities/analytics';
import type { ReportType, TimeRange, ChartDataPoint, CategoryDataPoint } from '@entities/analytics';
import { ReportTable } from './ReportTable';
import { ReportExportButton } from './ReportExportButton';

interface ReportPanelProps {
  reportType: ReportType;
  range: TimeRange;
}

const CHART_TITLES: Record<ReportType, string> = {
  'user-activity': 'User Registrations',
  storage: 'Storage by Category',
  notifications: 'Notifications by Channel',
  jobs: 'Jobs by Status',
  'audit-activity': 'Audit Events',
};

export function ReportPanel({ reportType, range }: ReportPanelProps) {
  const { data, isLoading } = useReport(reportType, range);
  const isTimeSeries = reportType === 'user-activity' || reportType === 'audit-activity';
  const isStorage = reportType === 'storage';
  const isEmpty = !isLoading && (!data || data.rows.length === 0);

  const updatedAt = data?.generatedAt
    ? `Updated at ${new Date(data.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : undefined;

  return (
    <div className="space-y-4">
      <ChartCard
        title={CHART_TITLES[reportType]}
        description={updatedAt}
        isLoading={isLoading}
        isEmpty={isEmpty}
      >
        {isTimeSeries ? (
          <TrendLineChart data={(data?.rows as ChartDataPoint[]) ?? []} height={240} />
        ) : (
          <CategoryBarChart
            data={((data?.rows as CategoryDataPoint[]) ?? []).map((r) => ({
              label: r.name,
              value: r.value,
              color: r.color,
            }))}
            unit={isStorage ? 'bytes' : undefined}
            height={240}
          />
        )}
      </ChartCard>

      {data && (
        <div className="text-sm text-muted-foreground flex flex-wrap gap-4">
          {Object.entries(data.summary).map(([k, v]) => (
            <span key={k}>
              <span className="font-medium capitalize">{k.replace(/_/g, ' ')}</span>:{' '}
              {isStorage && k === 'total_bytes' ? formatBytes(v) : v.toLocaleString()}
            </span>
          ))}
        </div>
      )}

      <ReportTable data={data} isLoading={isLoading} />

      <div className="flex justify-end">
        <ReportExportButton reportType={reportType} range={range} disabled={isEmpty} />
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
