import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { SocialAuthConfigForm } from '@features/settings/SocialAuthConfigForm';
import { useTranslation } from 'react-i18next';

export function SettingsSocialAuthPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <PageHeader title={t('ui.settings.systemSettingsTitle')} description={t('ui.settings.systemSettingsDesc')} />
      <SettingsSubNav />
      <SocialAuthConfigForm />
    </div>
  );
}
