import { clsx } from 'clsx';
import { Settings2, Globe, ShieldCheck, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type SystemSettingsSection = 'general' | 'localization' | 'security' | 'maintenance';

const NAV_ITEMS: { key: SystemSettingsSection; i18nKey: string; Icon: React.ElementType }[] = [
  { key: 'general', i18nKey: 'ui.settings.navGeneral', Icon: Settings2 },
  { key: 'localization', i18nKey: 'ui.settings.navLocalization', Icon: Globe },
  { key: 'security', i18nKey: 'ui.settings.navSecurity', Icon: ShieldCheck },
  { key: 'maintenance', i18nKey: 'ui.settings.navMaintenance', Icon: Wrench },
];

interface Props {
  activeItem: SystemSettingsSection;
  onSelect: (item: SystemSettingsSection) => void;
}

export function SystemSettingsNav({ activeItem, onSelect }: Props) {
  const { t } = useTranslation();
  return (
    <div className="rounded-lg border bg-card p-2 space-y-0.5 w-60 shrink-0">
      {NAV_ITEMS.map(({ key, i18nKey, Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onSelect(key)}
          className={clsx(
            'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm w-full text-left transition-colors',
            activeItem === key
              ? 'bg-primary/10 text-primary font-medium'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <Icon size={16} />
          {t(i18nKey)}
        </button>
      ))}
    </div>
  );
}
