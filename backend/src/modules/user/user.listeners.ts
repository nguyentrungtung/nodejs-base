import { eventBus } from '@common/events/mitt-event-bus';
import { logger } from '@common/logger/logger';

export function registerUserListeners(): void {
  eventBus.on('role.assigned', (payload) => {
    logger.info({ event: 'role.assigned', userId: payload.userId }, 'Role assigned to user');
  });
}
