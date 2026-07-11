import { useState } from 'react';
import { usePreferences, useUpdatePreferences } from '@entities/notification/notification.api';

const NOTIFICATION_TYPES = [
  { type: 'event.reminder', label: 'Event reminders' },
  { type: 'role.assigned', label: 'Role assignment' },
  { type: 'broadcast.announcement', label: 'System announcements' },
];

const CHANNELS = ['inapp', 'email', 'push', 'sms'] as const;
type Channel = (typeof CHANNELS)[number];

const CHANNEL_LABELS: Record<Channel, string> = {
  inapp: 'In-app',
  email: 'Email',
  push: 'Push',
  sms: 'SMS',
};

export function NotificationPreferences() {
  const { data: prefs = [], isLoading } = usePreferences();
  const updatePrefs = useUpdatePreferences();
  const [saving, setSaving] = useState<string | null>(null);

  const isEnabled = (type: string, channel: Channel): boolean => {
    const pref = prefs.find((p) => p.type === type && p.channel === channel);
    return pref ? pref.enabled : true;
  };

  const handleToggle = async (type: string, channel: Channel, enabled: boolean) => {
    const key = `${type}.${channel}`;
    setSaving(key);
    try {
      await updatePrefs.mutateAsync([{ channel, type, enabled }]);
    } finally {
      setSaving(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-medium">Notification Channels</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Choose which channels you want to receive notifications on. Changes are saved automatically.
        </p>
      </div>

      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b">
              <th className="text-left px-4 py-3 font-medium">Notification type</th>
              {CHANNELS.map((ch) => (
                <th key={ch} className="text-center px-3 py-3 font-medium">
                  {CHANNEL_LABELS[ch]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {NOTIFICATION_TYPES.map(({ type, label }) => (
              <tr key={type} className="border-b last:border-0">
                <td className="px-4 py-3 font-medium">{label}</td>
                {CHANNELS.map((ch) => {
                  const key = `${type}.${ch}`;
                  const isSaving = saving === key;
                  const checked = isEnabled(type, ch);
                  return (
                    <td key={ch} className="px-3 py-3 text-center">
                      <div className="flex justify-center">
                        {isSaving ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                        ) : (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => handleToggle(type, ch, e.target.checked)}
                            className="h-4 w-4 rounded border-input cursor-pointer"
                            aria-label={`${label} via ${CHANNEL_LABELS[ch]}`}
                          />
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
