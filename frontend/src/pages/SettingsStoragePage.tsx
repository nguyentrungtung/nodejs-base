import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { StorageConfigForm } from '@features/settings/StorageConfigForm';
import { useTranslation } from 'react-i18next';

export function SettingsStoragePage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <PageHeader title={t('ui.settings.systemSettingsTitle')} description={t('ui.settings.systemSettingsDesc')} />
      <SettingsSubNav />
      <StorageConfigForm />
    </div>
  );
}
