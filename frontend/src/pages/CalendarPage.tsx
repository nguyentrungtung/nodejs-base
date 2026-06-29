// T021/T022 — CalendarPage: monthly calendar view with navigation

import { useState } from 'react';
import { getYear, getMonth, format } from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { CalendarCell } from '@entities/event/calendar-cell';
import { buildCalendarGrid, formatMonth, getMonthLabel } from '@entities/event/calendar-grid';
import { useEvents } from '@entities/event/use-events';
import { LoadingSpinner } from '@shared/ui/loading-spinner';

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function CalendarPage() {
  const today = new Date();
  // month is 0-indexed (January = 0), matching JavaScript Date convention
  const [currentYear, setCurrentYear] = useState<number>(getYear(today));
  const [currentMonth, setCurrentMonth] = useState<number>(getMonth(today));

  function handlePrev() {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  }

  function handleNext() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  }

  const monthStr = formatMonth(currentYear, currentMonth);
  const { data: events = [], isLoading, isError } = useEvents(monthStr);
  const grid = buildCalendarGrid(currentYear, currentMonth);

  return (
    <div className="space-y-4">
      {/* Page title */}
      <div className="flex items-center gap-2 mb-2">
        <Calendar className="h-5 w-5 text-muted-foreground" />
        <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>
      </div>

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={handlePrev}
          className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium border border-border hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
          Prev
        </button>

        <h2 className="text-lg font-semibold">
          {getMonthLabel(currentYear, currentMonth)}
        </h2>

        <button
          onClick={handleNext}
          className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium border border-border hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Next month"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Loading state */}
      {isLoading && <LoadingSpinner className="h-40" />}

      {/* Error state */}
      {isError && !isLoading && (
        <p className="text-center text-sm text-destructive py-6">
          Failed to load events. Please try again.
        </p>
      )}

      {/* Calendar grid */}
      {!isLoading && (
        <div className="border border-border rounded-lg overflow-hidden">
          {/* Weekday header row */}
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
