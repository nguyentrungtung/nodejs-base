import { EnqueueOptions, JobDispatcher } from '../dispatcher';

type JobHandler<T = unknown> = (data: T) => Promise<void>;

class MemoryAdapter implements JobDispatcher {
  private handlers = new Map<string, JobHandler>();
  private jobs: Array<{ queue: string; name: string; data: unknown; id: string }> = [];

  registerHandler<T>(queueName: string, jobName: string, handler: JobHandler<T>): void {
    this.handlers.set(`${queueName}:${jobName}`, handler as JobHandler);
  }

  async enqueue<T>(
    queueName: string,
    jobName: string,
    data: T,
    _options?: EnqueueOptions
  ): Promise<string> {
    const id = `mem-${Date.now()}-${Math.random()}`;
    this.jobs.push({ queue: queueName, name: jobName, data, id });

    // Execute synchronously for test predictability
    const handler = this.handlers.get(`${queueName}:${jobName}`);
    if (handler) {
      await handler(data);
    }

    return id;
  }

  async enqueueDelayed<T>(
    queueName: string,
    jobName: string,
    data: T,
    _delayMs: number
  ): Promise<string> {
    return this.enqueue(queueName, jobName, data);
  }

  getJobs() {
    return [...this.jobs];
  }

  clear() {
    this.jobs = [];
  }
}

export const memoryAdapter = new MemoryAdapter();
