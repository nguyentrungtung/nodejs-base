import { useTranslation } from 'react-i18next';
import { FileCard } from './FileCard';
import type { FileMeta } from '@entities/file/file.types';

interface Props {
  files: FileMeta[];
  isLoading: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
}

export function MediaGrid({ files, isLoading, selectedIds, onToggleSelect }: Props) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border bg-muted h-40 animate-pulse" />
        ))}
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <p className="text-sm">{t('ui.users.emptyMessage')}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {files.map((file) => (
        <FileCard
          key={file.id}
          file={file}
          selected={selectedIds?.has(file.id)}
          onToggleSelect={onToggleSelect}
        />
      ))}
    </div>
  );
}
