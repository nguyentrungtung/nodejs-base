import { clsx } from 'clsx';

type Status = 'active' | 'suspended' | 'banned' | string;

const variants: Record<string, string> = {
  active: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  suspended: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  banned: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

const labels: Record<string, string> = {
  active: 'Active',
  suspended: 'Suspended',
  banned: 'Banned',
};

interface StatusBadgeProps {
  status: Status;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variants[status] ?? 'bg-muted text-muted-foreground',
        className,
      )}
    >
      {labels[status] ?? status}
    </span>
  );
}
