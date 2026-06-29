export const EventColor = {
  RED:    'red',
  ORANGE: 'orange',
  YELLOW: 'yellow',
  GREEN:  'green',
  BLUE:   'blue',
  PURPLE: 'purple',
  PINK:   'pink',
  GRAY:   'gray',
} as const;

export type EventColorType = (typeof EventColor)[keyof typeof EventColor];
export const EVENT_COLOR_VALUES = Object.values(EventColor) as EventColorType[];
