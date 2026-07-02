import { Queue, Job, JobsOptions } from 'bullmq';
import { getBullMQConnectionOpts } from '../../cache/redis';
import { logger } from '../../logger/logger';
import {
  EnqueueOptions,
  JobDispatcher,
  JobInfo,
  JobState,
  PRIORITY_MAP,
  QueueStats,
  ScheduleInfo,
} from '../dispatcher';
import { QUEUE_DEFAULT_CONFIGS, QueueName } from '../queue-registry';

class BullMQAdapter implements JobDispatcher {
  private queues = new Map<string, Queue>();

  private getQueue(name: string): Queue {
    if (!this.queues.has(name)) {
      const cfg = QUEUE_DEFAULT_CONFIGS[name as QueueName] ?? QUEUE_DEFAULT_CONFIGS['low'];
      this.queues.set(
        name,
        new Queue(name, {
          connection: getBullMQConnectionOpts(),
          defaultJobOptions: {
            removeOnComplete: cfg.removeOnComplete,
            removeOnFail: cfg.removeOnFail,
            attempts: cfg.attempts,
            backoff: cfg.backoff,
          },
        }),
      );
    }
    return this.queues.get(name)!;
  }

  private mapJob(job: Job, queueName: string): JobInfo {
    return {
      id: job.id ?? '',
      name: job.name,
      queue: queueName,
      state: 'waiting' as JobState,
      data: job.data,
      progress: typeof job.progress === 'number' ? job.progress : 0,
      attemptsMade: job.attemptsMade,
      maxAttempts: job.opts.attempts ?? 3,
      failedReason: job.failedReason,
      stacktrace: job.stacktrace ?? undefined,
      createdAt: job.timestamp,
      processedAt: job.processedOn ?? undefined,
      finishedAt: job.finishedOn ?? undefined,
      returnValue: job.returnvalue,
    };
  }

  async enqueue<T>(queueName: string, jobName: string, data: T, options?: EnqueueOptions): Promise<string> {
    try {
      const queue = this.getQueue(queueName);
      const cfg = QUEUE_DEFAULT_CONFIGS[queueName as QueueName] ?? QUEUE_DEFAULT_CONFIGS['low'];
      const jobOptions: JobsOptions = {
        priority: options?.priority ? PRIORITY_MAP[options.priority] : PRIORITY_MAP.default,
        attempts: options?.attempts ?? cfg.attempts,
        delay: options?.delay,
        jobId: options?.jobId,
        backoff: options?.backoff ?? cfg.backoff,
        removeOnComplete: options?.removeOnComplete ?? cfg.removeOnComplete,
        removeOnFail: options?.removeOnFail ?? cfg.removeOnFail,
      };
      const job = await queue.add(jobName, data, jobOptions);
      return job.id ?? '';
    } catch (err) {
      logger.error({ queueName, jobName, error: (err as Error).message }, 'Failed to enqueue job');
      throw err;
    }
  }

  async enqueueDelayed<T>(
    queueName: string,
    jobName: string,
    data: T,
    delayMs: number,
    options?: Omit<EnqueueOptions, 'delay'>,
  ): Promise<string> {
    return this.enqueue(queueName, jobName, data, { ...options, delay: delayMs });
  }

  async upsertSchedule(
    schedulerId: string,
    cron: string,
    queueName: string,
    jobName: string,
    data?: unknown,
  ): Promise<void> {
    try {
      const queue = this.getQueue(queueName);
      await queue.upsertJobScheduler(schedulerId, { pattern: cron }, { name: jobName, data: data ?? {} });
      logger.debug({ schedulerId, cron, queueName, jobName }, 'Schedule upserted');
    } catch (err) {
      logger.error({ schedulerId, queueName, error: (err as Error).message }, 'Failed to upsert schedule');
      throw err;
    }
  }

  async removeSchedule(schedulerId: string, queueName: string): Promise<void> {
    try {
      const queue = this.getQueue(queueName);
      await queue.removeJobScheduler(schedulerId);
      logger.debug({ schedulerId, queueName }, 'Schedule removed');
    } catch (err) {
      logger.error({ schedulerId, queueName, error: (err as Error).message }, 'Failed to remove schedule');
      throw err;
    }
  }

  async getQueueStats(queueName: string): Promise<QueueStats> {
    try {
      const queue = this.getQueue(queueName);
      const counts = await queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
      const paused = await queue.isPaused();
      return {
        name: queueName,
        waiting: counts.waiting ?? 0,
        active: counts.active ?? 0,
        completed: counts.completed ?? 0,
        failed: counts.failed ?? 0,
        delayed: counts.delayed ?? 0,
        paused,
      };
    } catch (err) {
      logger.error({ queueName, error: (err as Error).message }, 'Failed to get queue stats');
      throw err;
    }
  }

  async listAllQueues(): Promise<string[]> {
    return Array.from(this.queues.keys());
  }

  async listJobs(queueName: string, state: JobState, page: number, pageSize: number): Promise<JobInfo[]> {
    try {
      const queue = this.getQueue(queueName);
      const offset = (page - 1) * pageSize;
      const jobs = await queue.getJobs([state], offset, offset + pageSize - 1);
      const results = await Promise.all(
        jobs.map(async (job) => {
          const jobState = (await job.getState()) as JobState;
          return { ...this.mapJob(job, queueName), state: jobState };
        }),
      );
      return results;
    } catch (err) {
      logger.error({ queueName, state, error: (err as Error).message }, 'Failed to list jobs');
      throw err;
    }
  }

  async getJob(queueName: string, jobId: string): Promise<JobInfo | null> {
    try {
      const queue = this.getQueue(queueName);
      const job = await queue.getJob(jobId);
      if (!job) return null;
      const state = (await job.getState()) as JobState;
      return { ...this.mapJob(job, queueName), state };
    } catch (err) {
      logger.error({ queueName, jobId, error: (err as Error).message }, 'Failed to get job');
      throw err;
    }
  }

  async retryJob(queueName: string, jobId: string): Promise<void> {
    try {
      const queue = this.getQueue(queueName);
      const job = await queue.getJob(jobId);
      if (!job) throw new Error(`Job ${jobId} not found in queue ${queueName}`);
      await job.retry();
      logger.debug({ queueName, jobId }, 'Job retried');
    } catch (err) {
      logger.error({ queueName, jobId, error: (err as Error).message }, 'Failed to retry job');
      throw err;
    }
  }

  async removeJob(queueName: string, jobId: string): Promise<void> {
    try {
      const queue = this.getQueue(queueName);
      const job = await queue.getJob(jobId);
      if (!job) throw new Error(`Job ${jobId} not found in queue ${queueName}`);
      await job.remove();
      logger.debug({ queueName, jobId }, 'Job removed');
    } catch (err) {
      logger.error({ queueName, jobId, error: (err as Error).message }, 'Failed to remove job');
      throw err;
    }
  }

  async drainQueue(queueName: string): Promise<void> {
    try {
      const queue = this.getQueue(queueName);
      await queue.drain();
      logger.info({ queueName }, 'Queue drained');
    } catch (err) {
      logger.error({ queueName, error: (err as Error).message }, 'Failed to drain queue');
      throw err;
    }
  }

  async listSchedules(queueName: string): Promise<ScheduleInfo[]> {
    try {
      const queue = this.getQueue(queueName);
      const schedulers = await queue.getJobSchedulers();
      return schedulers.map((s) => ({
        schedulerId: s.id ?? '',
        pattern: s.pattern ?? '',
        queueName,
        jobName: s.name ?? '',
        nextRun: s.next ? new Date(Number(s.next)) : undefined,
      }));
    } catch (err) {
      logger.error({ queueName, error: (err as Error).message }, 'Failed to list schedules');
      throw err;
    }
  }

  async closeAll(): Promise<void> {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }

  getQueueInstance(name: string): Queue {
    return this.getQueue(name);
  }
}

export const bullmqAdapter = new BullMQAdapter();
