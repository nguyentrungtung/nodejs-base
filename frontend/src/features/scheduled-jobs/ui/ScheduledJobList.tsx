import { useState } from 'react';
import cronstrue from 'cronstrue';
import { Button } from '@shared/ui/button';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import type { ScheduledJobRecord } from '@entities/queue';
import { useScheduledJobs, useUpdateScheduledJob, useTriggerScheduledJob } from '../model/useScheduledJobs';
import { ScheduledJobForm } from './ScheduledJobForm';

export function ScheduledJobList() {
  const { data: jobs, isLoading } = useScheduledJobs();
  const updateMutation = useUpdateScheduledJob();
  const triggerMutation = useTriggerScheduledJob();

  const [editJob, setEditJob] = useState<ScheduledJobRecord | null>(null);
  const [triggerJob, setTriggerJob] = useState<ScheduledJobRecord | null>(null);

  if (isLoading) return <LoadingSpinner className="py-12" />;
  if (!jobs || jobs.length === 0) {
    return <p className="text-center text-muted-foreground py-12">No scheduled jobs</p>;
  }

  const toggleEnabled = (job: ScheduledJobRecord) =>
    updateMutation.mutate({ id: job.id, dto: { enabled: !job.enabled } });

  const formatCron = (expr: string) => {
    try { return cronstrue.toString(expr); } catch { return expr; }
  };

  return (
    <>
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Name</th>
              <th className="px-4 py-2 text-left font-medium">Schedule</th>
              <th className="px-4 py-2 text-left font-medium">Last Run</th>
              <th className="px-4 py-2 text-left font-medium">Next Run</th>
              <th className="px-4 py-2 text-left font-medium">Status</th>
              <th className="px-4 py-2 text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id} className="border-t hover:bg-accent/30">
                <td className="px-4 py-3">
                  <p className="font-medium">{job.displayName}</p>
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
                  <div className="flex gap-2">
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
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ScheduledJobForm job={editJob} open={!!editJob} onClose={() => setEditJob(null)} />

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
    </>
  );
}
