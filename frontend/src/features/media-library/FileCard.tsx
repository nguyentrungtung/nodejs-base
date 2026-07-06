import { useState } from 'react';
import {
  MoreVertical, Download, Pencil, FolderInput, Trash2, Share2,
  FileText, FileSpreadsheet, Presentation, File, Folder,
  Video, Music, CheckSquare, Square,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shared/ui/dropdown-menu';
import { Button } from '@shared/ui/button';
import { useDeleteFile, useFilePresignedUrl } from '@entities/file/file.api';
import type { FileMeta } from '@entities/file/file.types';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { FileRenameInline } from './FileRenameInline';
import { FileMoveModal } from './FileMoveModal';
import { FilePreviewModal } from './FilePreviewModal';
import { FileShareModal } from './FileShareModal';

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/')) return null;
  if (mimeType.startsWith('video/')) return <Video size={32} className="text-purple-500" />;
  if (mimeType.startsWith('audio/')) return <Music size={32} className="text-pink-500" />;
  if (mimeType.includes('pdf')) return <FileText size={32} className="text-red-400" />;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel'))
    return <FileSpreadsheet size={32} className="text-green-500" />;
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint'))
    return <Presentation size={32} className="text-orange-400" />;
  if (mimeType.includes('word'))
    return <FileText size={32} className="text-blue-500" />;
  return <File size={32} className="text-gray-400" />;
}

interface Props {
  file: FileMeta;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export function FileCard({ file, selected = false, onToggleSelect }: Props) {
  const [renaming, setRenaming] = useState(false);
  const [moving, setMoving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sharing, setSharing] = useState(false);
  const deleteFile = useDeleteFile(file.id);

  const isImage = file.mimeType.startsWith('image/');
  const isVideo = file.mimeType.startsWith('video/');
  const selectable = !!onToggleSelect;

  const needsPresigned = !file.publicUrl && !file.thumbnailUrl;
  const presignedQuery = useFilePresignedUrl(needsPresigned ? file.id : '');
  const thumbnailSrc = file.thumbnailUrl ?? file.publicUrl ?? presignedQuery.data?.url ?? null;
  const displayUrl = file.publicUrl ?? presignedQuery.data?.url ?? null;

  async function handleDeleteConfirmed() {
    try {
      await deleteFile.mutateAsync();
      toast.success('Đã xóa file');
      setConfirmDelete(false);
    } catch {
      toast.error('Xóa file thất bại');
    }
  }

  return (
    <>
      <div className={`group relative flex flex-col rounded-lg border bg-card overflow-hidden hover:shadow-md transition-shadow ${selected ? 'ring-2 ring-primary' : ''}`}>
        <div
          className="relative h-32 bg-muted/50 flex items-center justify-center cursor-pointer"
          onClick={() => selectable ? onToggleSelect(file.id) : setPreviewing(true)}
        >
          {selectable && (
            <button
              className="absolute top-1 left-1 z-10 text-primary"
              onClick={(e) => { e.stopPropagation(); onToggleSelect(file.id); }}
            >
              {selected ? <CheckSquare size={18} /> : <Square size={18} className="opacity-50 group-hover:opacity-100" />}
            </button>
          )}
          {isImage && thumbnailSrc ? (
            <img
              src={thumbnailSrc}
              alt={file.originalName}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : isVideo && displayUrl ? (
            <div className="relative h-full w-full bg-black flex items-center justify-center">
              <Video size={32} className="text-purple-400" />
            </div>
          ) : (
            <FileIcon mimeType={file.mimeType} />
          )}
        </div>

        <div className="p-2 flex flex-col gap-0.5">
          {renaming ? (
            <FileRenameInline
              file={file}
              onDone={() => setRenaming(false)}
            />
          ) : (
            <p
              className="text-xs font-medium truncate cursor-pointer"
              title={file.originalName}
              onClick={() => setPreviewing(true)}
            >
              {file.originalName}
            </p>
          )}
          <p className="text-xs text-muted-foreground">{formatBytes(file.sizeBytes)}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(file.createdAt)}</p>
          {file.folderName && (
            <p className="flex items-center gap-1 text-xs text-blue-500 truncate" title={file.folderName}>
              <Folder size={10} />
              {file.folderName}
            </p>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 bg-background/80 hover:bg-background"
            >
              <MoreVertical size={12} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {displayUrl && (
              <DropdownMenuItem asChild>
                <a href={displayUrl} download={file.originalName}>
                  <Download size={14} className="mr-2" />
                  Tải xuống
                </a>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setRenaming(true)}>
              <Pencil size={14} className="mr-2" />
              Đổi tên
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMoving(true)}>
              <FolderInput size={14} className="mr-2" />
              Di chuyển
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSharing(true)}>
              <Share2 size={14} className="mr-2" />
              Chia sẻ link
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-red-600" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={14} className="mr-2" />
              Xóa
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {previewing && (
        <FilePreviewModal file={file} onClose={() => setPreviewing(false)} />
      )}
      {sharing && (
        <FileShareModal file={file} onClose={() => setSharing(false)} />
      )}
      {moving && (
        <FileMoveModal file={file} onClose={() => setMoving(false)} />
      )}
      <ConfirmDialog
        open={confirmDelete}
        title={`Xóa file "${file.originalName}"?`}
        description="File sẽ bị xóa vĩnh viễn và không thể khôi phục."
        confirmLabel="Xóa file"
        cancelLabel="Hủy"
        destructive
        loading={deleteFile.isPending}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
