export type JobPriority = 'critical' | 'high' | 'default' | 'low';

export const PRIORITY_MAP: Record<JobPriority, number> = {
  critical: 1,
  high: 2,
  default: 3,
  low: 4,
};

export interface BackoffConfig {
  type: 'exponential' | 'fixed';
  delay: number;
}

export interface EnqueueOptions {
  priority?: JobPriority;
  delay?: number;
  attempts?: number;
  backoff?: BackoffConfig;
  timeout?: number;
  jobId?: string;
  removeOnComplete?: number | boolean;
  removeOnFail?: number | boolean;
}

export interface QueueStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: boolean;
}

export type JobState = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed';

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

export interface ScheduleInfo {
  schedulerId: string;
  pattern: string;
  queueName: string;
  jobName: string;
  nextRun?: Date;
}

export interface JobDispatcher {
  enqueue<T>(queueName: string, jobName: string, data: T, options?: EnqueueOptions): Promise<string>;
  enqueueDelayed<T>(queueName: string, jobName: string, data: T, delayMs: number, options?: Omit<EnqueueOptions, 'delay'>): Promise<string>;

  upsertSchedule(schedulerId: string, cron: string, queueName: string, jobName: string, data?: unknown): Promise<void>;
  removeSchedule(schedulerId: string, queueName: string): Promise<void>;

  getQueueStats(queueName: string): Promise<QueueStats>;
  listAllQueues(): Promise<string[]>;
  listJobs(queueName: string, state: JobState, page: number, pageSize: number): Promise<JobInfo[]>;
  getJob(queueName: string, jobId: string): Promise<JobInfo | null>;
  retryJob(queueName: string, jobId: string): Promise<void>;
  removeJob(queueName: string, jobId: string): Promise<void>;
  drainQueue(queueName: string): Promise<void>;
  listSchedules(queueName: string): Promise<ScheduleInfo[]>;
}
