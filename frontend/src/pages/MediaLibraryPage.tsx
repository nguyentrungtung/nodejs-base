import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, ChevronRight } from 'lucide-react';
import { Button } from '@shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { useFiles } from '@entities/file/file.api';
import { useFolderAncestors } from '@entities/folder/folder.api';
import { FolderTree } from '@features/media-library/FolderTree';
import { MediaGrid } from '@features/media-library/MediaGrid';
import { MediaList } from '@features/media-library/MediaList';
import { MediaFilters, ViewMode } from '@features/media-library/MediaFilters';
import { FileUploader } from '@features/media-library/FileUploader';
import type { FileCategory } from '@entities/file/file.types';

export function MediaLibraryPage() {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FileCategory>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [page] = useState(1);
  const { t } = useTranslation();

  const { data: ancestors = [] } = useFolderAncestors(selectedFolderId);

  const { data, isLoading } = useFiles({
    page,
    size: 50,
    search: search || undefined,
    category,
    folderId: selectedFolderId,
  });

  const files = data?.data ?? [];

  return (
    <div className="flex flex-col md:flex-row h-full min-h-0 relative">
      <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-border p-3 overflow-y-auto max-h-48 md:max-h-full">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 px-2">
          {t('ui.media.folders')}
        </p>
        <FolderTree
          selectedFolderId={selectedFolderId}
          onSelectFolder={setSelectedFolderId}
        />
      </aside>

      <main className="flex-1 flex flex-col min-w-0 p-4 gap-4 overflow-y-auto w-full">
        <div className="flex items-center justify-between gap-3">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1 text-sm min-w-0 flex-1">
            <button
              className={`shrink-0 transition-colors ${
                selectedFolderId === null
                  ? 'font-semibold text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setSelectedFolderId(null)}
            >
              {t('ui.media.mediaLibrary')}
            </button>
            {ancestors.map((ancestor, i) => {
              const isLast = i === ancestors.length - 1;
              return (
                <span key={ancestor.id} className="flex items-center gap-1 min-w-0">
                  <ChevronRight size={14} className="shrink-0 text-muted-foreground" />
                  <button
                    className={`truncate transition-colors ${
                      isLast
                        ? 'font-semibold text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    onClick={() => setSelectedFolderId(ancestor.id)}
                  >
                    {ancestor.name}
                  </button>
                </span>
              );
            })}
          </nav>

          <Button size="sm" onClick={() => setUploadOpen(true)} className="shrink-0">
            <Upload size={14} className="mr-1.5" />
            {t('ui.media.upload')}
          </Button>
        </div>

        <MediaFilters
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={setCategory}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        {viewMode === 'grid' ? (
          <MediaGrid files={files} isLoading={isLoading} />
        ) : (
          <MediaList files={files} isLoading={isLoading} />
        )}

        {data?.meta && data.meta.total > data.meta.size && (
          <p className="text-xs text-gray-400 text-center">
            Hiển thị {files.length} / {data.meta.total} file
          </p>
        )}
      </main>

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('ui.media.upload')}</DialogTitle>
          </DialogHeader>
          <FileUploader
            folderId={selectedFolderId}
            onComplete={() => {}}
            onClose={() => setUploadOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
