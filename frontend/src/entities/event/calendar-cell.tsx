// T020 — Single calendar day cell component

import { format } from 'date-fns';
import { clsx } from 'clsx';
import type { CalendarDay } from './calendar-grid';
import type { EventSummary, EventColor } from './types';

/** Tailwind background classes per color tag.
 *  Must be a static lookup — Tailwind purges dynamic class strings. */
const COLOR_DOT_CLASS: Record<EventColor, string> = {
  red: 'bg-red-400',
  orange: 'bg-orange-400',
  yellow: 'bg-yellow-400',
  green: 'bg-green-400',
  blue: 'bg-blue-400',
  purple: 'bg-purple-400',
  pink: 'bg-pink-400',
  gray: 'bg-gray-400',
};

interface CalendarCellProps {
  day: CalendarDay;
  events: EventSummary[];
}

export function CalendarCell({ day, events }: CalendarCellProps) {
  const dayNumber = format(day.date, 'd');
  const dotClass = (color: string) =>
    COLOR_DOT_CLASS[color as EventColor] ?? 'bg-gray-400';

  return (
    <div
      className={clsx(
        'min-h-[80px] border-r border-b border-border p-1 flex flex-col',
        !day.isCurrentMonth && 'bg-muted/20',
        day.isToday && 'bg-primary/8 ring-1 ring-inset ring-primary',
      )}
    >
      {/* Day number */}
      <span
        className={clsx(
          'text-xs font-semibold self-start mb-0.5 leading-none',
          day.isToday
            ? 'w-5 h-5 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px]'
            : !day.isCurrentMonth
              ? 'text-muted-foreground'
              : 'text-foreground',
        )}
      >
        {dayNumber}
      </span>

      {/* Event chips */}
      <div className="flex flex-col gap-0.5 overflow-y-auto max-h-[56px]">
        {events.map((event) => (
          <div
            key={event.id}
            className="flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight truncate bg-accent/50 hover:bg-accent cursor-default"
            title={`${event.title}${event.timeOfDay ? ` · ${event.timeOfDay}` : ''}`}
          >
            <span
              className={clsx('shrink-0 w-2 h-2 rounded-full', dotClass(event.colorTag))}
            />
            <span className="truncate">{event.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
