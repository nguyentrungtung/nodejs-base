// T039 — Notification settings modal: advance-days radio group + isEnabled toggle

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { useNotificationSettings, useUpdateNotificationSettings } from '../model/use-notification-settings';

// ── Zod schema ────────────────────────────────────────────────────────────────

const ADVANCE_DAYS_OPTIONS = [3, 5, 10] as const;

const schema = z.object({
  advanceDays: z.union([z.literal(3), z.literal(5), z.literal(10)]),
  isEnabled: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

// ── Props ─────────────────────────────────────────────────────────────────────

interface NotificationSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function NotificationSettingsModal({ open, onClose }: NotificationSettingsModalProps) {
  const { data: settings } = useNotificationSettings();
  const updateMutation = useUpdateNotificationSettings();

  const {
    control,
    handleSubmit,
    reset,
    register,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      advanceDays: settings?.advanceDays ?? 3,
      isEnabled: settings?.isEnabled ?? true,
    },
  });

  // Sync form values when settings load or modal reopens
  useEffect(() => {
    if (open && settings) {
      reset({
        advanceDays: settings.advanceDays,
        isEnabled: settings.isEnabled,
      });
    }
  }, [open, settings, reset]);

  function handleClose() {
    if (settings) {
      reset({ advanceDays: settings.advanceDays, isEnabled: settings.isEnabled });
    }
    onClose();
  }

  function onSubmit(values: FormValues) {
    updateMutation.mutate(values, {
      onSuccess: () => {
        toast.success('Notification settings saved');
        onClose();
      },
      onError: () => {
        toast.error('Failed to save notification settings');
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Notification Settings</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pt-1">
          {/* Enable / Disable ─────────────────────────────────────────────── */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Enable event reminders</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Receive in-app alerts for upcoming events
              </p>
            </div>
            <Controller
              name="isEnabled"
              control={control}
              render={({ field }) => (
                <button
                  type="button"
                  role="switch"
                  aria-checked={field.value}
                  onClick={() => field.onChange(!field.value)}
                  className={[
                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    field.value ? 'bg-primary' : 'bg-input',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'pointer-events-none inline-block h-5 w-5 rounded-full bg-background shadow-lg transition-transform',
                      field.value ? 'translate-x-5' : 'translate-x-0',
                    ].join(' ')}
                  />
                </button>
              )}
            />
          </div>

          {/* Advance days ─────────────────────────────────────────────────── */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Advance notice</legend>
            <p className="text-xs text-muted-foreground">
              How many days before the event to start showing reminders
            </p>
            <div className="space-y-2 mt-1">
              {ADVANCE_DAYS_OPTIONS.map((days) => (
                <label
                  key={days}
                  className="flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2.5 hover:bg-accent transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                >
                  <input
                    type="radio"
                    value={days}
                    {...register('advanceDays', { valueAsNumber: true })}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="text-sm">{`${days} days before`}</span>
                </label>
              ))}
            </div>
            {errors.advanceDays && (
              <p className="text-xs text-destructive">{errors.advanceDays.message}</p>
            )}
          </fieldset>

          {/* Actions ─────────────────────────────────────────────────────── */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={updateMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={updateMutation.isPending}>
              Save Settings
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
