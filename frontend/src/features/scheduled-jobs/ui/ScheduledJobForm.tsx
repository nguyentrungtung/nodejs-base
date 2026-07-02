import { useState, useEffect } from 'react';
import cronstrue from 'cronstrue';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
// label.tsx exists in shared/ui (not re-exported from index, import directly)
import type { ScheduledJobRecord } from '@entities/queue';
import { useUpdateScheduledJob } from '../model/useScheduledJobs';

interface Props {
  job: ScheduledJobRecord | null;
  open: boolean;
  onClose: () => void;
}

export function ScheduledJobForm({ job, open, onClose }: Props) {
  const [cron, setCron] = useState('');
  const [cronError, setCronError] = useState<string | null>(null);
  const [cronDescription, setCronDescription] = useState<string | null>(null);

  const updateMutation = useUpdateScheduledJob();

  useEffect(() => {
    if (job) setCron(job.cronExpression);
  }, [job]);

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

  if (!job) return null;

  const handleSave = async () => {
    if (cronError || !cron) return;
    await updateMutation.mutateAsync({ id: job.id, dto: { cronExpression: cron } });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Schedule — {job.displayName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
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
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!!cronError || !cron || updateMutation.isPending}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
