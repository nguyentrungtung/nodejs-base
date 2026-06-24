import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettings, useUpdateSetting } from '@entities/settings/settings.api';

const NOTIFICATION_EVENTS = [
  { eventKey: 'notify.system.errors', eventLabelKey: 'ui.settings.eventSystemError' },
  { eventKey: 'notify.user.registered', eventLabelKey: 'ui.settings.eventNewUser' },
  { eventKey: 'notify.user.login_failed', eventLabelKey: 'ui.settings.eventLoginFailed' },
  { eventKey: 'notify.role.changed', eventLabelKey: 'ui.settings.eventRoleChanged' },
  { eventKey: 'notify.settings.changed', eventLabelKey: 'ui.settings.eventSettingsChanged' },
];

const CHANNELS = ['email', 'push', 'sms', 'inapp'] as const;
type Channel = (typeof CHANNELS)[number];

const CHANNEL_LABELS: Record<Channel, string> = {
  email: 'Email',
  push: 'Push',
  sms: 'SMS',
  inapp: 'ui.settings.inApp',
};

function useDebounce<T extends (...args: any[]) => void>(fn: T, delay: number): T {
  let timer: ReturnType<typeof setTimeout>;
  return useCallback(
    ((...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    }) as T,
    [fn, delay],
  );
}

export function NotificationToggles() {
  const { data: settings = [], isLoading } = useSettings('notifications');
  const update = useUpdateSetting();
  const [saving, setSaving] = useState<string | null>(null);
  const { t } = useTranslation();

  const getChannelValue = (eventKey: string, channel: Channel): boolean => {
    const s = settings.find((x) => x.key === `${eventKey}.${channel}`);
    return s ? Boolean(s.value) : false;
  };

  const handleToggle = async (eventKey: string, channel: Channel, checked: boolean) => {
    const key = `${eventKey}.${channel}`;
    setSaving(key);
    try {
      await update.mutateAsync({ key, value: checked });
    } finally {
      setSaving(null);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground mb-4">{t('ui.settings.autoSaved')}</p>

      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b">
              <th className="text-left px-4 py-3 font-medium">{t('ui.settings.event')}</th>
              {CHANNELS.map((ch) => (
                <th key={ch} className="text-center px-3 py-3 font-medium">
                  {ch === 'inapp' ? t(CHANNEL_LABELS[ch]) : CHANNEL_LABELS[ch]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {NOTIFICATION_EVENTS.map((event) => (
              <tr key={event.eventKey} className="border-b last:border-0">
                <td className="px-4 py-3">{t(event.eventLabelKey)}</td>
                {CHANNELS.map((ch) => {
                  const key = `${event.eventKey}.${ch}`;
                  const isLoading = saving === key;
                  const checked = getChannelValue(event.eventKey, ch);
                  return (
                    <td key={ch} className="px-3 py-3 text-center">
                      <div className="flex justify-center">
                        {isLoading ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                        ) : (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => handleToggle(event.eventKey, ch, e.target.checked)}
                            className="h-4 w-4 rounded border-input cursor-pointer"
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
