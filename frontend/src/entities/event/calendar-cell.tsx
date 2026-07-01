// T020 / T026 / T029 — Single calendar day cell component; droppable drop target via dnd-kit

import { ReactNode } from 'react';
import { format } from 'date-fns';
import { clsx } from 'clsx';
import { useDroppable } from '@dnd-kit/core';
import type { CalendarDay } from './calendar-grid';

interface CalendarCellProps {
  day: CalendarDay;
  /**
   * Event chips rendered by the feature layer (e.g. <EventCard /> components).
   * Keeping event rendering in the feature layer avoids importing feature
   * components into the entity layer (FSD boundary compliance).
   */
  children?: ReactNode;
  /** Called when the user clicks the cell to select this day. */
  onDayClick?: (dateStr: string) => void;
  /** Whether this cell is the currently selected day (drives ring highlight). */
  isSelected?: boolean;
}

export function CalendarCell({ day, children, onDayClick, isSelected }: CalendarCellProps) {
  const dayNumber = format(day.date, 'd');
  const dateStr = format(day.date, 'yyyy-MM-dd');

  // T029 — useDroppable: id is the YYYY-MM-DD date string so onDragEnd extracts the target date
  const { isOver, setNodeRef } = useDroppable({ id: dateStr });

  return (
    <div
      ref={setNodeRef}
      className={clsx(
        'min-h-[80px] border-r border-b border-border p-1 flex flex-col transition-colors',
        !day.isCurrentMonth && 'bg-muted/60',
        day.isToday && 'bg-primary/8',
        isSelected && 'bg-primary/10 ring-2 ring-inset ring-primary',
        !isSelected && day.isToday && 'ring-1 ring-inset ring-primary',
        onDayClick && 'cursor-pointer',
        isOver && 'bg-primary/20 ring-2 ring-inset ring-primary',
      )}
      onClick={() => onDayClick?.(dateStr)}
      role={onDayClick ? 'button' : undefined}
      tabIndex={onDayClick ? 0 : undefined}
      onKeyDown={(e) => e.key === 'Enter' && onDayClick?.(dateStr)}
      aria-label={`${dateStr}${onDayClick ? ' — click to select day' : ''}`}
    >
      {/* Day number */}
      <span
        className={clsx(
          'text-xs font-semibold self-start mb-0.5 leading-none',
          day.isToday
            ? 'w-5 h-5 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px]'
            : !day.isCurrentMonth
              ? 'text-muted-foreground/50'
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
