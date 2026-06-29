export const EventNotificationStatus = {
  PENDING:   'pending',
  DISMISSED: 'dismissed',
} as const;

export type EventNotificationStatusType =
  (typeof EventNotificationStatus)[keyof typeof EventNotificationStatus];
