import type { Job } from 'bullmq';

export type JobProcessor = (job: Job) => Promise<void>;

const HANDLER_REGISTRY = new Map<string, JobProcessor>();

export function registerHandler(key: string, processor: JobProcessor): void {
  HANDLER_REGISTRY.set(key, processor);
}

export function getHandler(key: string): JobProcessor | undefined {
  return HANDLER_REGISTRY.get(key);
}

export function isValidHandlerKey(key: string): boolean {
  return HANDLER_REGISTRY.has(key);
}

export function getRegisteredHandlerKeys(): string[] {
  return Array.from(HANDLER_REGISTRY.keys()).sort();
}
