// T017 — Typed Axios calls for event endpoints

import { apiClient } from '@shared/api/client';
import type { EventSummary, EventDetail, CreateEventDto, UpdateEventDto } from './types';

/**
 * GET /api/v1/events?month=YYYY-MM
 * Returns all non-deleted events for the authenticated user in the specified month.
 */
export async function fetchEventsByMonth(month: string): Promise<EventSummary[]> {
  const { data } = await apiClient.get<{ success: boolean; data: EventSummary[] }>(
    '/api/v1/events',
    { params: { month } },
  );
  return data.data;
}

/**
 * GET /api/v1/events/:id
 */
export async function fetchEvent(id: string): Promise<EventDetail> {
  const { data } = await apiClient.get<{ success: boolean; data: EventDetail }>(
    `/api/v1/events/${id}`,
  );
  return data.data;
}

/**
 * POST /api/v1/events
 */
export async function createEvent(dto: CreateEventDto): Promise<EventDetail> {
  const { data } = await apiClient.post<{ success: boolean; data: EventDetail }>(
    '/api/v1/events',
    dto,
  );
  return data.data;
}

/**
 * PATCH /api/v1/events/:id
 */
export async function updateEvent(id: string, dto: UpdateEventDto): Promise<EventDetail> {
  const { data } = await apiClient.patch<{ success: boolean; data: EventDetail }>(
    `/api/v1/events/${id}`,
    dto,
  );
  return data.data;
}

/**
 * DELETE /api/v1/events/:id  (soft delete, returns 204)
 */
export async function deleteEvent(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/events/${id}`);
}
