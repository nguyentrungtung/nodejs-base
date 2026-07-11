import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { NotificationToggles } from '@features/settings/NotificationToggles';
import { NotificationPreferences } from '@features/notification/NotificationPreferences';
import { useTranslation } from 'react-i18next';

export function SettingsNotificationsPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <PageHeader title={t('ui.settings.systemSettingsTitle')} description={t('ui.settings.systemSettingsDesc')} />
      <SettingsSubNav />
      <NotificationToggles />
      <div className="mt-6">
        <NotificationPreferences />
      </div>
    </div>
  );
}
