import { format, isAfter, addMinutes, addHours, addDays } from 'date-fns';

export function formatDate(date: Date, pattern = 'yyyy-MM-dd HH:mm:ss'): string {
  return format(date, pattern);
}

export function isExpired(date: Date): boolean {
  return isAfter(new Date(), date);
}

export function addMinutesFromNow(minutes: number): Date {
  return addMinutes(new Date(), minutes);
}

export function addHoursFromNow(hours: number): Date {
  return addHours(new Date(), hours);
}

export function addDaysFromNow(days: number): Date {
  return addDays(new Date(), days);
}
