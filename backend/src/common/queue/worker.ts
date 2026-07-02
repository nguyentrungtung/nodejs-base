import { Worker, Job } from 'bullmq';
import { getBullMQConnectionOpts } from '../cache/redis';
import { logger } from '../logger/logger';
import { QUEUE_DEFAULT_CONFIGS, QueueName } from './queue-registry';

type JobProcessor = (job: Job) => Promise<void>;

const workers: Worker[] = [];

export function createWorker(queueName: QueueName, processor: JobProcessor): Worker {
  const cfg = QUEUE_DEFAULT_CONFIGS[queueName];
  const worker = new Worker(queueName, processor, {
    connection: getBullMQConnectionOpts(),
    concurrency: cfg.concurrency,
    lockDuration: cfg.timeout * 2,
    lockRenewTime: Math.floor(cfg.timeout / 2),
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
