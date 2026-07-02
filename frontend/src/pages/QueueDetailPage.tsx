import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PageHeader } from '@shared/ui/page-header';
import { Button } from '@shared/ui/button';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { Tabs, TabsList, TabsTrigger } from '@shared/ui/tabs';
import { JobList } from '@features/queue-management/ui/JobList';
import { useDrainQueue } from '@features/queue-management/model/useQueueStats';
import type { JobState } from '@entities/queue';
import { useAuth } from '@shared/hooks/useAuth';

const STATES: { label: string; value: JobState }[] = [
  { label: 'Failed', value: 'failed' },
  { label: 'Waiting', value: 'waiting' },
  { label: 'Active', value: 'active' },
  { label: 'Completed', value: 'completed' },
  { label: 'Delayed', value: 'delayed' },
];

export function QueueDetailPage() {
  const { queueName } = useParams<{ queueName: string }>();
  const navigate = useNavigate();
  const { permissions } = useAuth();
  const [activeTab, setActiveTab] = useState<JobState>('failed');
  const [confirmDrain, setConfirmDrain] = useState(false);

  const drainMutation = useDrainQueue();
  const canManage = permissions?.includes('queue.manage') ?? false;

  if (!queueName) {
    navigate('/admin/queues');
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <PageHeader
          title={`Queue: ${queueName}`}
          description="Inspect, retry, and remove jobs"
        />
        {canManage && (
          <Button variant="destructive" size="sm" onClick={() => setConfirmDrain(true)}>
            Drain Queue
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as JobState)}>
        <TabsList>
          {STATES.map((s) => (
            <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="mt-4">
        <JobList queueName={queueName} state={activeTab} />
      </div>

      <ConfirmDialog
        open={confirmDrain}
        title="Drain Queue"
        description={`Remove all waiting jobs from "${queueName}". Active jobs will not be affected.`}
        destructive
        onConfirm={async () => {
          await drainMutation.mutateAsync(queueName);
          setConfirmDrain(false);
        }}
        onCancel={() => setConfirmDrain(false)}
        loading={drainMutation.isPending}
      />
    </div>
  );
}
