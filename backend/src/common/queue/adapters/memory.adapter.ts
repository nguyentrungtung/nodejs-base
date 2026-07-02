import {
  EnqueueOptions,
  JobDispatcher,
  JobInfo,
  JobState,
  QueueStats,
  ScheduleInfo,
} from '../dispatcher';

type JobHandler<T = unknown> = (data: T) => Promise<void>;

class MemoryAdapter implements JobDispatcher {
  private handlers = new Map<string, JobHandler>();
  private jobStore = new Map<string, JobInfo>();
  private scheduleStore = new Map<string, { cron: string; queueName: string; jobName: string; data?: unknown }>();
  private jobCounter = 0;

  registerHandler<T>(queueName: string, jobName: string, handler: JobHandler<T>): void {
    this.handlers.set(`${queueName}:${jobName}`, handler as JobHandler);
  }

  async enqueue<T>(queueName: string, jobName: string, data: T, options?: EnqueueOptions): Promise<string> {
    const id = `mem-${++this.jobCounter}-${Date.now()}`;
    const now = Date.now();
    const jobInfo: JobInfo = {
      id,
      name: jobName,
      queue: queueName,
      state: 'waiting',
      data,
      progress: 0,
      attemptsMade: 0,
      maxAttempts: options?.attempts ?? 3,
      createdAt: now,
    };
    this.jobStore.set(id, jobInfo);

    const handler = this.handlers.get(`${queueName}:${jobName}`);
    if (handler) {
      try {
        this.jobStore.set(id, { ...jobInfo, state: 'active', processedAt: Date.now() });
        await handler(data);
        this.jobStore.set(id, { ...jobInfo, state: 'completed', finishedAt: Date.now() });
      } catch (err) {
        this.jobStore.set(id, {
          ...jobInfo,
          state: 'failed',
          failedReason: (err as Error).message,
          finishedAt: Date.now(),
        });
        throw err;
      }
    }

    return id;
  }

  async enqueueDelayed<T>(
    queueName: string,
    jobName: string,
    data: T,
    _delayMs: number,
    options?: Omit<EnqueueOptions, 'delay'>,
  ): Promise<string> {
    return this.enqueue(queueName, jobName, data, options);
  }

  async upsertSchedule(schedulerId: string, cron: string, queueName: string, jobName: string, data?: unknown): Promise<void> {
    this.scheduleStore.set(schedulerId, { cron, queueName, jobName, data });
  }

  async removeSchedule(schedulerId: string, _queueName: string): Promise<void> {
    this.scheduleStore.delete(schedulerId);
  }

  async getQueueStats(queueName: string): Promise<QueueStats> {
    const queueJobs = Array.from(this.jobStore.values()).filter((j) => j.queue === queueName);
    return {
      name: queueName,
      waiting: queueJobs.filter((j) => j.state === 'waiting').length,
      active: queueJobs.filter((j) => j.state === 'active').length,
      completed: queueJobs.filter((j) => j.state === 'completed').length,
      failed: queueJobs.filter((j) => j.state === 'failed').length,
      delayed: queueJobs.filter((j) => j.state === 'delayed').length,
      paused: false,
    };
  }

  async listAllQueues(): Promise<string[]> {
    return Array.from(new Set(Array.from(this.jobStore.values()).map((j) => j.queue)));
  }

  async listJobs(queueName: string, state: JobState, page: number, pageSize: number): Promise<JobInfo[]> {
    const filtered = Array.from(this.jobStore.values()).filter(
      (j) => j.queue === queueName && j.state === state,
    );
    const offset = (page - 1) * pageSize;
    return filtered.slice(offset, offset + pageSize);
  }

  async getJob(_queueName: string, jobId: string): Promise<JobInfo | null> {
    return this.jobStore.get(jobId) ?? null;
  }

  async retryJob(queueName: string, jobId: string): Promise<void> {
    const job = this.jobStore.get(jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);
    this.jobStore.set(jobId, { ...job, state: 'waiting', failedReason: undefined });
  }

  async removeJob(_queueName: string, jobId: string): Promise<void> {
    this.jobStore.delete(jobId);
  }

  async drainQueue(queueName: string): Promise<void> {
    for (const [id, job] of this.jobStore.entries()) {
      if (job.queue === queueName && job.state === 'waiting') {
        this.jobStore.delete(id);
      }
    }
  }

  async listSchedules(_queueName: string): Promise<ScheduleInfo[]> {
    return Array.from(this.scheduleStore.entries()).map(([id, s]) => ({
      schedulerId: id,
      pattern: s.cron,
      queueName: s.queueName,
      jobName: s.jobName,
    }));
  }

  getAllJobs(): JobInfo[] {
    return Array.from(this.jobStore.values());
  }

  getJobs() {
    return Array.from(this.jobStore.values()).map((j) => ({
      queue: j.queue,
      name: j.name,
      data: j.data,
      id: j.id,
    }));
  }

  clear(): void {
    this.jobStore.clear();
    this.scheduleStore.clear();
    this.jobCounter = 0;
  }
}

export const memoryAdapter = new MemoryAdapter();
