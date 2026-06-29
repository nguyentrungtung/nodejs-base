// T018 — TanStack Query hook for fetching events by month

import { useQuery } from '@tanstack/react-query';
import { fetchEventsByMonth } from './api';

export const EVENTS_QUERY_KEY = (month: string) => ['events', month] as const;

/**
 * Fetches all events for a given month (YYYY-MM).
 * Re-runs automatically when `month` changes.
 */
export function useEvents(month: string) {
  return useQuery({
    queryKey: EVENTS_QUERY_KEY(month),
    queryFn: () => fetchEventsByMonth(month),
    enabled: !!month,
    staleTime: 30_000,
  });
}
