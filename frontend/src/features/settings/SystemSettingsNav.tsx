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
  className?: string;
}

export function SystemSettingsNav({ activeItem, onSelect, className }: Props) {
  const { t } = useTranslation();
  return (
    <div className={clsx("rounded-lg border bg-card p-1 md:p-2 flex flex-row md:flex-col gap-1 overflow-x-auto shrink-0", className)}>
      {NAV_ITEMS.map(({ key, i18nKey, Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onSelect(key)}
          className={clsx(
            'flex items-center gap-2 md:gap-3 px-3 py-2 md:py-2.5 rounded-md text-sm md:w-full text-left transition-colors whitespace-nowrap shrink-0',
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
