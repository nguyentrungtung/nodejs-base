export const QUEUES = {
  MAIL: 'mail',
  NOTIFICATION: 'notification',
  LOW: 'low',
  EVENT_CALENDAR: 'event-calendar',
  LIFECYCLE: 'lifecycle',
  WEBHOOK: 'webhook',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export interface QueueDefaultConfig {
  attempts: number;
  timeout: number;
  backoff: { type: 'exponential' | 'fixed'; delay: number };
  removeOnComplete: number | boolean;
  removeOnFail: number | boolean;
  concurrency: number;
}

export const QUEUE_DEFAULT_CONFIGS: Record<QueueName, QueueDefaultConfig> = {
  [QUEUES.MAIL]: {
    attempts: 5,
    timeout: 30_000,
    backoff: { type: 'exponential', delay: 2_000 },
    removeOnComplete: 200,
    removeOnFail: false,
    concurrency: 10,
  },
  [QUEUES.NOTIFICATION]: {
    attempts: 3,
    timeout: 10_000,
    backoff: { type: 'exponential', delay: 1_000 },
    removeOnComplete: 500,
    removeOnFail: false,
    concurrency: 20,
  },
  [QUEUES.LOW]: {
    attempts: 3,
    timeout: 300_000,
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: 50,
    removeOnFail: false,
    concurrency: 2,
  },
  [QUEUES.EVENT_CALENDAR]: {
    attempts: 3,
    timeout: 60_000,
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: 50,
    removeOnFail: false,
    concurrency: 1,
  },
  [QUEUES.LIFECYCLE]: {
    attempts: 1,
    timeout: 300_000,
    backoff: { type: 'fixed', delay: 0 },
    removeOnComplete: 30,
    removeOnFail: false,
    concurrency: 1,
  },
  [QUEUES.WEBHOOK]: {
    attempts: 5,
    timeout: 15_000,
    backoff: { type: 'exponential', delay: 3_000 },
    removeOnComplete: 100,
    removeOnFail: false,
    concurrency: 10,
  },
} as const;
