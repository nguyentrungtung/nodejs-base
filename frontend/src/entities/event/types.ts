// T016 — Event entity types (matches API contract in api-additions.yaml)

export type EventColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'gray';

export interface EventSummary {
  id: string;
  title: string;
  colorTag: EventColor;
  eventDate: string; // YYYY-MM-DD
  timeOfDay: string | null;
  description: string | null;
}

export interface EventDetail extends EventSummary {
  createdAt: string;
  updatedAt: string;
}

export interface MonthQuery {
  month: string; // YYYY-MM
}

export interface CreateEventDto {
  title: string;
  colorTag: EventColor;
  eventDate: string; // YYYY-MM-DD
  timeOfDay?: string | null;
  description?: string | null;
}

export interface UpdateEventDto {
  title?: string;
  colorTag?: EventColor;
  eventDate?: string;
  timeOfDay?: string | null;
  description?: string | null;
}

// ── Notification types (US5 / US6) ────────────────────────────────────────────

export interface EventNotificationSummary {
  id: string;
  triggerType: 'advance' | 'day_of';
  triggeredAt: string;
  event: {
    id: string;
    title: string;
    colorTag: string;
    eventDate: string; // YYYY-MM-DD
    timeOfDay: string | null;
  };
}

export interface EventNotificationSettingDto {
  advanceDays: 3 | 5 | 10;
  isEnabled: boolean;
}

export interface UpdateNotificationSettingDto {
  advanceDays: 3 | 5 | 10;
  isEnabled: boolean;
}
