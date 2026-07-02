import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@shared/ui/card';
import type { QueueStats } from '@entities/queue';

interface Props {
  stats: QueueStats;
}

export function QueueStatCard({ stats }: Props) {
  const navigate = useNavigate();
  const hasFailed = stats.failed > 0;

  return (
    <Card
      className={`cursor-pointer transition-colors hover:bg-accent ${hasFailed ? 'border-destructive' : ''}`}
      onClick={() => navigate(`/admin/queues/${stats.name}`)}
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          {stats.name}
          {stats.paused && (
            <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">paused</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <StatRow label="Waiting" value={stats.waiting} />
          <StatRow label="Active" value={stats.active} variant="active" />
          <StatRow label="Failed" value={stats.failed} variant={hasFailed ? 'failed' : 'default'} />
          <StatRow label="Delayed" value={stats.delayed} />
          <StatRow label="Completed" value={stats.completed} variant="success" />
        </div>
      </CardContent>
    </Card>
  );
}

function StatRow({ label, value, variant = 'default' }: { label: string; value: number; variant?: string }) {
  const color =
    variant === 'failed' ? 'text-destructive font-semibold' :
    variant === 'active' ? 'text-blue-500' :
    variant === 'success' ? 'text-green-600 dark:text-green-400' :
    'text-muted-foreground';

  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={color}>{value}</span>
    </div>
  );
}
