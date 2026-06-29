// T038 — TanStack Query hooks for event notification settings

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchNotificationSettings,
  updateNotificationSettings,
} from '@entities/event/notifications.api';
import type { UpdateNotificationSettingDto } from '@entities/event/types';

export const NOTIFICATION_SETTINGS_QUERY_KEY = ['event-notification-settings'] as const;

/**
 * Fetches the authenticated user's notification preferences.
 */
export function useNotificationSettings() {
  return useQuery({
    queryKey: NOTIFICATION_SETTINGS_QUERY_KEY,
    queryFn: fetchNotificationSettings,
  });
}

/**
 * Saves the user's notification preferences.
 * Invalidates the settings cache on success.
 */
export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: UpdateNotificationSettingDto) => updateNotificationSettings(dto),
    onSuccess: (updated) => {
      // Optimistic cache update — avoid a round-trip re-fetch
      queryClient.setQueryData(NOTIFICATION_SETTINGS_QUERY_KEY, updated);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATION_SETTINGS_QUERY_KEY });
    },
  });
}
