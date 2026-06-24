import { useState } from 'react';
import {
  MoreVertical, Download, Pencil, FolderInput, Trash2,
  FileText, FileSpreadsheet, Presentation, File, Folder,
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
import { useDeleteFile } from '@entities/file/file.api';
import type { FileMeta } from '@entities/file/file.types';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { FileRenameInline } from './FileRenameInline';
import { FileMoveModal } from './FileMoveModal';
import { FilePreviewModal } from './FilePreviewModal';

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
}

export function FileCard({ file }: Props) {
  const [renaming, setRenaming] = useState(false);
  const [moving, setMoving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteFile = useDeleteFile(file.id);

  const isImage = file.mimeType.startsWith('image/');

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
      <div className="group relative flex flex-col rounded-lg border border-gray-200 bg-white overflow-hidden hover:shadow-md transition-shadow">
        <div
          className="relative h-32 bg-gray-50 flex items-center justify-center cursor-pointer"
          onClick={() => setPreviewing(true)}
        >
          {isImage && file.publicUrl ? (
            <img
              src={file.publicUrl}
              alt={file.originalName}
              className="h-full w-full object-cover"
              loading="lazy"
            />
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
          <p className="text-xs text-gray-400">{formatBytes(file.sizeBytes)}</p>
          <p className="text-xs text-gray-400">{formatDateTime(file.createdAt)}</p>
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
              className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 bg-white/80 hover:bg-white"
            >
              <MoreVertical size={12} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {file.publicUrl && (
              <DropdownMenuItem asChild>
                <a href={file.publicUrl} download={file.originalName}>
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
