// T036 — In-app notification banner: one dismissible card per pending notification

import { X, Bell } from 'lucide-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { usePendingNotifications, useDismissNotification } from '../model/use-notifications';

/** Static color dot map — never build class names dynamically (Tailwind purge). */
const COLOR_DOT_CLASS: Record<string, string> = {
  red: 'bg-red-400',
  orange: 'bg-orange-400',
  yellow: 'bg-yellow-400',
  green: 'bg-green-400',
  blue: 'bg-blue-400',
  purple: 'bg-purple-400',
  pink: 'bg-pink-400',
  gray: 'bg-gray-400',
};

function getTriggerLabel(triggerType: 'advance' | 'day_of', eventDate: string): string {
  if (triggerType === 'day_of') return 'Today';
  const daysUntil = differenceInCalendarDays(parseISO(eventDate), new Date());
  return daysUntil > 0 ? `In ${daysUntil} day${daysUntil === 1 ? '' : 's'}` : 'Today';
}

/**
 * Renders one dismissible alert card per pending notification.
 * Returns null when there are no pending notifications.
 */
export function NotificationBanner() {
  const { data: notifications = [] } = usePendingNotifications();
  const dismissMutation = useDismissNotification();

  if (notifications.length === 0) return null;

  return (
    <div className="space-y-2" aria-label="Event notifications">
      {notifications.map((notification) => {
        const dotClass =
          COLOR_DOT_CLASS[notification.event.colorTag] ?? 'bg-gray-400';
        const triggerLabel = getTriggerLabel(
          notification.triggerType,
          notification.event.eventDate,
        );

        return (
          <div
            key={notification.id}
            className="flex items-start gap-3 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm"
            role="alert"
          >
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />

            <div className="flex flex-1 items-center gap-2 min-w-0">
              <span
                className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`}
                aria-hidden="true"
              />
              <span className="truncate font-medium">{notification.event.title}</span>
              <span className="text-muted-foreground shrink-0">
                {notification.event.eventDate}
              </span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary shrink-0">
                {triggerLabel}
              </span>
            </div>

            <button
              onClick={() => dismissMutation.mutate(notification.id)}
              disabled={dismissMutation.isPending}
              className="shrink-0 rounded-sm p-0.5 text-muted-foreground hover:text-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              aria-label={`Dismiss notification for ${notification.event.title}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
