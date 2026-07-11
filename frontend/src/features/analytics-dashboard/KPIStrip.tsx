import { useKPIs } from '@entities/analytics';
import type { KPIMetric } from '@entities/analytics';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

function formatValue(value: number, unit: KPIMetric['unit']): string {
  if (unit === 'bytes') return formatBytes(value);
  if (unit === 'percent') return `${value.toFixed(1)}%`;
  return value.toLocaleString();
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function TrendArrow({ trend, changePercent }: Pick<KPIMetric, 'trend' | 'changePercent'>) {
  if (changePercent === null) return null;
  if (trend === 'up') {
    return (
      <span className="flex items-center gap-0.5 text-xs text-green-600 dark:text-green-400 font-medium">
        <TrendingUp size={12} />
        {changePercent}%
      </span>
    );
  }
  if (trend === 'down') {
    return (
      <span className="flex items-center gap-0.5 text-xs text-red-500 font-medium">
        <TrendingDown size={12} />
        {Math.abs(changePercent)}%
      </span>
    );
  }
  return (
    <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
      <Minus size={12} />
      0%
    </span>
  );
}

export function KPIStrip() {
  const { data: kpis, isLoading, isError } = useKPIs();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border bg-card p-4 animate-pulse">
            <div className="h-3 bg-muted rounded w-1/2 mb-3" />
            <div className="h-7 bg-muted rounded w-3/4 mb-2" />
            <div className="h-3 bg-muted rounded w-1/3" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !kpis?.length) return null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map((kpi) => (
        <div key={kpi.key} className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground mb-1">{kpi.label}</p>
          <p className="text-2xl font-bold text-foreground">{formatValue(kpi.current, kpi.unit)}</p>
          <div className="mt-1">
            <TrendArrow trend={kpi.trend} changePercent={kpi.changePercent} />
            {kpi.changePercent !== null && (
              <p className="text-xs text-muted-foreground mt-0.5">vs last week</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
