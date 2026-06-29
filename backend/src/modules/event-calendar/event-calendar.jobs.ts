// T032 — Daily notification scanner job handler
// Called by the BullMQ scheduler in src/jobs/scheduler.ts

import { differenceInCalendarDays } from 'date-fns';
import { logger } from '@common/logger/logger';
import * as repo from './event-calendar.repository';

/**
 * Scans all users with notifications enabled and creates/upserts pending
 * `tbl_event_notifications` rows for upcoming events.
 *
 * Trigger types:
 *  - 'day_of'  — event is today
 *  - 'advance' — event is within the user's advanceDays window
 *
 * Also cleans up pending notifications for past events.
 */
export async function processEventNotifications(): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  logger.info('event-notification-scanner: starting');

  // 1. Get all users with notification settings enabled
  const settings = await repo.findAllEnabledNotificationSettings();
  let upsertedCount = 0;

  for (const { userId, advanceDays } of settings) {
    // 2. Compute the advance window end (advanceDays from today)
    const windowEnd = new Date(today);
    windowEnd.setDate(windowEnd.getDate() + advanceDays);
    windowEnd.setHours(23, 59, 59, 999);

    // 3. Find events in window [today, today + advanceDays]
    const upcomingEvents = await repo.findUpcomingEvents(userId, today, windowEnd);

    for (const event of upcomingEvents) {
      const eventDay = new Date(event.eventDate);
      eventDay.setHours(0, 0, 0, 0);

      const daysUntil = differenceInCalendarDays(eventDay, today);
      const triggerType = daysUntil === 0 ? 'day_of' : 'advance';

      await repo.upsertEventNotification({
        userId,
        eventId: event.id,
        triggerType,
        triggeredAt: new Date(),
      });

      upsertedCount++;
    }

    // 4. Clean up pending notifications for past events
    await repo.deletePendingForPastEvents(userId);
  }

  logger.info(
    { usersProcessed: settings.length, notificationsUpserted: upsertedCount },
    'event-notification-scanner: complete',
  );
}
