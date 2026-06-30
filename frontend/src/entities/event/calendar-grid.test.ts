import { describe, it, expect } from 'vitest';
import { buildCalendarGrid, formatMonth, getMonthLabel } from './calendar-grid';

// ─── buildCalendarGrid ────────────────────────────────────────────────────────

describe('buildCalendarGrid', () => {
  it('June 2026 grid has 35 or 42 cells', () => {
    const grid = buildCalendarGrid(2026, 5); // month 5 = June (0-indexed)
    expect([35, 42]).toContain(grid.length);
  });

  it('first cell of June 2026 grid is a Sunday', () => {
    const grid = buildCalendarGrid(2026, 5);
    const first = grid[0]!;
    expect(first.date.getDay()).toBe(0); // 0 = Sunday
  });

  it('last cell of June 2026 grid is a Saturday', () => {
    const grid = buildCalendarGrid(2026, 5);
    const last = grid[grid.length - 1]!;
    expect(last.date.getDay()).toBe(6); // 6 = Saturday
  });

  it('cells in the current month have isCurrentMonth=true', () => {
    const grid = buildCalendarGrid(2026, 5); // June 2026
    const juneCell = grid.find((c) => c.date.getMonth() === 5 && c.date.getDate() === 15);
    expect(juneCell).toBeDefined();
    expect(juneCell!.isCurrentMonth).toBe(true);
  });

  it('cells outside the month have isCurrentMonth=false', () => {
    const grid = buildCalendarGrid(2026, 5); // June 2026
    const outsideCell = grid.find((c) => c.date.getMonth() !== 5);
    if (outsideCell) {
      expect(outsideCell.isCurrentMonth).toBe(false);
    }
  });

  it('February 2024 (leap year) grid has at least 29 in-month days', () => {
    const grid = buildCalendarGrid(2024, 1); // month 1 = February (0-indexed)
    const inMonthDays = grid.filter((c) => c.isCurrentMonth);
    expect(inMonthDays.length).toBe(29);
  });

  it('February 2025 (non-leap year) grid has exactly 28 in-month days', () => {
    const grid = buildCalendarGrid(2025, 1);
    const inMonthDays = grid.filter((c) => c.isCurrentMonth);
    expect(inMonthDays.length).toBe(28);
  });

  it('isToday is true for exactly today\'s date', () => {
    const today = new Date();
    const grid = buildCalendarGrid(today.getFullYear(), today.getMonth());
    const todayCell = grid.find(
      (c) =>
        c.date.getFullYear() === today.getFullYear() &&
        c.date.getMonth() === today.getMonth() &&
        c.date.getDate() === today.getDate(),
    );
    expect(todayCell).toBeDefined();
    expect(todayCell!.isToday).toBe(true);
  });

  it('isToday is false for dates that are not today', () => {
    // Use a fixed past month so none of the cells can be today
    const grid = buildCalendarGrid(2020, 0); // January 2020 (past)
    const anyToday = grid.some((c) => c.isToday);
    expect(anyToday).toBe(false);
  });

  it('grid rows can be built by slicing every 7 cells', () => {
    const grid = buildCalendarGrid(2026, 5);
    expect(grid.length % 7).toBe(0); // always a multiple of 7
  });
});

// ─── formatMonth ──────────────────────────────────────────────────────────────

describe('formatMonth', () => {
  it('formatMonth(2026, 5) returns "2026-06" (June is month 5 zero-indexed)', () => {
    expect(formatMonth(2026, 5)).toBe('2026-06');
  });

  it('formatMonth(2026, 0) returns "2026-01"', () => {
    expect(formatMonth(2026, 0)).toBe('2026-01');
  });

  it('formatMonth(2026, 11) returns "2026-12"', () => {
    expect(formatMonth(2026, 11)).toBe('2026-12');
  });

  it('formatMonth(2024, 1) returns "2024-02" (leap year February)', () => {
    expect(formatMonth(2024, 1)).toBe('2024-02');
  });
});

// ─── getMonthLabel ────────────────────────────────────────────────────────────

describe('getMonthLabel', () => {
  it('getMonthLabel(2026, 5) contains "June" and "2026"', () => {
    const label = getMonthLabel(2026, 5);
    expect(label).toContain('June');
    expect(label).toContain('2026');
  });

  it('getMonthLabel(2024, 1) contains "February" and "2024"', () => {
    const label = getMonthLabel(2024, 1);
    expect(label).toContain('February');
    expect(label).toContain('2024');
  });

  it('getMonthLabel(2026, 0) contains "January"', () => {
    const label = getMonthLabel(2026, 0);
    expect(label).toContain('January');
  });

  it('getMonthLabel(2026, 11) contains "December"', () => {
    const label = getMonthLabel(2026, 11);
    expect(label).toContain('December');
  });
});
