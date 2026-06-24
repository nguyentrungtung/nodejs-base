import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { SettingsSubNav } from '@features/settings/SettingsSubNav';
import { SystemSettingsNav } from '@features/settings/SystemSettingsNav';
import { SystemSettingsForm } from '@features/settings/SystemSettingsForm';
import { LocalizationForm } from '@features/settings/LocalizationForm';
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
      <div className="flex gap-6 items-start">
        <SystemSettingsNav activeItem={activeItem} onSelect={setActiveItem} />
        <div className="flex-1 min-w-0">
          {activeItem === 'general' && <SystemSettingsForm />}
          {activeItem === 'localization' && <LocalizationForm />}
          {activeItem === 'security' && <ComingSoonPanel label={t('ui.settings.navSecurity')} />}
          {activeItem === 'maintenance' && <ComingSoonPanel label={t('ui.settings.navMaintenance')} />}
        </div>
      </div>
    </div>
  );
}
