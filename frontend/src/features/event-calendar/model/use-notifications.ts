// T035 — TanStack Query hooks for pending event notifications

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchPendingNotifications,
  dismissNotification,
} from '@entities/event/notifications.api';

export const NOTIFICATIONS_QUERY_KEY = ['event-notifications'] as const;

/**
 * Fetches all pending in-app notifications for the current user.
 * Automatically refetches every 60 seconds and whenever the tab regains focus.
 */
export function usePendingNotifications() {
  return useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: fetchPendingNotifications,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Dismisses a single notification by id.
 * Optimistically removes it from the cache; invalidates on settle.
 */
export function useDismissNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => dismissNotification(id),
    onMutate: async (id: string) => {
      // Cancel any outgoing re-fetches so they don't overwrite optimistic update
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });

      // Snapshot the previous value
      const previous = queryClient.getQueryData(NOTIFICATIONS_QUERY_KEY);

      // Optimistically remove the dismissed notification
      queryClient.setQueryData(
        NOTIFICATIONS_QUERY_KEY,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (old: any[] | undefined) => (old ?? []).filter((n) => n.id !== id),
      );

      return { previous };
    },
    onError: (_err, _id, context) => {
      // Roll back on error
      if (context?.previous !== undefined) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });
}
