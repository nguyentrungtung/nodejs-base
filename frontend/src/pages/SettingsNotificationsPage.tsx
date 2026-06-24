import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { NotificationToggles } from '@features/settings/NotificationToggles';
import { useTranslation } from 'react-i18next';

export function SettingsNotificationsPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <PageHeader title={t('ui.settings.title')} description={t('ui.settings.description')} />
      <SettingsSubNav />
      <NotificationToggles />
    </div>
  );
}
