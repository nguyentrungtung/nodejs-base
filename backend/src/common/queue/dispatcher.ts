export type JobPriority = 'critical' | 'high' | 'default' | 'low';

const PRIORITY_MAP: Record<JobPriority, number> = {
  critical: 1,
  high: 2,
  default: 3,
  low: 4,
};

export interface EnqueueOptions {
  priority?: JobPriority;
  delay?: number; // ms
  attempts?: number;
  jobId?: string;
}

export interface JobDispatcher {
  enqueue<T>(queueName: string, jobName: string, data: T, options?: EnqueueOptions): Promise<string>;
  enqueueDelayed<T>(queueName: string, jobName: string, data: T, delayMs: number): Promise<string>;
}

export { PRIORITY_MAP };
