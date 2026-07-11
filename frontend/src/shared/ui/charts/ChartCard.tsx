import { ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  description?: string;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  children: ReactNode;
  className?: string;
}

export function ChartCard({ title, description, isLoading, isEmpty, emptyMessage = 'No data yet', children, className = '' }: ChartCardProps) {
  return (
    <div className={`rounded-lg border border-border bg-card p-4 ${className}`}>
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>

      {isLoading ? (
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-32 bg-muted rounded" />
          <div className="h-3 bg-muted rounded w-1/2" />
        </div>
      ) : isEmpty ? (
        <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
          {emptyMessage}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
