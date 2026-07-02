import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  listScheduledJobs,
  updateScheduledJob,
  triggerScheduledJob,
  type UpdateScheduledJobDto,
} from '../api/scheduled-jobs.api';

const SCHEDULED_JOBS_KEY = ['scheduled-jobs'] as const;

export function useScheduledJobs() {
  return useQuery({
    queryKey: SCHEDULED_JOBS_KEY,
    queryFn: listScheduledJobs,
    refetchInterval: 30_000,
  });
}

export function useUpdateScheduledJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateScheduledJobDto }) =>
      updateScheduledJob(id, dto),
    onSuccess: () => {
      toast.success('Schedule updated');
      qc.invalidateQueries({ queryKey: SCHEDULED_JOBS_KEY });
    },
    onError: () => toast.error('Failed to update schedule'),
  });
}

export function useTriggerScheduledJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => triggerScheduledJob(id),
    onSuccess: (data) => {
      toast.success(`Job triggered: ${data.jobId}`);
      qc.invalidateQueries({ queryKey: SCHEDULED_JOBS_KEY });
    },
    onError: () => toast.error('Failed to trigger job'),
  });
}
