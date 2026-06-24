import { useState } from 'react';
import { Folder, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { useFolders } from '@entities/folder/folder.api';
import { useUpdateFile } from '@entities/file/file.api';
import type { FileMeta } from '@entities/file/file.types';

interface Props {
  file: FileMeta;
  onClose: () => void;
}

export function FileMoveModal({ file, onClose }: Props) {
  const { data: folders = [] } = useFolders(null);
  const [selectedId, setSelectedId] = useState<string | null>(file.folderId);
  const updateFile = useUpdateFile(file.id);
  const { t } = useTranslation();

  async function handleMove() {
    if (selectedId === file.folderId) { onClose(); return; }
    try {
      await updateFile.mutateAsync({ folderId: selectedId });
      toast.success(
        selectedId ? t('ui.media.movedToFolder', 'Đã di chuyển file vào thư mục') : t('ui.media.movedToRoot', 'Đã di chuyển file về thư mục gốc')
      );
      onClose();
    } catch {
      toast.error(t('ui.media.moveFailed', 'Di chuyển thất bại'));
    }
  }

  return (
    <Dialog open onOpenChange={(isOpen: boolean) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>{t('ui.media.moveTo', 'Di chuyển "{{name}}"', { name: file.originalName })}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-1 py-2 max-h-72 overflow-y-auto">
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded cursor-pointer text-sm transition-colors ${
              selectedId === null ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100'
            }`}
            onClick={() => setSelectedId(null)}
          >
            {selectedId === null ? (
              <FolderOpen size={16} className="text-blue-500" />
            ) : (
              <Folder size={16} className="text-gray-400" />
            )}
            <span>{t('ui.media.rootFolder', 'Thư mục gốc')}</span>
          </div>

          {folders.map((folder) => (
            <div
              key={folder.id}
              className={`flex items-center gap-2 px-3 py-2 rounded cursor-pointer text-sm transition-colors ${
                selectedId === folder.id ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100'
              }`}
              onClick={() => setSelectedId(folder.id)}
            >
              {selectedId === folder.id ? (
                <FolderOpen size={16} className="text-blue-500" />
              ) : (
                <Folder size={16} className="text-gray-400" />
              )}
              <span className="flex-1 truncate">{folder.name}</span>
              <span className="text-xs text-gray-400">{folder.fileCount}</span>
            </div>
          ))}

          {folders.length === 0 && (
            <p className="text-sm text-gray-400 px-3 py-2">{t('ui.media.noFolders', 'Chưa có thư mục nào')}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t('ui.common.cancel', 'Hủy')}</Button>
          <Button
            onClick={handleMove}
            disabled={updateFile.isPending}
          >
            {updateFile.isPending ? t('ui.media.moving', 'Đang di chuyển...') : t('ui.media.moveBtn', 'Di chuyển')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
