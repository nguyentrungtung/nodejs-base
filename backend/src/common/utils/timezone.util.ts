export function toUTC(date: Date): Date {
  return new Date(date.toISOString());
}

export function nowUTC(): Date {
  return new Date();
}

export function getTimezoneOffset(timezone: string): number {
  try {
    const date = new Date();
    const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(date.toLocaleString('en-US', { timeZone: timezone }));
    return (tzDate.getTime() - utcDate.getTime()) / 60000;
  } catch {
    return 0;
  }
}
