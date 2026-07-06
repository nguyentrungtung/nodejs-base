import { useState } from 'react';
import { Folder, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { useFolders, useMoveFolder } from '@entities/folder/folder.api';
import type { Folder as FolderType } from '@entities/folder/folder.types';

interface Props {
  folder: FolderType;
  onClose: () => void;
}

export function FolderMoveModal({ folder, onClose }: Props) {
  const { data: rootFolders = [] } = useFolders(null);
  const moveFolder = useMoveFolder(folder.id);
  const [selectedId, setSelectedId] = useState<string | null | 'root'>('root');

  const allFolders = rootFolders.filter((f) => f.id !== folder.id);

  async function handleMove() {
    const targetParentId = selectedId === 'root' ? null : selectedId as string | null;
    try {
      await moveFolder.mutateAsync(targetParentId);
      toast.success('Đã di chuyển thư mục');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Di chuyển thư mục thất bại';
      toast.error(msg);
    }
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Di chuyển thư mục "{folder.name}"</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-1 py-2 max-h-72 overflow-y-auto">
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded cursor-pointer text-sm transition-colors ${
              selectedId === 'root' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 font-medium' : 'hover:bg-muted text-foreground'
            }`}
            onClick={() => setSelectedId('root')}
          >
            {selectedId === 'root' ? (
              <FolderOpen size={16} className="text-blue-500" />
            ) : (
              <Folder size={16} className="text-muted-foreground" />
            )}
            <span>Thư mục gốc</span>
          </div>

          {allFolders.map((f) => (
            <div
              key={f.id}
              className={`flex items-center gap-2 px-3 py-2 rounded cursor-pointer text-sm transition-colors ${
                selectedId === f.id ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 font-medium' : 'hover:bg-muted text-foreground'
              }`}
              onClick={() => setSelectedId(f.id)}
            >
              {selectedId === f.id ? (
                <FolderOpen size={16} className="text-blue-500" />
              ) : (
                <Folder size={16} className="text-muted-foreground" />
              )}
              <span className="flex-1 truncate">{f.name}</span>
              <span className="text-xs text-muted-foreground">{f.fileCount}</span>
            </div>
          ))}

          {allFolders.length === 0 && (
            <p className="text-sm text-muted-foreground px-3 py-2">Không có thư mục nào khác</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button onClick={handleMove} disabled={moveFolder.isPending}>
            {moveFolder.isPending ? 'Đang di chuyển...' : 'Di chuyển'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
