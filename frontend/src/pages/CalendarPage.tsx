// T022 / T037 — CalendarPage: shell that renders the notification banner + CalendarGrid

import { Calendar } from 'lucide-react';
import { CalendarGrid } from '@features/event-calendar';
import { NotificationBanner } from '@features/event-calendar/ui/notification-banner';

export function CalendarPage() {
  return (
    <div className="space-y-4">
      {/* Page title */}
      <div className="flex items-center gap-2 mb-2">
        <Calendar className="h-5 w-5 text-muted-foreground" />
        <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>
      </div>

      {/* Pending event notifications — renders nothing when list is empty */}
      <NotificationBanner />

      {/* Delegates all state, data-fetching, header, and grid rendering to the feature layer */}
      <CalendarGrid />
    </div>
  );
}
