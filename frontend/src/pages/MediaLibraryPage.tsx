import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, ChevronRight, Trash2, FolderInput, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { useInfiniteFiles, useBulkDeleteFiles, useBulkMoveFiles } from '@entities/file/file.api';
import { useFolderAncestors } from '@entities/folder/folder.api';
import { FolderTree } from '@features/media-library/FolderTree';
import { MediaGrid } from '@features/media-library/MediaGrid';
import { MediaList } from '@features/media-library/MediaList';
import { MediaFilters, ViewMode } from '@features/media-library/MediaFilters';
import { FileUploader } from '@features/media-library/FileUploader';
import { BulkMoveModal } from '@features/media-library/BulkMoveModal';
import type { FileCategory } from '@entities/file/file.types';

export function MediaLibraryPage() {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FileCategory>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);
  const { t } = useTranslation();

  const bulkDelete = useBulkDeleteFiles();
  const bulkMove = useBulkMoveFiles();

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = () => setSelectedIds(new Set());

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    try {
      const result = await bulkDelete.mutateAsync([...selectedIds]);
      toast.success(`Đã xóa ${result.deleted} file`);
      if (result.failed.length > 0) toast.error(`${result.failed.length} file không thể xóa`);
      clearSelection();
    } catch {
      toast.error('Xóa hàng loạt thất bại');
    }
  }

  async function handleBulkMove(folderId: string | null) {
    try {
      const result = await bulkMove.mutateAsync({ ids: [...selectedIds], folderId });
      toast.success(`Đã di chuyển ${result.moved} file`);
      clearSelection();
      setBulkMoveOpen(false);
    } catch {
      toast.error('Di chuyển hàng loạt thất bại');
    }
  }

  const { data: ancestors = [] } = useFolderAncestors(selectedFolderId);

  const {
    data: infiniteData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteFiles({
    size: 30,
    search: search || undefined,
    category,
    folderId: selectedFolderId,
  });

  const files = infiniteData?.pages.flatMap((p) => p.data) ?? [];
  const total = infiniteData?.pages[0]?.total ?? 0;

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

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-lg">
            <span className="text-sm font-medium text-primary">
              {selectedIds.size} file được chọn
            </span>
            <div className="flex gap-2 ml-auto">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setBulkMoveOpen(true)}
                disabled={bulkMove.isPending}
              >
                <FolderInput size={14} className="mr-1" />
                Di chuyển
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleBulkDelete}
                disabled={bulkDelete.isPending}
              >
                <Trash2 size={14} className="mr-1" />
                Xóa {selectedIds.size} file
              </Button>
              <Button size="sm" variant="ghost" onClick={clearSelection}>
                <X size={14} />
              </Button>
            </div>
          </div>
        )}

        {viewMode === 'grid' ? (
          <MediaGrid
            files={files}
            isLoading={isLoading}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
          />
        ) : (
          <MediaList files={files} isLoading={isLoading} />
        )}

        {hasNextPage && (
          <div className="flex justify-center py-2">
            <button
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="px-4 py-2 text-sm rounded border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
            >
              {isFetchingNextPage ? 'Đang tải...' : `Tải thêm (${total - files.length} còn lại)`}
            </button>
          </div>
        )}
        {!hasNextPage && total > 0 && (
          <p className="text-xs text-gray-400 text-center">
            Hiển thị tất cả {files.length} file
          </p>
        )}
      </main>

      {bulkMoveOpen && (
        <BulkMoveModal
          count={selectedIds.size}
          onMove={handleBulkMove}
          onClose={() => setBulkMoveOpen(false)}
          isPending={bulkMove.isPending}
        />
      )}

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
