import { countEventsInRange } from './event-calendar.repository';

export async function getUpcomingEventsCount(days: number): Promise<number> {
  const now = new Date();
  const to = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return countEventsInRange(now, to);
}
