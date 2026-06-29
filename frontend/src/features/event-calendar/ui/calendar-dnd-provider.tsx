// T027 — DndContext wrapper with configured PointerSensor for the event calendar

import { ReactNode } from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';

interface CalendarDndProviderProps {
  children: ReactNode;
  onDragEnd: (event: DragEndEvent) => void;
}

/**
 * Wraps the calendar grid in a DndContext with:
 * - PointerSensor with 8px activation distance (avoids accidental drag on click)
 * - closestCenter collision detection
 */
export function CalendarDndProvider({ children, onDragEnd }: CalendarDndProviderProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      {children}
    </DndContext>
  );
}
