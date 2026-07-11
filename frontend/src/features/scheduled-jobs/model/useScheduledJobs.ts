import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  listScheduledJobs,
  createScheduledJob,
  updateScheduledJob,
  deleteScheduledJob,
  triggerScheduledJob,
  listExecutionLogs,
  getHandlerKeys,
  type UpdateScheduledJobDto,
} from '../api/scheduled-jobs.api';
import type { CreateScheduledJobDto } from '@entities/queue';

const SCHEDULED_JOBS_KEY = ['scheduled-jobs'] as const;

export function useScheduledJobs() {
  return useQuery({
    queryKey: SCHEDULED_JOBS_KEY,
    queryFn: listScheduledJobs,
    refetchInterval: 30_000,
  });
}

export function useHandlerKeys() {
  return useQuery({
    queryKey: ['queue-handlers'],
    queryFn: getHandlerKeys,
    staleTime: 5 * 60 * 1000,
  });
}

export function useExecutionLogs(scheduledJobId: string | null, page = 1, size = 20) {
  return useQuery({
    queryKey: ['execution-logs', scheduledJobId, page, size],
    queryFn: () => listExecutionLogs(scheduledJobId!, page, size),
    enabled: scheduledJobId !== null,
  });
}

export function useCreateScheduledJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateScheduledJobDto) => createScheduledJob(dto),
    onSuccess: () => {
      toast.success('Scheduled job created');
      qc.invalidateQueries({ queryKey: SCHEDULED_JOBS_KEY });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message ?? 'Failed to create scheduled job';
      toast.error(msg);
    },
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

export function useDeleteScheduledJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteScheduledJob(id),
    onSuccess: () => {
      toast.success('Scheduled job deleted');
      qc.invalidateQueries({ queryKey: SCHEDULED_JOBS_KEY });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message ?? 'Failed to delete scheduled job';
      toast.error(msg);
    },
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
