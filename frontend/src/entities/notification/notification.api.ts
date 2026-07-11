import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import type { Notification, NotificationListResult, UnreadCount } from './notification.types';

export const NOTIFICATIONS_KEY = ['notifications'] as const;
export const UNREAD_COUNT_KEY = [...NOTIFICATIONS_KEY, 'unread-count'] as const;

export function useNotifications(size = 20) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_KEY, 'list', size],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: Notification[]; meta: { pagination: { total: number; page: number; size: number } } }>('/api/v1/notifications', {
          params: { page: 1, size },
        })
        .then((r) => ({
          items: r.data.data,
          total: r.data.meta?.pagination?.total ?? 0,
          page: r.data.meta?.pagination?.page ?? 1,
          size: r.data.meta?.pagination?.size ?? size,
        } as NotificationListResult)),
    staleTime: 30_000,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: UnreadCount }>('/api/v1/notifications/unread-count')
        .then((r) => r.data.data.count),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useMarkAsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.patch(`/api/v1/notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    },
  });
}

export function useMarkAllAsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post('/api/v1/notifications/read-all'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    },
  });
}

export function invalidateNotifications(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
}

export interface NotificationPreference {
  id: string;
  channel: 'inapp' | 'email' | 'push' | 'sms';
  type: string;
  enabled: boolean;
}

export const PREFERENCES_KEY = [...NOTIFICATIONS_KEY, 'preferences'] as const;

export function usePreferences() {
  return useQuery({
    queryKey: PREFERENCES_KEY,
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: NotificationPreference[] }>('/api/v1/notifications/preferences')
        .then((r) => r.data.data),
    staleTime: 60_000,
  });
}

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (preferences: Array<{ channel: string; type: string; enabled: boolean }>) =>
      apiClient.put('/api/v1/notifications/preferences', { preferences }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PREFERENCES_KEY });
    },
  });
}
