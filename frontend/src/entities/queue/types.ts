export type JobState = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed';

export interface QueueStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: boolean;
}

export interface QueueOverview {
  queues: QueueStats[];
  totalFailed: number;
  totalWaiting: number;
  totalActive: number;
}

export interface JobInfo {
  id: string;
  name: string;
  queue: string;
  state: JobState;
  data: unknown;
  progress: number;
  attemptsMade: number;
  maxAttempts: number;
  failedReason?: string;
  stacktrace?: string[];
  createdAt: number;
  processedAt?: number;
  finishedAt?: number;
  returnValue?: unknown;
}

export interface ScheduledJobRecord {
  id: string;
  name: string;
  displayName: string;
  cronExpression: string;
  queueName: string;
  jobName: string;
  enabled: boolean;
  description: string | null;
  lastRunAt: string | null;
  lastRunSuccess: boolean | null;
  lastRunError: string | null;
  nextRunAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListJobsParams {
  state: JobState;
  page?: number;
  size?: number;
}
