// T016 — Event entity types (matches API contract in api-additions.yaml)

export type EventColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'gray';

export type EventColorType = EventColor;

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
