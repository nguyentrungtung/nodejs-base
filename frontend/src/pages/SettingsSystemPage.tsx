import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { SystemSettingsNav } from '@features/settings/SystemSettingsNav';
import { SystemSettingsForm } from '@features/settings/SystemSettingsForm';
import { LocalizationForm } from '@features/settings/LocalizationForm';
import { MaintenanceForm } from '@features/settings/MaintenanceForm';
import { SecuritySettingsPage } from '@pages/admin/SecuritySettingsPage';
import type { SystemSettingsSection } from '@features/settings/SystemSettingsNav';

function ComingSoonPanel({ label }: { label: string }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-lg border bg-card p-6">
      <p className="text-sm text-muted-foreground">{t('ui.settings.comingSoon', { label })}</p>
    </div>
  );
}

export function SettingsSystemPage() {
  const [activeItem, setActiveItem] = useState<SystemSettingsSection>('general');
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <PageHeader title={t('ui.settings.systemSettingsTitle')} description={t('ui.settings.systemSettingsDesc')} />
      <SettingsSubNav />
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 items-start">
        <SystemSettingsNav activeItem={activeItem} onSelect={setActiveItem} className="w-full md:w-60" />
        <div className="flex-1 min-w-0 w-full">
          {activeItem === 'general' && <SystemSettingsForm />}
          {activeItem === 'localization' && <LocalizationForm />}
          {activeItem === 'security' && <SecuritySettingsPage />}
          {activeItem === 'maintenance' && <MaintenanceForm />}
        </div>
      </div>
    </div>
  );
}
