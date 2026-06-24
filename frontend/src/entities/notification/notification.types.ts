export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  payload: unknown;
  channel: string;
  readAt: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface NotificationListResult {
  items: Notification[];
  total: number;
  page: number;
  size: number;
}

export interface UnreadCount {
  count: number;
}

export interface SseNotificationPayload {
  id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
}
