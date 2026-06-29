// T019 — Pure date-fns calendar grid utility (no React)

import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  startOfWeek,
  endOfWeek,
  format,
  isSameMonth,
  isToday as dateFnsIsToday,
} from 'date-fns';

export interface CalendarDay {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Builds a flat array of CalendarDay objects covering the full calendar grid
 * for the given year and 0-indexed month (January = 0).
 *
 * The grid starts on the Sunday before (or on) the 1st of the month and ends
 * on the Saturday after (or on) the last day. This produces 35 or 42 entries.
 */
export function buildCalendarGrid(year: number, month: number): CalendarDay[] {
  const firstDay = startOfMonth(new Date(year, month, 1));
  const lastDay = endOfMonth(firstDay);
  const gridStart = startOfWeek(firstDay, { weekStartsOn: 0 }); // Sunday
  const gridEnd = endOfWeek(lastDay, { weekStartsOn: 0 }); // Saturday

  return eachDayOfInterval({ start: gridStart, end: gridEnd }).map((date) => ({
    date,
    isCurrentMonth: isSameMonth(date, firstDay),
    isToday: dateFnsIsToday(date),
  }));
}

/**
 * Returns the YYYY-MM string for the given year and 0-indexed month.
 * Example: formatMonth(2026, 5) → "2026-06"
 */
export function formatMonth(year: number, month: number): string {
  return format(new Date(year, month, 1), 'yyyy-MM');
}

/**
 * Returns a human-readable month label.
 * Example: getMonthLabel(2026, 5) → "June 2026"
 */
export function getMonthLabel(year: number, month: number): string {
  return format(new Date(year, month, 1), 'MMMM yyyy');
}
