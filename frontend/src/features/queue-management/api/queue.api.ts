import { apiClient } from '@shared/api/client';
import type { QueueOverview, QueueStats, JobInfo, ListJobsParams } from '@entities/queue';

type ApiResponse<T> = { success: boolean; data: T };

export async function getQueueOverview(): Promise<QueueOverview> {
  const { data } = await apiClient.get<ApiResponse<QueueOverview>>('/api/v1/admin/queues');
  return data.data;
}

export async function getQueueStats(queueName: string): Promise<QueueStats> {
  const { data } = await apiClient.get<ApiResponse<QueueStats>>(`/api/v1/admin/queues/${queueName}`);
  return data.data;
}

export async function getQueueJobs(queueName: string, params: ListJobsParams): Promise<JobInfo[]> {
  const { data } = await apiClient.get<ApiResponse<JobInfo[]>>(`/api/v1/admin/queues/${queueName}/jobs`, {
    params: { state: params.state, page: params.page ?? 1, size: params.size ?? 20 },
  });
  return data.data;
}

export async function getJob(queueName: string, jobId: string): Promise<JobInfo> {
  const { data } = await apiClient.get<ApiResponse<JobInfo>>(`/api/v1/admin/queues/${queueName}/jobs/${jobId}`);
  return data.data;
}

export async function retryJob(queueName: string, jobId: string): Promise<void> {
  await apiClient.post(`/api/v1/admin/queues/${queueName}/jobs/${jobId}/retry`);
}

export async function removeJob(queueName: string, jobId: string): Promise<void> {
  await apiClient.delete(`/api/v1/admin/queues/${queueName}/jobs/${jobId}`);
}

export async function drainQueue(queueName: string): Promise<void> {
  await apiClient.delete(`/api/v1/admin/queues/${queueName}`);
}
