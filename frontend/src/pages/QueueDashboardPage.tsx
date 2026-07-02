import { PageHeader } from '@shared/ui/page-header';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { QueueStatCard } from '@features/queue-management/ui/QueueStatCard';
import { useQueueOverview } from '@features/queue-management/model/useQueueStats';

export function QueueDashboardPage() {
  const { data, isLoading } = useQueueOverview();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Queue Monitor"
        description="Real-time view of all background job queues"
      />

      {isLoading && <LoadingSpinner className="py-12" />}

      {data && (
        <>
          <div className="grid grid-cols-3 gap-4 text-sm border rounded-lg p-4 bg-muted/30">
            <Metric label="Total Waiting" value={data.totalWaiting} />
            <Metric label="Total Active" value={data.totalActive} />
            <Metric label="Total Failed" value={data.totalFailed} variant={data.totalFailed > 0 ? 'error' : 'default'} />
          </div>

          {data.queues.length === 0 ? (
            <p className="text-center text-muted-foreground py-12">No queues registered</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.queues.map((q) => (
                <QueueStatCard key={q.name} stats={q} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Metric({ label, value, variant = 'default' }: { label: string; value: number; variant?: string }) {
  return (
    <div className="text-center">
      <p className="text-muted-foreground text-xs mb-1">{label}</p>
      <p className={`text-2xl font-bold ${variant === 'error' && value > 0 ? 'text-destructive' : ''}`}>{value}</p>
    </div>
  );
}
