import { eventBus } from '@common/events/mitt-event-bus';
import { dispatch } from './notification.service';
import { logger } from '@common/logger/logger';

export function registerNotificationListeners(): void {
  // user.registered payload: { userId: string; email: string; firstName: string }
  eventBus.on('user.registered', async (payload) => {
    try {
      await dispatch({
        userId: payload.userId,
        type: 'welcome',
        title: 'Welcome to MyApp!',
        body: 'Your account has been created. Please verify your email.',
        channels: ['email'],
      });
    } catch (err) {
      logger.error({ err, event: 'user.registered' }, 'Failed to send welcome notification');
    }
  });

  // role.assigned payload: { userId: string; roleId: string; assignedBy: string }
  eventBus.on('role.assigned', async (payload) => {
    try {
      await dispatch({
        userId: payload.userId,
        type: 'role.assigned',
        title: 'Role assigned',
        body: 'A new role has been assigned to your account.',
        channels: ['inapp'],
      });
    } catch (err) {
      logger.error({ err, event: 'role.assigned' }, 'Failed to send role assignment notification');
    }
  });

  // event.notification.due payload: new event reminder created for a user
  eventBus.on('event.notification.due', async (payload) => {
    try {
      const when = payload.triggerType === 'day_of' ? 'today' : 'coming up';
      await dispatch({
        userId: payload.userId,
        type: 'event.reminder',
        title: `Event reminder: ${payload.eventTitle}`,
        body: `Your event "${payload.eventTitle}" is ${when} on ${payload.eventDate}.`,
        channels: ['inapp'],
      });
    } catch (err) {
      logger.error({ err, event: 'event.notification.due' }, 'Failed to send event reminder notification');
    }
  });
}
