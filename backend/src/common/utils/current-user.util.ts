import { AsyncLocalStorage } from 'async_hooks';

interface UserContext {
  userId: string;
  email?: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
}

const userContextStorage = new AsyncLocalStorage<UserContext>();

export function runWithUserContext<T>(context: UserContext, fn: () => T): T {
  return userContextStorage.run(context, fn);
}

export function getCurrentUserContext(): UserContext | undefined {
  return userContextStorage.getStore();
}

export function getCurrentUserId(): string | undefined {
  return userContextStorage.getStore()?.userId;
}
