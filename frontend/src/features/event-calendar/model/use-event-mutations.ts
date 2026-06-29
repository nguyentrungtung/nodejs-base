// T023 — TanStack Query mutations for create, update, delete events

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createEvent, updateEvent, deleteEvent } from '@entities/event/api';
import { EVENTS_QUERY_KEY } from '@entities/event/use-events';
import type { CreateEventDto, UpdateEventDto } from '@entities/event/types';

/**
 * Provides create, update, and delete mutations for events.
 * After each successful mutation the `['events', month]` query is invalidated
 * so the calendar grid re-fetches and reflects the change.
 */
export function useEventMutations(month: string) {
  const queryClient = useQueryClient();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY(month) });

  const createMutation = useMutation({
    mutationFn: (dto: CreateEventDto) => createEvent(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateEventDto }) =>
      updateEvent(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
