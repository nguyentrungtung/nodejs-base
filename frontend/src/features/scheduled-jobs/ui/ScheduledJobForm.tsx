import { useState, useEffect } from 'react';
import cronstrue from 'cronstrue';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
import type { ScheduledJobRecord } from '@entities/queue';
import { useUpdateScheduledJob, useCreateScheduledJob, useHandlerKeys } from '../model/useScheduledJobs';

const QUEUE_OPTIONS = ['mail', 'notification', 'low', 'event-calendar', 'lifecycle'] as const;

interface Props {
  job: ScheduledJobRecord | null;
  open: boolean;
  onClose: () => void;
}

export function ScheduledJobForm({ job, open, onClose }: Props) {
  const isCreate = job === null;

  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [jobName, setJobName] = useState('');
  const [queueName, setQueueName] = useState<string>('low');
  const [cron, setCron] = useState('');
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [description, setDescription] = useState('');

  const [cronError, setCronError] = useState<string | null>(null);
  const [cronDescription, setCronDescription] = useState<string | null>(null);

  const updateMutation = useUpdateScheduledJob();
  const createMutation = useCreateScheduledJob();
  const { data: handlerKeys = [] } = useHandlerKeys();

  useEffect(() => {
    if (!open) return;
    if (job) {
      setCron(job.cronExpression);
      setMaxAttempts(job.maxAttempts);
      setDescription(job.description ?? '');
      setName('');
      setDisplayName('');
      setJobName('');
      setQueueName('low');
    } else {
      setCron('');
      setMaxAttempts(3);
      setDescription('');
      setName('');
      setDisplayName('');
      setJobName('');
      setQueueName('low');
    }
  }, [job, open]);

  useEffect(() => {
    if (!cron) {
      setCronDescription(null);
      setCronError(null);
      return;
    }
    try {
      setCronDescription(cronstrue.toString(cron));
      setCronError(null);
    } catch {
      setCronDescription(null);
      setCronError('Invalid cron expression');
    }
  }, [cron]);

  const handleSave = async () => {
    if (cronError || !cron) return;

    if (isCreate) {
      if (!name || !displayName || !jobName) return;
      await createMutation.mutateAsync({
        name,
        displayName,
        jobName,
        queueName,
        cronExpression: cron,
        maxAttempts,
        description: description || undefined,
      });
    } else {
      await updateMutation.mutateAsync({
        id: job.id,
        dto: {
          cronExpression: cron,
          maxAttempts,
          description: description || undefined,
        },
      });
    }
    onClose();
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const isDisabled = !!cronError || !cron || isPending || (isCreate && (!name || !displayName || !jobName));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isCreate ? 'Create Scheduled Job' : `Edit Schedule — ${job?.displayName}`}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {isCreate && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="name">Job ID (slug)</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="my-custom-job"
                />
                <p className="text-xs text-muted-foreground">Lowercase letters, digits, hyphens only</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="displayName">Display Name</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="My Custom Job"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="jobName">Handler</Label>
                <select
                  id="jobName"
                  value={jobName}
                  onChange={(e) => setJobName(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select a handler…</option>
                  {handlerKeys.map((key) => (
                    <option key={key} value={key}>{key}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="queueName">Queue</Label>
                <select
                  id="queueName"
                  value={queueName}
                  onChange={(e) => setQueueName(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {QUEUE_OPTIONS.map((q) => (
                    <option key={q} value={q}>{q}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="cron">Cron Expression</Label>
            <Input
              id="cron"
              value={cron}
              onChange={(e) => setCron(e.target.value)}
              placeholder="0 2 * * *"
              className={cronError ? 'border-destructive' : ''}
            />
            {cronError && <p className="text-xs text-destructive">{cronError}</p>}
            {cronDescription && !cronError && (
              <p className="text-xs text-muted-foreground">{cronDescription}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maxAttempts">Max Attempts (1–10)</Label>
            <Input
              id="maxAttempts"
              type="number"
              min={1}
              max={10}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description (optional)</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this job does…"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={isDisabled}>
            {isCreate ? 'Create' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
