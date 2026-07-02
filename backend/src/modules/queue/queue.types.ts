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
  enabled: boolean;
  description: string | null;
  lastRunAt: Date | null;
  lastRunSuccess: boolean | null;
  lastRunError: string | null;
  nextRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateScheduledJobDto {
  cronExpression?: string;
  enabled?: boolean;
}
