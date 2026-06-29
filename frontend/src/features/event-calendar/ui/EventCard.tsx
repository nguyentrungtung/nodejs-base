// T024 / T028 — Compact event chip rendered inside each calendar day cell; draggable via dnd-kit

import { clsx } from 'clsx';
import { Trash2 } from 'lucide-react';
import { useDraggable } from '@dnd-kit/core';
import type { EventSummary, EventColor } from '@entities/event/types';

/** Static Tailwind class lookup — never use dynamic class concatenation (Tailwind purges them). */
const COLOR_DOT_CLASS: Record<EventColor, string> = {
  red: 'bg-red-400',
  orange: 'bg-orange-400',
  yellow: 'bg-yellow-400',
  green: 'bg-green-400',
  blue: 'bg-blue-400',
  purple: 'bg-purple-400',
  pink: 'bg-pink-400',
  gray: 'bg-gray-400',
};

interface EventCardProps {
  event: EventSummary;
  /** Called when the user clicks the card body to open the edit modal. */
  onEdit: (event: EventSummary) => void;
  /** Called when the user clicks the delete icon (after stopPropagation). */
  onDelete: (id: string) => void;
}

export function EventCard({ event, onEdit, onDelete }: EventCardProps) {
  const dotClass = COLOR_DOT_CLASS[event.colorTag] ?? 'bg-gray-400';

  // T028 — useDraggable: id is the event UUID so onDragEnd can identify the event
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: event.id,
  });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={clsx(
        'group flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight bg-accent/50 hover:bg-accent cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-50',
      )}
      title={`${event.title}${event.timeOfDay ? ` · ${event.timeOfDay}` : ''}`}
      onClick={() => onEdit(event)}
      onKeyDown={(e) => e.key === 'Enter' && onEdit(event)}
      {...listeners}
      {...attributes}
    >
      {/* Color dot */}
      <span className={clsx('shrink-0 w-2 h-2 rounded-full', dotClass)} />

      {/* Truncated title */}
      <span className="truncate flex-1">{event.title}</span>

      {/* Delete icon — only visible on hover */}
      <button
        type="button"
        className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive focus-visible:opacity-100"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(event.id);
        }}
        aria-label={`Delete "${event.title}"`}
      >
        <Trash2 className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}
