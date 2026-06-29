// T021 (plan.md) — Full calendar grid: header row + day cells with events

import { format } from 'date-fns';
import { CalendarHeader } from './CalendarHeader';
import { CalendarCell } from '@entities/event/calendar-cell';
import { useCalendar } from '../model/useCalendar';
import { useEvents } from '@entities/event/use-events';
import { LoadingSpinner } from '@shared/ui/loading-spinner';

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface CalendarGridProps {
  /** Optional callback wired from the page to open notification settings */
  onSettings?: () => void;
}

export function CalendarGrid({ onSettings }: CalendarGridProps) {
  const { monthStr, monthLabel, grid, prevMonth, nextMonth } = useCalendar();
  const { data: events = [], isLoading, isError } = useEvents(monthStr);

  return (
    <div className="space-y-4">
      <CalendarHeader
        label={monthLabel}
        onPrev={prevMonth}
        onNext={nextMonth}
        onSettings={onSettings}
      />

      {isLoading && <LoadingSpinner className="h-40" />}

      {isError && !isLoading && (
        <p className="text-center text-sm text-destructive py-6">
          Failed to load events. Please try again.
        </p>
      )}

      {!isLoading && !isError && (
        <div className="border border-border rounded-lg overflow-hidden">
          {/* Weekday header */}
          <div className="grid grid-cols-7 border-b border-border bg-muted/30">
            {WEEK_DAYS.map((day) => (
              <div
                key={day}
                className="text-center text-xs font-semibold py-2 text-muted-foreground uppercase tracking-wide"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7">
            {grid.map((day) => (
              <CalendarCell
                key={format(day.date, 'yyyy-MM-dd')}
                day={day}
                events={events.filter(
                  (e) => e.eventDate === format(day.date, 'yyyy-MM-dd'),
                )}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
