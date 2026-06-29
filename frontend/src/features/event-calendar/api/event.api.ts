// Feature-level API re-export (keeps FSD layering clean)
// CalendarGrid and other feature components import from here instead of crossing to @entities directly.

export {
  fetchEventsByMonth,
  fetchEvent,
  createEvent,
  updateEvent,
  deleteEvent,
} from '@entities/event/api';
