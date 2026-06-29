import { NavLink } from 'react-router-dom';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

const tabs = [
  { path: '/settings/system', i18nKey: 'ui.settings.tabSystem' },
  { path: '/settings/email', i18nKey: 'ui.settings.tabEmail' },
  { path: '/settings/notifications', i18nKey: 'ui.settings.tabNotifications' },
  { path: '/settings/storage', i18nKey: 'ui.settings.tabStorage' },
  { path: '/settings/social-auth', i18nKey: 'ui.settings.tabSocialAuth' },
];

export function SettingsSubNav() {
  const { t } = useTranslation();
  return (
    <nav className="flex gap-1 border-b mb-6">
      {tabs.map((tab) => (
        <NavLink
          key={tab.path}
          to={tab.path}
          className={({ isActive }) =>
            clsx(
              'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
              isActive
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )
          }
        >
          {t(tab.i18nKey)}
        </NavLink>
      ))}
    </nav>
  );
}
