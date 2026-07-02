import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { JobState } from '@entities/queue';
import {
  getQueueOverview,
  getQueueJobs,
  getJob,
  retryJob,
  removeJob,
  drainQueue,
} from '../api/queue.api';

export const QUEUE_OVERVIEW_KEY = ['queue', 'overview'] as const;
export const QUEUE_JOBS_KEY = (queue: string, state: JobState, page: number) =>
  ['queue', 'jobs', queue, state, page] as const;
export const QUEUE_JOB_KEY = (queue: string, jobId: string) =>
  ['queue', 'job', queue, jobId] as const;

export function useQueueOverview() {
  return useQuery({
    queryKey: QUEUE_OVERVIEW_KEY,
    queryFn: getQueueOverview,
    refetchInterval: 5_000,
  });
}

export function useJobList(queueName: string, state: JobState, page: number) {
  return useQuery({
    queryKey: QUEUE_JOBS_KEY(queueName, state, page),
    queryFn: () => getQueueJobs(queueName, { state, page, size: 20 }),
    enabled: !!queueName,
  });
}

export function useJobDetail(queueName: string, jobId: string | null) {
  return useQuery({
    queryKey: QUEUE_JOB_KEY(queueName, jobId ?? ''),
    queryFn: () => getJob(queueName, jobId!),
    enabled: !!jobId,
  });
}

export function useRetryJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ queueName, jobId }: { queueName: string; jobId: string }) =>
      retryJob(queueName, jobId),
    onSuccess: () => {
      toast.success('Job queued for retry');
      qc.invalidateQueries({ queryKey: ['queue'] });
    },
    onError: () => toast.error('Failed to retry job'),
  });
}

export function useRemoveJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ queueName, jobId }: { queueName: string; jobId: string }) =>
      removeJob(queueName, jobId),
    onSuccess: () => {
      toast.success('Job removed');
      qc.invalidateQueries({ queryKey: ['queue'] });
    },
    onError: () => toast.error('Failed to remove job'),
  });
}

export function useDrainQueue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (queueName: string) => drainQueue(queueName),
    onSuccess: () => {
      toast.success('Queue drained');
      qc.invalidateQueries({ queryKey: ['queue'] });
    },
    onError: () => toast.error('Failed to drain queue'),
  });
}
