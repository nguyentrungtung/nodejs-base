import { DataTable } from '@shared/ui/data-table';
import type { Column } from '@shared/ui/data-table';
import type { ReportData, ChartDataPoint, CategoryDataPoint } from '@entities/analytics';

interface ReportTableProps {
  data: ReportData | undefined;
  isLoading: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

const TIME_SERIES_COLUMNS: Column<ChartDataPoint>[] = [
  { key: 'date', header: 'Date' },
  { key: 'value', header: 'Count', cell: (row) => row.value.toLocaleString() },
];

const STORAGE_COLUMNS: Column<CategoryDataPoint>[] = [
  { key: 'name', header: 'Category' },
  { key: 'value', header: 'Size', cell: (row) => formatBytes(row.value) },
];

const CATEGORY_COLUMNS: Column<CategoryDataPoint>[] = [
  { key: 'name', header: 'Category' },
  { key: 'value', header: 'Count', cell: (row) => row.value.toLocaleString() },
];

export function ReportTable({ data, isLoading }: ReportTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-2 animate-pulse">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 bg-muted rounded" />
        ))}
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return <p className="text-center text-muted-foreground py-8">No data available</p>;
  }

  const isTimeSeries = data.type === 'user-activity' || data.type === 'audit-activity';
  const isStorage = data.type === 'storage';

  if (isTimeSeries) {
    return (
      <DataTable
        columns={TIME_SERIES_COLUMNS}
        data={data.rows as ChartDataPoint[]}
        keyField="date"
        pageSize={15}
      />
    );
  }

  if (isStorage) {
    return (
      <DataTable
        columns={STORAGE_COLUMNS}
        data={data.rows as CategoryDataPoint[]}
        keyField="name"
        pageSize={15}
      />
    );
  }

  return (
    <DataTable
      columns={CATEGORY_COLUMNS}
      data={data.rows as CategoryDataPoint[]}
      keyField="name"
      pageSize={15}
    />
  );
}
