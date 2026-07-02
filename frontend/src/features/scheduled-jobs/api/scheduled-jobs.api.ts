import { apiClient } from '@shared/api/client';
import type { ScheduledJobRecord } from '@entities/queue';

type ApiResponse<T> = { success: boolean; data: T };

export interface UpdateScheduledJobDto {
  cronExpression?: string;
  enabled?: boolean;
}

export async function listScheduledJobs(): Promise<ScheduledJobRecord[]> {
  const { data } = await apiClient.get<ApiResponse<ScheduledJobRecord[]>>('/api/v1/admin/scheduled-jobs');
  return data.data;
}

export async function getScheduledJob(id: string): Promise<ScheduledJobRecord> {
  const { data } = await apiClient.get<ApiResponse<ScheduledJobRecord>>(`/api/v1/admin/scheduled-jobs/${id}`);
  return data.data;
}

export async function updateScheduledJob(id: string, dto: UpdateScheduledJobDto): Promise<ScheduledJobRecord> {
  const { data } = await apiClient.patch<ApiResponse<ScheduledJobRecord>>(
    `/api/v1/admin/scheduled-jobs/${id}`,
    dto,
  );
  return data.data;
}

export async function triggerScheduledJob(id: string): Promise<{ jobId: string }> {
  const { data } = await apiClient.post<ApiResponse<{ jobId: string }>>(
    `/api/v1/admin/scheduled-jobs/${id}/trigger`,
  );
  return data.data;
}
