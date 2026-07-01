// T021 / T026 / T030 / T039 — Full calendar grid: header + event CRUD + drag-and-drop + settings modal

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import type { DragEndEvent } from '@dnd-kit/core';
import { CalendarHeader } from './CalendarHeader';
import { EventCard } from './EventCard';
import { EventFormModal } from './EventFormModal';
import { NotificationSettingsModal } from './notification-settings-modal';
import { CalendarDndProvider } from './calendar-dnd-provider';
import { DayEventPanel } from './DayEventPanel';
import { CalendarCell } from '@entities/event/calendar-cell';
import { useCalendar } from '../model/useCalendar';
import { useEvents, EVENTS_QUERY_KEY } from '@entities/event/use-events';
import { useEventMutations } from '../model/use-event-mutations';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import type { EventSummary, CreateEventDto } from '@entities/event/types';

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Max event chips shown per cell; extras are indicated with "+N more". */
const MAX_CELL_EVENTS = 2;

interface CalendarGridProps {
  /** Optional external callback to open notification settings (kept for API compatibility) */
  onSettings?: () => void;
}

export function CalendarGrid({ onSettings }: CalendarGridProps) {
  // ── Notification settings modal state (T039) ───────────────────────────────
  const [settingsOpen, setSettingsOpen] = useState(false);
  const queryClient = useQueryClient();
  const { monthStr, monthLabel, grid, prevMonth, nextMonth } = useCalendar();
  const { data: events = [], isLoading, isError } = useEvents(monthStr);
  const { createMutation, updateMutation, deleteMutation } = useEventMutations(monthStr);

  // ── Selected day for the right panel ──────────────────────────────────────
  const [selectedDay, setSelectedDay] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));

  // Reset selected day when user navigates to a different month
  useEffect(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    if (today.startsWith(monthStr)) {
      setSelectedDay(today);
    } else {
      setSelectedDay(`${monthStr}-01`);
    }
  }, [monthStr]);

  // ── Modal state ────────────────────────────────────────────────────────────
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [selectedEvent, setSelectedEvent] = useState<EventSummary | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');

  // ── Delete confirm state ───────────────────────────────────────────────────
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [eventToDeleteId, setEventToDeleteId] = useState<string | null>(null);

  // ── Handlers ───────────────────────────────────────────────────────────────

  /** User clicks a day cell → select that day in the right panel. */
  function handleDayClick(dateStr: string) {
    setSelectedDay(dateStr);
  }

  /** "+ Add" button in the right panel → open create modal for the selected day. */
  function handleAddFromPanel() {
    setSelectedEvent(null);
    setSelectedDate(selectedDay);
    setFormMode('create');
    setFormOpen(true);
  }

  /** User clicks an event chip (in grid or panel) → open modal in edit mode. */
  function handleEventEdit(event: EventSummary) {
    setSelectedEvent(event);
    setSelectedDate(event.eventDate);
    setFormMode('edit');
    setFormOpen(true);
  }

  /** User clicks the delete icon on an event → open confirm dialog. */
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
      const targetMonth = data.eventDate.slice(0, 7); // "YYYY-MM"
      updateMutation.mutate(
        { id: selectedEvent.id, dto: data },
        {
          onSuccess: () => {
            // When the event moves to a different month, invalidate that month's
            // cache so it appears immediately after navigating there.
            if (targetMonth !== monthStr) {
              queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY(targetMonth) });
            }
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

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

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

    if (targetDate.startsWith(monthStr)) {
      // Same month: move directly without confirmation
      updateMutation.mutate(
        { id: active.id as string, dto: { eventDate: targetDate } },
        {
          onSuccess: () => {
            setSelectedDay(targetDate);
            toast.success('Event moved');
          },
          onError: () => toast.error('Failed to move event'),
        },
      );
    } else {
      // Overflow cell (adjacent month): open edit modal pre-filled with the
      // target date so the user can confirm or adjust to any distant month.
      setSelectedEvent({ ...draggedEvent, eventDate: targetDate });
      setSelectedDate(targetDate);
      setFormMode('edit');
      setFormOpen(true);
    }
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
        <div className="flex gap-4 items-start">
          {/* Calendar grid — takes remaining width */}
          <div className="flex-1 min-w-0">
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
                    const visibleEvents = dayEvents.slice(0, MAX_CELL_EVENTS);
                    const extraCount = dayEvents.length - MAX_CELL_EVENTS;

                    return (
                      <CalendarCell
                        key={dateStr}
                        day={day}
                        isSelected={selectedDay === dateStr}
                        onDayClick={handleDayClick}
                      >
                        {visibleEvents.map((event) => (
                          <EventCard
                            key={event.id}
                            event={event}
                            onEdit={handleEventEdit}
                            onDelete={handleDeleteRequest}
                          />
                        ))}
                        {extraCount > 0 && (
                          <button
                            type="button"
                            className="text-[9px] text-muted-foreground hover:text-foreground pl-1 text-left leading-tight"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDay(dateStr);
                            }}
                          >
                            +{extraCount} more
                          </button>
                        )}
                      </CalendarCell>
                    );
                  })}
                </div>
              </div>
            </CalendarDndProvider>
          </div>

          {/* Right panel — fixed width, shows all events for selected day */}
          <DayEventPanel
            selectedDate={selectedDay}
            events={events.filter((e) => e.eventDate === selectedDay)}
            onAddEvent={handleAddFromPanel}
            onEditEvent={handleEventEdit}
            onDeleteEvent={handleDeleteRequest}
          />
        </div>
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
