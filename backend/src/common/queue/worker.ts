import { Worker, Job } from 'bullmq';
import { createBullMQConnection } from '../cache/redis';
import { logger } from '../logger/logger';

type JobProcessor = (job: Job) => Promise<void>;

const workers: Worker[] = [];

export function createWorker(queueName: string, processor: JobProcessor): Worker {
  const worker = new Worker(queueName, processor, {
    connection: createBullMQConnection(),
    concurrency: 5,
  });

  worker.on('completed', (job) => {
    logger.debug({ jobId: job.id, queue: queueName }, 'Job completed');
  });

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, queue: queueName, error: err.message }, 'Job failed');
  });

  workers.push(worker);
  return worker;
}

export async function closeAllWorkers(): Promise<void> {
  await Promise.all(workers.map((w) => w.close()));
}
