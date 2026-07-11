import { useState } from 'react';
import cronstrue from 'cronstrue';
import { Button } from '@shared/ui/button';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import type { ScheduledJobRecord } from '@entities/queue';
import {
  useScheduledJobs,
  useUpdateScheduledJob,
  useDeleteScheduledJob,
  useTriggerScheduledJob,
} from '../model/useScheduledJobs';
import { ScheduledJobForm } from './ScheduledJobForm';
import { ExecutionHistoryDrawer } from './ExecutionHistoryDrawer';

export function ScheduledJobList() {
  const { data: jobs, isLoading } = useScheduledJobs();
  const updateMutation = useUpdateScheduledJob();
  const deleteMutation = useDeleteScheduledJob();
  const triggerMutation = useTriggerScheduledJob();

  const [editJob, setEditJob] = useState<ScheduledJobRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [triggerJob, setTriggerJob] = useState<ScheduledJobRecord | null>(null);
  const [deleteJob, setDeleteJob] = useState<ScheduledJobRecord | null>(null);
  const [historyJobId, setHistoryJobId] = useState<string | null>(null);

  if (isLoading) return <LoadingSpinner className="py-12" />;
  if (!jobs || jobs.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground mb-4">No scheduled jobs</p>
        <Button onClick={() => setCreateOpen(true)}>Create Job</Button>
        <ScheduledJobForm job={null} open={createOpen} onClose={() => setCreateOpen(false)} />
      </div>
    );
  }

  const toggleEnabled = (job: ScheduledJobRecord) =>
    updateMutation.mutate({ id: job.id, dto: { enabled: !job.enabled } });

  const formatCron = (expr: string) => {
    try { return cronstrue.toString(expr); } catch { return expr; }
  };

  return (
    <>
      <div className="flex justify-end mb-4">
        <Button onClick={() => setCreateOpen(true)}>Create Job</Button>
      </div>

      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Name</th>
              <th className="px-4 py-2 text-left font-medium">Schedule</th>
              <th className="px-4 py-2 text-left font-medium">Last Run</th>
              <th className="px-4 py-2 text-left font-medium">Next Run</th>
              <th className="px-4 py-2 text-left font-medium">Retries</th>
              <th className="px-4 py-2 text-left font-medium">Status</th>
              <th className="px-4 py-2 text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id} className="border-t hover:bg-accent/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{job.displayName}</p>
                    {job.isSystem && (
                      <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded">
                        system
                      </span>
                    )}
                  </div>
                  {job.description && (
                    <p className="text-xs text-muted-foreground">{job.description}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <p className="font-mono text-xs">{job.cronExpression}</p>
                  <p className="text-xs text-muted-foreground">{formatCron(job.cronExpression)}</p>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {job.lastRunAt ? (
                    <span className={job.lastRunSuccess === false ? 'text-destructive' : ''}>
                      {new Date(job.lastRunAt).toLocaleString()}
                      {job.lastRunSuccess === false && ' ✗'}
                    </span>
                  ) : '—'}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {job.nextRunAt ? new Date(job.nextRunAt).toLocaleString() : '—'}
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs bg-secondary text-secondary-foreground px-1.5 py-0.5 rounded font-mono">
                    {job.maxAttempts}×
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggleEnabled(job)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      job.enabled ? 'bg-primary' : 'bg-muted'
                    }`}
                    disabled={updateMutation.isPending}
                    aria-label={job.enabled ? 'Disable' : 'Enable'}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                        job.enabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5 flex-wrap">
                    <Button size="sm" variant="outline" onClick={() => setEditJob(job)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setTriggerJob(job)}
                    >
                      Run Now
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setHistoryJobId(job.id)}
                    >
                      History
                    </Button>
                    {!job.isSystem && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteJob(job)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ScheduledJobForm job={null} open={createOpen} onClose={() => setCreateOpen(false)} />
      <ScheduledJobForm job={editJob} open={!!editJob} onClose={() => setEditJob(null)} />

      <ExecutionHistoryDrawer
        scheduledJobId={historyJobId}
        onClose={() => setHistoryJobId(null)}
      />

      <ConfirmDialog
        open={!!triggerJob}
        title={`Run "${triggerJob?.displayName}" now?`}
        description="The job will be immediately enqueued with high priority."
        onConfirm={async () => {
          if (triggerJob) await triggerMutation.mutateAsync(triggerJob.id);
          setTriggerJob(null);
        }}
        onCancel={() => setTriggerJob(null)}
        loading={triggerMutation.isPending}
        confirmLabel="Run Now"
      />

      <ConfirmDialog
        open={!!deleteJob}
        title={`Delete "${deleteJob?.displayName}"?`}
        description="This will permanently remove the scheduled job and all its execution history."
        onConfirm={async () => {
          if (deleteJob) await deleteMutation.mutateAsync(deleteJob.id);
          setDeleteJob(null);
        }}
        onCancel={() => setDeleteJob(null)}
        loading={deleteMutation.isPending}
        confirmLabel="Delete"
        destructive
      />
    </>
  );
}
