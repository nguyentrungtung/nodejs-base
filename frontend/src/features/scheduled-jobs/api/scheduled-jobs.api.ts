import { apiClient } from '@shared/api/client';
import type { ScheduledJobRecord, JobExecutionLog, CreateScheduledJobDto } from '@entities/queue';

type ApiResponse<T> = { success: boolean; data: T };

export interface UpdateScheduledJobDto {
  cronExpression?: string;
  maxAttempts?: number;
  enabled?: boolean;
  description?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export async function listScheduledJobs(): Promise<ScheduledJobRecord[]> {
  const { data } = await apiClient.get<ApiResponse<ScheduledJobRecord[]>>('/api/v1/admin/scheduled-jobs');
  return data.data;
}

export async function getScheduledJob(id: string): Promise<ScheduledJobRecord> {
  const { data } = await apiClient.get<ApiResponse<ScheduledJobRecord>>(`/api/v1/admin/scheduled-jobs/${id}`);
  return data.data;
}

export async function createScheduledJob(dto: CreateScheduledJobDto): Promise<ScheduledJobRecord> {
  const { data } = await apiClient.post<ApiResponse<ScheduledJobRecord>>(
    '/api/v1/admin/scheduled-jobs',
    dto,
  );
  return data.data;
}

export async function updateScheduledJob(id: string, dto: UpdateScheduledJobDto): Promise<ScheduledJobRecord> {
  const { data } = await apiClient.patch<ApiResponse<ScheduledJobRecord>>(
    `/api/v1/admin/scheduled-jobs/${id}`,
    dto,
  );
  return data.data;
}

export async function deleteScheduledJob(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/admin/scheduled-jobs/${id}`);
}

export async function triggerScheduledJob(id: string): Promise<{ jobId: string }> {
  const { data } = await apiClient.post<ApiResponse<{ jobId: string }>>(
    `/api/v1/admin/scheduled-jobs/${id}/trigger`,
  );
  return data.data;
}

export async function listExecutionLogs(
  scheduledJobId: string,
  page = 1,
  size = 20,
): Promise<PaginatedResult<JobExecutionLog>> {
  const { data } = await apiClient.get<ApiResponse<PaginatedResult<JobExecutionLog>>>(
    `/api/v1/admin/scheduled-jobs/${scheduledJobId}/execution-logs`,
    { params: { page, size } },
  );
  return data.data;
}

export async function getHandlerKeys(): Promise<string[]> {
  const { data } = await apiClient.get<ApiResponse<{ handlers: string[] }>>('/api/v1/admin/queue-handlers');
  return data.data.handlers;
}
