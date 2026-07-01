import { useTranslation } from 'react-i18next';
import { clsx } from 'clsx';

interface Props {
  value: 'full' | 'container';
  onChange: (v: 'full' | 'container') => void;
}

export function LayoutSelector({ value, onChange }: Props) {
  const { t } = useTranslation();

  return (
    <div className="flex gap-3">
      <LayoutCard
        id="layout-container"
        selected={value === 'container'}
        onClick={() => onChange('container')}
        label={t('ui.emailTemplates.form.layoutContainerLabel')}
        desc={t('ui.emailTemplates.form.layoutContainerDesc')}
        icon={<ContainerIcon />}
      />
      <LayoutCard
        id="layout-full"
        selected={value === 'full'}
        onClick={() => onChange('full')}
        label={t('ui.emailTemplates.form.layoutFullLabel')}
        desc={t('ui.emailTemplates.form.layoutFullDesc')}
        icon={<FullWidthIcon />}
      />
    </div>
  );
}

function LayoutCard({
  id,
  selected,
  onClick,
  label,
  desc,
  icon,
}: {
  id: string;
  selected: boolean;
  onClick: () => void;
  label: string;
  desc: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      className={clsx(
        'flex-1 flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all text-left cursor-pointer',
        selected
          ? 'border-primary bg-primary/5'
          : 'border-border bg-white hover:border-primary/40 hover:bg-muted/30',
      )}
    >
      <div className={clsx('transition-colors', selected ? 'text-primary' : 'text-muted-foreground')}>
        {icon}
      </div>
      <div>
        <p className={clsx('text-sm font-semibold', selected ? 'text-primary' : 'text-foreground')}>{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
      </div>
    </button>
  );
}

function ContainerIcon() {
  return (
    <svg width="64" height="40" viewBox="0 0 64 40" fill="none" aria-hidden>
      {/* outer bg */}
      <rect width="64" height="40" rx="4" fill="currentColor" fillOpacity="0.08" />
      {/* centered container */}
      <rect x="14" y="6" width="36" height="28" rx="2" fill="currentColor" fillOpacity="0.25" />
      {/* content lines */}
      <rect x="18" y="11" width="28" height="2.5" rx="1" fill="currentColor" fillOpacity="0.6" />
      <rect x="18" y="16" width="22" height="2" rx="1" fill="currentColor" fillOpacity="0.4" />
      <rect x="18" y="21" width="26" height="2" rx="1" fill="currentColor" fillOpacity="0.4" />
      <rect x="18" y="26" width="18" height="2" rx="1" fill="currentColor" fillOpacity="0.4" />
    </svg>
  );
}

function FullWidthIcon() {
  return (
    <svg width="64" height="40" viewBox="0 0 64 40" fill="none" aria-hidden>
      {/* outer bg */}
      <rect width="64" height="40" rx="4" fill="currentColor" fillOpacity="0.08" />
      {/* full-width container */}
      <rect x="4" y="6" width="56" height="28" rx="2" fill="currentColor" fillOpacity="0.25" />
      {/* content lines */}
      <rect x="8" y="11" width="48" height="2.5" rx="1" fill="currentColor" fillOpacity="0.6" />
      <rect x="8" y="16" width="38" height="2" rx="1" fill="currentColor" fillOpacity="0.4" />
      <rect x="8" y="21" width="44" height="2" rx="1" fill="currentColor" fillOpacity="0.4" />
      <rect x="8" y="26" width="30" height="2" rx="1" fill="currentColor" fillOpacity="0.4" />
    </svg>
  );
}
