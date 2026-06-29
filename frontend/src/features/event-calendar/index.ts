// Public surface of the event-calendar feature slice

export { CalendarHeader } from './ui/CalendarHeader';
export { CalendarGrid } from './ui/CalendarGrid';
export { EventCard } from './ui/EventCard';
export { EventFormModal, EVENT_COLOR_VALUES } from './ui/EventFormModal';
export type { EventColorValue } from './ui/EventFormModal';
export { NotificationBanner } from './ui/notification-banner';
export { NotificationSettingsModal } from './ui/notification-settings-modal';
export { useCalendar } from './model/useCalendar';
export { useEventMutations } from './model/use-event-mutations';
export { usePendingNotifications, useDismissNotification } from './model/use-notifications';
export { useNotificationSettings, useUpdateNotificationSettings } from './model/use-notification-settings';
