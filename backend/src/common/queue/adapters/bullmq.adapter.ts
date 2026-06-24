import { Queue, JobsOptions } from 'bullmq';
import { redis } from '../../cache/redis';
import { EnqueueOptions, JobDispatcher, PRIORITY_MAP } from '../dispatcher';

class BullMQAdapter implements JobDispatcher {
  private queues = new Map<string, Queue>();

  private getQueue(name: string): Queue {
    if (!this.queues.has(name)) {
      this.queues.set(
        name,
        new Queue(name, {
          connection: redis,
          defaultJobOptions: {
            removeOnComplete: 100,
            removeOnFail: 500,
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 1000,
            },
          },
        })
      );
    }
    return this.queues.get(name)!;
  }

  async enqueue<T>(
    queueName: string,
    jobName: string,
    data: T,
    options?: EnqueueOptions
  ): Promise<string> {
    const queue = this.getQueue(queueName);
    const jobOptions: JobsOptions = {
      priority: options?.priority ? PRIORITY_MAP[options.priority] : PRIORITY_MAP.default,
      attempts: options?.attempts ?? 3,
      delay: options?.delay,
      jobId: options?.jobId,
    };
    const job = await queue.add(jobName, data, jobOptions);
    return job.id ?? '';
  }

  async enqueueDelayed<T>(
    queueName: string,
    jobName: string,
    data: T,
    delayMs: number
  ): Promise<string> {
    return this.enqueue(queueName, jobName, data, { delay: delayMs });
  }

  async closeAll(): Promise<void> {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }
}

export const bullmqAdapter = new BullMQAdapter();
