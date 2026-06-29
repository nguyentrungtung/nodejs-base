// T034 — Typed Axios calls for event notification endpoints

import { apiClient } from '@shared/api/client';
import type {
  EventNotificationSummary,
  EventNotificationSettingDto,
  UpdateNotificationSettingDto,
} from './types';

/**
 * GET /api/v1/events/notifications
 * Returns all pending in-app notifications for the authenticated user.
 */
export async function fetchPendingNotifications(): Promise<EventNotificationSummary[]> {
  const { data } = await apiClient.get<{
    success: boolean;
    data: EventNotificationSummary[];
  }>('/api/v1/events/notifications');
  return data.data;
}

/**
 * PATCH /api/v1/events/notifications/:id/dismiss
 * Marks a single notification as dismissed.
 */
export async function dismissNotification(id: string): Promise<void> {
  await apiClient.patch(`/api/v1/events/notifications/${id}/dismiss`);
}

/**
 * GET /api/v1/events/notification-settings
 * Returns the authenticated user's notification preferences.
 */
export async function fetchNotificationSettings(): Promise<EventNotificationSettingDto> {
  const { data } = await apiClient.get<{
    success: boolean;
    data: EventNotificationSettingDto;
  }>('/api/v1/events/notification-settings');
  return data.data;
}

/**
 * PUT /api/v1/events/notification-settings
 * Updates the authenticated user's notification preferences.
 */
export async function updateNotificationSettings(
  dto: UpdateNotificationSettingDto,
): Promise<EventNotificationSettingDto> {
  const { data } = await apiClient.put<{
    success: boolean;
    data: EventNotificationSettingDto;
  }>('/api/v1/events/notification-settings', dto);
  return data.data;
}
