import { config } from '../../config/env.config';
import { bullmqAdapter } from './adapters/bullmq.adapter';
import { memoryAdapter } from './adapters/memory.adapter';
import { JobDispatcher } from './dispatcher';

export function getDispatcher(): JobDispatcher {
  return config.queue.driver === 'memory' ? memoryAdapter : bullmqAdapter;
}

// Singleton dispatcher
export const jobDispatcher: JobDispatcher = getDispatcher();

export * from './dispatcher';
export * from './queue-registry';
export * from './handler-registry';
