// Right-side panel: shows all events for the selected day with edit/delete actions and an Add button.

import { format, parseISO } from 'date-fns';
import { clsx } from 'clsx';
import { CalendarDays, Pencil, Trash2, Plus, Clock } from 'lucide-react';
import { Button } from '@shared/ui/button';
import type { EventSummary, EventColor } from '@entities/event/types';

const COLOR_BG_CLASS: Record<EventColor, string> = {
  red: 'bg-red-400',
  orange: 'bg-orange-400',
  yellow: 'bg-yellow-400',
  green: 'bg-green-400',
  blue: 'bg-blue-400',
  purple: 'bg-purple-400',
  pink: 'bg-pink-400',
  gray: 'bg-gray-400',
};

interface DayEventPanelProps {
  selectedDate: string; // YYYY-MM-DD
  events: EventSummary[];
  onAddEvent: () => void;
  onEditEvent: (event: EventSummary) => void;
  onDeleteEvent: (id: string) => void;
}

export function DayEventPanel({ selectedDate, events, onAddEvent, onEditEvent, onDeleteEvent }: DayEventPanelProps) {
  const dateLabel = format(parseISO(selectedDate), 'EEEE, MMM d');

  return (
    <div className="w-72 shrink-0 border border-border rounded-lg flex flex-col bg-background self-stretch min-h-[400px]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="text-sm font-semibold truncate">{dateLabel}</span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2 gap-1 shrink-0"
          onClick={onAddEvent}
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="text-xs">Add</span>
        </Button>
      </div>

      {/* Event list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-2">
            <CalendarDays className="w-8 h-8 opacity-30" />
            <p className="text-xs">No events this day</p>
            <Button size="sm" variant="outline" className="mt-1 h-7 text-xs gap-1" onClick={onAddEvent}>
              <Plus className="w-3 h-3" />
              Add Event
            </Button>
          </div>
        ) : (
          events.map((event) => (
            <div
              key={event.id}
              className="group flex items-start gap-2 rounded-md border border-border p-2.5 hover:bg-muted/30 transition-colors"
            >
              {/* Color bar */}
              <div className={clsx('w-1 self-stretch rounded-full shrink-0', COLOR_BG_CLASS[event.colorTag] ?? 'bg-gray-400')} />

              {/* Content */}
              <div className="flex-1 min-w-0 space-y-0.5">
                <p className="text-xs font-semibold leading-tight">{event.title}</p>
                {event.timeOfDay && (
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock className="w-2.5 h-2.5" />
                    {event.timeOfDay}
                  </div>
                )}
                {event.description && (
                  <p className="text-[10px] text-muted-foreground line-clamp-2 mt-0.5">{event.description}</p>
                )}
              </div>

              {/* Action buttons — visible on hover */}
              <div className="flex gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  title="Edit"
                  onClick={() => onEditEvent(event)}
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                  title="Delete"
                  onClick={() => onDeleteEvent(event.id)}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer count */}
      {events.length > 0 && (
        <div className="border-t border-border px-4 py-2 bg-muted/20">
          <p className="text-xs text-muted-foreground">
            {events.length} event{events.length !== 1 ? 's' : ''}
          </p>
        </div>
      )}
    </div>
  );
}
