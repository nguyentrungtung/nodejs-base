export type { QueueStats, JobInfo, JobState, ScheduleInfo } from '@common/queue';
import type { QueueStats, JobInfo, JobState } from '@common/queue';

export interface QueueOverview {
  queues: QueueStats[];
  totalFailed: number;
  totalWaiting: number;
  totalActive: number;
}

export interface JobDetail extends JobInfo {
  queueName: string;
}

export interface ListJobsQuery {
  state: JobState;
  page: number;
  size: number;
}

export interface ScheduledJobRecord {
  id: string;
  name: string;
  displayName: string;
  cronExpression: string;
  queueName: string;
  jobName: string;
  jobData: Record<string, unknown>;
  maxAttempts: number;
  enabled: boolean;
  isSystem: boolean;
  description: string | null;
  lastRunAt: Date | null;
  lastRunSuccess: boolean | null;
  lastRunError: string | null;
  nextRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
}

export interface CreateScheduledJobDto {
  name: string;
  displayName: string;
  jobName: string;
  queueName: string;
  cronExpression: string;
  maxAttempts?: number;
  description?: string;
  jobData?: Record<string, unknown>;
  createdBy?: string;
}

export interface UpdateScheduledJobDto {
  cronExpression?: string;
  maxAttempts?: number;
  enabled?: boolean;
  description?: string;
  updatedBy?: string;
}

export interface JobExecutionLogRecord {
  id: string;
  scheduledJobId: string;
  startedAt: Date;
  finishedAt: Date | null;
  durationMs: number | null;
  success: boolean;
  errorMessage: string | null;
  triggeredBy: string;
  createdAt: Date;
}
