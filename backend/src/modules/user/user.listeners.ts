import { eventBus } from '@common/events/mitt-event-bus';
import { logger } from '@common/logger/logger';
import { incrementUserStorage, decrementUserStorage } from './index';

export function registerUserListeners(): void {
  eventBus.on('role.assigned', (payload) => {
    logger.info({ event: 'role.assigned', userId: payload.userId }, 'Role assigned to user');
  });

  eventBus.on('storage.used', (payload) => {
    incrementUserStorage(payload.userId, payload.bytes).catch((err) => {
      logger.error({ err, userId: payload.userId }, 'Failed to increment storage_used_bytes');
    });
  });

  eventBus.on('storage.freed', (payload) => {
    decrementUserStorage(payload.userId, payload.bytes).catch((err) => {
      logger.error({ err, userId: payload.userId }, 'Failed to decrement storage_used_bytes');
    });
  });
}
