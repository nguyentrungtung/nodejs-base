export type NotificationChannel = 'inapp' | 'email' | 'push' | 'sms';

export type DispatchNotificationDto = {
  userId: string;
  type: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  channels: NotificationChannel[];
  deduplicationKey?: string;
};

export interface ChannelHandler {
  send(dto: DispatchNotificationDto): Promise<void>;
}

export type NotificationSummary = {
  id: string;
  type: string;
  title: string;
  body: string;
  payload: unknown;
  channel: string;
  readAt: Date | null;
  sentAt: Date | null;
  errorMessage: string | null;
  createdAt: Date;
};
