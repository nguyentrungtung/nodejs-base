import { clsx } from 'clsx';

interface CategoryBadgeProps {
  slug: string;
  name: string;
}

const SLUG_COLORS: Record<string, string> = {
  system: 'bg-gray-100 text-gray-700',
  marketing: 'bg-purple-100 text-purple-700',
  notification: 'bg-blue-100 text-blue-700',
  transactional: 'bg-green-100 text-green-700',
};

export function CategoryBadge({ slug, name }: CategoryBadgeProps) {
  const colorClass = SLUG_COLORS[slug] ?? 'bg-teal-100 text-teal-700';
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', colorClass)}>
      {name}
    </span>
  );
}
