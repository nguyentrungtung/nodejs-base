import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { EmailConfigForm } from '@features/settings/EmailConfigForm';
import { useTranslation } from 'react-i18next';

export function SettingsEmailPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <PageHeader title={t('ui.settings.systemSettingsTitle')} description={t('ui.settings.systemSettingsDesc')} />
      <SettingsSubNav />
      <EmailConfigForm />
    </div>
  );
}
