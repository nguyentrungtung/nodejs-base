import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import type { JobInfo } from '@entities/queue';
import { useRetryJob, useRemoveJob } from '../model/useQueueStats';

interface Props {
  job: JobInfo | null;
  queueName: string;
  open: boolean;
  onClose: () => void;
}

export function JobDetailDrawer({ job, queueName, open, onClose }: Props) {
  const [showStacktrace, setShowStacktrace] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const retryMutation = useRetryJob();
  const removeMutation = useRemoveJob();

  if (!job) return null;

  const handleRetry = async () => {
    await retryMutation.mutateAsync({ queueName, jobId: job.id });
    onClose();
  };

  const handleRemove = async () => {
    await removeMutation.mutateAsync({ queueName, jobId: job.id });
    onClose();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Job Detail — {job.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <Detail label="ID" value={job.id} />
              <Detail label="State" value={job.state} />
              <Detail label="Attempts" value={`${job.attemptsMade} / ${job.maxAttempts}`} />
              <Detail label="Progress" value={`${job.progress}%`} />
              {job.createdAt && <Detail label="Created" value={new Date(job.createdAt).toLocaleString()} />}
              {job.processedAt && <Detail label="Processed" value={new Date(job.processedAt).toLocaleString()} />}
              {job.finishedAt && <Detail label="Finished" value={new Date(job.finishedAt).toLocaleString()} />}
            </div>

            {job.failedReason && (
              <div>
                <p className="font-medium text-destructive mb-1">Error</p>
                <pre className="bg-muted p-2 rounded text-xs overflow-auto">{job.failedReason}</pre>
              </div>
            )}

            {job.stacktrace && job.stacktrace.length > 0 && (
              <div>
                <button
                  className="text-xs text-muted-foreground underline"
                  onClick={() => setShowStacktrace(!showStacktrace)}
                >
                  {showStacktrace ? 'Hide' : 'Show'} stack trace
                </button>
                {showStacktrace && (
                  <pre className="bg-muted p-2 rounded text-xs overflow-auto mt-1">
                    {job.stacktrace.join('\n')}
                  </pre>
                )}
              </div>
            )}

            <div>
              <p className="font-medium mb-1">Payload</p>
              <pre className="bg-muted p-2 rounded text-xs overflow-auto">
                {JSON.stringify(job.data, null, 2)}
              </pre>
            </div>
          </div>

          <DialogFooter className="gap-2">
            {job.state === 'failed' && (
              <Button
                variant="outline"
                onClick={handleRetry}
                disabled={retryMutation.isPending}
              >
                Retry Job
              </Button>
            )}
            <Button
              variant="destructive"
              onClick={() => setConfirmRemove(true)}
            >
              Remove Job
            </Button>
            <Button variant="ghost" onClick={onClose}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmRemove}
        title="Remove Job"
        description="This action cannot be undone. The job will be permanently removed."
        destructive
        onConfirm={handleRemove}
        onCancel={() => setConfirmRemove(false)}
        loading={removeMutation.isPending}
      />
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-muted-foreground">{label}: </span>
      <span className="font-mono">{value}</span>
    </div>
  );
}
