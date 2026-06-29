// Public surface of the event-calendar feature slice

export { CalendarHeader } from './ui/CalendarHeader';
export { CalendarGrid } from './ui/CalendarGrid';
export { EventCard } from './ui/EventCard';
export { EventFormModal, EVENT_COLOR_VALUES } from './ui/EventFormModal';
export type { EventColorValue } from './ui/EventFormModal';
export { useCalendar } from './model/useCalendar';
export { useEventMutations } from './model/use-event-mutations';
