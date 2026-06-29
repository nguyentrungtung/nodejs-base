// T021 / T026 / T030 / T039 — Full calendar grid: header + event CRUD + drag-and-drop + settings modal

import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import type { DragEndEvent } from '@dnd-kit/core';
import { CalendarHeader } from './CalendarHeader';
import { EventCard } from './EventCard';
import { EventFormModal } from './EventFormModal';
import { NotificationSettingsModal } from './notification-settings-modal';
import { CalendarDndProvider } from './calendar-dnd-provider';
import { CalendarCell } from '@entities/event/calendar-cell';
import { useCalendar } from '../model/useCalendar';
import { useEvents } from '@entities/event/use-events';
import { useEventMutations } from '../model/use-event-mutations';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import type { EventSummary, CreateEventDto } from '@entities/event/types';

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface CalendarGridProps {
  /** Optional external callback to open notification settings (kept for API compatibility) */
  onSettings?: () => void;
}

export function CalendarGrid({ onSettings }: CalendarGridProps) {
  // ── Notification settings modal state (T039) ───────────────────────────────
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { monthStr, monthLabel, grid, prevMonth, nextMonth } = useCalendar();
  const { data: events = [], isLoading, isError } = useEvents(monthStr);
  const { createMutation, updateMutation, deleteMutation } = useEventMutations(monthStr);

  // ── Modal state ────────────────────────────────────────────────────────────
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [selectedEvent, setSelectedEvent] = useState<EventSummary | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');

  // ── Delete confirm state ───────────────────────────────────────────────────
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [eventToDeleteId, setEventToDeleteId] = useState<string | null>(null);

  // ── Handlers ───────────────────────────────────────────────────────────────

  /** User clicks an empty area of a day cell → open modal in create mode. */
  function handleDayClick(dateStr: string) {
    setSelectedEvent(null);
    setSelectedDate(dateStr);
    setFormMode('create');
    setFormOpen(true);
  }

  /** User clicks an event chip → open modal in edit mode. */
  function handleEventEdit(event: EventSummary) {
    setSelectedEvent(event);
    setSelectedDate(event.eventDate);
    setFormMode('edit');
    setFormOpen(true);
  }

  /** User clicks the delete icon on an event chip → open confirm dialog. */
  function handleDeleteRequest(id: string) {
    setEventToDeleteId(id);
    setDeleteConfirmOpen(true);
  }

  /** User confirms delete. */
  function handleDeleteConfirm() {
    if (!eventToDeleteId) return;
    deleteMutation.mutate(eventToDeleteId, {
      onSuccess: () => {
        setDeleteConfirmOpen(false);
        setEventToDeleteId(null);
        toast.success('Event deleted');
      },
      onError: () => {
        toast.error('Failed to delete event');
      },
    });
  }

  /** Form submitted from EventFormModal. */
  function handleFormSubmit(data: CreateEventDto) {
    if (formMode === 'create') {
      createMutation.mutate(data, {
        onSuccess: () => {
          setFormOpen(false);
          toast.success('Event created');
        },
        onError: () => {
          toast.error('Failed to create event');
        },
      });
    } else if (selectedEvent) {
      updateMutation.mutate(
        { id: selectedEvent.id, dto: data },
        {
          onSuccess: () => {
            setFormOpen(false);
            toast.success('Event updated');
          },
          onError: () => {
            toast.error('Failed to update event');
          },
        },
      );
    }
  }

  const isSubmitting =
    createMutation.isPending || updateMutation.isPending;

  // ── Drag-and-drop handler (T030) ───────────────────────────────────────────

  /**
   * Called by DndContext when a drag operation ends.
   * active.id = event UUID (set by EventCard's useDraggable)
   * over.id   = YYYY-MM-DD date string (set by CalendarCell's useDroppable)
   */
  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over) return;
    const targetDate = over.id as string;
    const draggedEvent = events.find(e => e.id === active.id);
    if (!draggedEvent || draggedEvent.eventDate === targetDate) return;
    updateMutation.mutate(
      { id: active.id as string, dto: { eventDate: targetDate } },
      {
        onSuccess: () => toast.success('Event moved'),
        onError: () => toast.error('Failed to move event'),
      },
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      <CalendarHeader
        label={monthLabel}
        onPrev={prevMonth}
        onNext={nextMonth}
        onSettings={() => { setSettingsOpen(true); onSettings?.(); }}
      />

      {isLoading && <LoadingSpinner className="h-40" />}

      {isError && !isLoading && (
        <p className="text-center text-sm text-destructive py-6">
          Failed to load events. Please try again.
        </p>
      )}

      {!isLoading && !isError && (
        <CalendarDndProvider onDragEnd={handleDragEnd}>
          <div className="border border-border rounded-lg overflow-hidden">
            {/* Weekday header */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/30">
              {WEEK_DAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-xs font-semibold py-2 text-muted-foreground uppercase tracking-wide"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7">
              {grid.map((day) => {
                const dateStr = format(day.date, 'yyyy-MM-dd');
                const dayEvents = events.filter((e) => e.eventDate === dateStr);

                return (
                  <CalendarCell
                    key={dateStr}
                    day={day}
                    onDayClick={handleDayClick}
                  >
                    {dayEvents.map((event) => (
                      <EventCard
                        key={event.id}
                        event={event}
                        onEdit={handleEventEdit}
                        onDelete={handleDeleteRequest}
                      />
                    ))}
                  </CalendarCell>
                );
              })}
            </div>
          </div>
        </CalendarDndProvider>
      )}

      {/* Create / Edit modal */}
      <EventFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
        mode={formMode}
        isSubmitting={isSubmitting}
        defaultValues={
          formMode === 'edit' && selectedEvent
            ? selectedEvent
            : { eventDate: selectedDate }
        }
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Delete event"
        description="This event will be permanently removed. This action cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setEventToDeleteId(null);
        }}
      />

      {/* Notification settings modal (T039) */}
      <NotificationSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
