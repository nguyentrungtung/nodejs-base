// T020 / T026 — Single calendar day cell component

import { ReactNode } from 'react';
import { format } from 'date-fns';
import { clsx } from 'clsx';
import type { CalendarDay } from './calendar-grid';

interface CalendarCellProps {
  day: CalendarDay;
  /**
   * Event chips rendered by the feature layer (e.g. <EventCard /> components).
   * Keeping event rendering in the feature layer avoids importing feature
   * components into the entity layer (FSD boundary compliance).
   */
  children?: ReactNode;
  /**
   * Called when the user clicks the empty area of the cell to create a new event.
   * The date string (YYYY-MM-DD) is computed internally.
   */
  onDayClick?: (dateStr: string) => void;
}

export function CalendarCell({ day, children, onDayClick }: CalendarCellProps) {
  const dayNumber = format(day.date, 'd');
  const dateStr = format(day.date, 'yyyy-MM-dd');

  return (
    <div
      className={clsx(
        'min-h-[80px] border-r border-b border-border p-1 flex flex-col',
        !day.isCurrentMonth && 'bg-muted/20',
        day.isToday && 'bg-primary/8 ring-1 ring-inset ring-primary',
        onDayClick && 'cursor-pointer',
      )}
      onClick={() => onDayClick?.(dateStr)}
      role={onDayClick ? 'button' : undefined}
      tabIndex={onDayClick ? 0 : undefined}
      onKeyDown={(e) => e.key === 'Enter' && onDayClick?.(dateStr)}
      aria-label={`${dateStr}${onDayClick ? ' — click to add event' : ''}`}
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

      {/* Event chips (provided by feature layer) */}
      <div
        className="flex flex-col gap-0.5 overflow-y-auto max-h-[56px]"
        onClick={(e) => e.stopPropagation()} // prevent chip clicks from bubbling to day-click
      >
        {children}
      </div>
    </div>
  );
}
