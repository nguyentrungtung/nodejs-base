// Feature-level model: calendar navigation state + grid builder

import { useState } from 'react';
import { getYear, getMonth } from 'date-fns';
import {
  buildCalendarGrid,
  formatMonth,
  getMonthLabel,
} from '@entities/event/calendar-grid';
import type { CalendarDay } from '@entities/event/calendar-grid';

export interface UseCalendarReturn {
  currentYear: number;
  currentMonth: number; // 0-indexed (January = 0)
  monthLabel: string;
  monthStr: string; // YYYY-MM
  grid: CalendarDay[];
  prevMonth: () => void;
  nextMonth: () => void;
}

/**
 * Manages calendar navigation state (current month/year).
 * Handles year wrap-around when navigating across year boundaries.
 */
export function useCalendar(): UseCalendarReturn {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState<number>(getYear(today));
  const [currentMonth, setCurrentMonth] = useState<number>(getMonth(today));

  function prevMonth() {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  }

  return {
    currentYear,
    currentMonth,
    monthLabel: getMonthLabel(currentYear, currentMonth),
    monthStr: formatMonth(currentYear, currentMonth),
    grid: buildCalendarGrid(currentYear, currentMonth),
    prevMonth,
    nextMonth,
  };
}
