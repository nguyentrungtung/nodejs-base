// T025 — Create / edit event modal: React Hook Form + Zod + shadcn Dialog

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { clsx } from 'clsx';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import type { CreateEventDto, EventSummary } from '@entities/event/types';

// ─── Color constants ─────────────────────────────────────────────────────────

export const EVENT_COLOR_VALUES = [
  'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'gray',
] as const;

export type EventColorValue = typeof EVENT_COLOR_VALUES[number];

/** Static Tailwind class map — never build class names dynamically. */
const COLOR_SWATCH_CLASS: Record<EventColorValue, string> = {
  red: 'bg-red-400',
  orange: 'bg-orange-400',
  yellow: 'bg-yellow-400',
  green: 'bg-green-400',
  blue: 'bg-blue-400',
  purple: 'bg-purple-400',
  pink: 'bg-pink-400',
  gray: 'bg-gray-400',
};

// ─── Zod schema ──────────────────────────────────────────────────────────────

const schema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  colorTag: z.enum(EVENT_COLOR_VALUES),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  timeOfDay: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Time must be in HH:MM format')
    .optional()
    .or(z.literal('')),
  description: z.string().max(500, 'Maximum 500 characters').optional(),
});

type FormValues = z.infer<typeof schema>;

// ─── Props ───────────────────────────────────────────────────────────────────

interface EventFormModalProps {
  open: boolean;
  onClose: () => void;
  /** Called with validated DTO. Parent is responsible for calling the mutation. */
  onSubmit: (data: CreateEventDto) => void;
  /** Pre-fills the form when editing an existing event. */
  defaultValues?: Partial<EventSummary>;
  isSubmitting?: boolean;
  mode: 'create' | 'edit';
}

// ─── Component ───────────────────────────────────────────────────────────────

export function EventFormModal({
  open,
  onClose,
  onSubmit,
  defaultValues,
  isSubmitting = false,
  mode,
}: EventFormModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaults(defaultValues),
  });

  // Re-populate the form when the modal opens with new defaultValues (e.g. switching events).
  useEffect(() => {
    if (open) {
      reset(buildDefaults(defaultValues));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const selectedColor = watch('colorTag');

  function handleClose() {
    reset(buildDefaults());
    onClose();
  }

  function handleFormSubmit(values: FormValues) {
    const dto: CreateEventDto = {
      title: values.title,
      colorTag: values.colorTag,
      eventDate: values.eventDate,
      timeOfDay: values.timeOfDay || undefined,
      description: values.description || undefined,
    };
    onSubmit(dto);
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>
            {mode === 'create' ? 'Create Event' : 'Edit Event'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4 pt-1">
          {/* Title ─────────────────────────────────────────────────────────── */}
          <div className="space-y-1">
            <label htmlFor="ev-title" className="block text-sm font-medium">
              Title <span className="text-destructive">*</span>
            </label>
            <Input
              id="ev-title"
              placeholder="Event title"
              aria-invalid={!!errors.title}
              {...register('title')}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          {/* Color tag ───────────────────────────────────────────────────── */}
          <div className="space-y-1">
            <p className="text-sm font-medium">
              Color <span className="text-destructive">*</span>
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Event color">
              {EVENT_COLOR_VALUES.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setValue('colorTag', color, { shouldValidate: true })}
                  className={clsx(
                    'w-7 h-7 rounded-full transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    COLOR_SWATCH_CLASS[color],
                    selectedColor === color
                      ? 'ring-2 ring-offset-2 ring-primary scale-110'
                      : 'hover:scale-105',
                  )}
                  aria-label={`${color} color`}
                  aria-pressed={selectedColor === color}
                />
              ))}
            </div>
            {errors.colorTag && (
              <p className="text-xs text-destructive">{errors.colorTag.message}</p>
            )}
          </div>

          {/* Event date ──────────────────────────────────────────────────── */}
          <div className="space-y-1">
            <label htmlFor="ev-date" className="block text-sm font-medium">
              Date <span className="text-destructive">*</span>
            </label>
            <Input
              id="ev-date"
              type="date"
              aria-invalid={!!errors.eventDate}
              {...register('eventDate')}
            />
            {errors.eventDate && (
              <p className="text-xs text-destructive">{errors.eventDate.message}</p>
            )}
          </div>

          {/* Time of day ─────────────────────────────────────────────────── */}
          <div className="space-y-1">
            <label htmlFor="ev-time" className="block text-sm font-medium">
              Time{' '}
              <span className="text-muted-foreground font-normal text-xs">
                (optional)
              </span>
            </label>
            <Input
              id="ev-time"
              type="time"
              aria-invalid={!!errors.timeOfDay}
              {...register('timeOfDay')}
            />
            {errors.timeOfDay && (
              <p className="text-xs text-destructive">{errors.timeOfDay.message}</p>
            )}
          </div>

          {/* Description ─────────────────────────────────────────────────── */}
          <div className="space-y-1">
            <label htmlFor="ev-desc" className="block text-sm font-medium">
              Description{' '}
              <span className="text-muted-foreground font-normal text-xs">
                (optional)
              </span>
            </label>
            <textarea
              id="ev-desc"
              rows={3}
              placeholder="Add a note..."
              aria-invalid={!!errors.description}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          {/* Actions ─────────────────────────────────────────────────────── */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {mode === 'create' ? 'Create Event' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildDefaults(values?: Partial<EventSummary>): FormValues {
  return {
    title: values?.title ?? '',
    colorTag: values?.colorTag ?? 'blue',
    eventDate: values?.eventDate ?? '',
    timeOfDay: values?.timeOfDay ?? '',
    description: values?.description ?? '',
  };
}
