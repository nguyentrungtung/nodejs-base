import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Download, Pencil, FolderInput, Trash2,
  FileText, FileSpreadsheet, Presentation, File, Image, Folder,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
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

function MimeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/')) return <Image size={16} className="text-blue-400" />;
  if (mimeType.includes('pdf')) return <FileText size={16} className="text-red-400" />;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel'))
    return <FileSpreadsheet size={16} className="text-green-500" />;
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint'))
    return <Presentation size={16} className="text-orange-400" />;
  if (mimeType.includes('word'))
    return <FileText size={16} className="text-blue-500" />;
  return <File size={16} className="text-gray-400" />;
}

function FileRow({ file }: { file: FileMeta }) {
  const [renaming, setRenaming] = useState(false);
  const [moving, setMoving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteFile = useDeleteFile(file.id);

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
      <tr className="group border-b border-border hover:bg-muted/50 transition-colors">
        <td className="py-2 px-3">
          <div className="flex items-center gap-2">
            <MimeIcon mimeType={file.mimeType} />
            {renaming ? (
              <FileRenameInline file={file} onDone={() => setRenaming(false)} />
            ) : (
              <span
                className="text-sm cursor-pointer hover:underline truncate max-w-xs"
                onClick={() => setPreviewing(true)}
              >
                {file.originalName}
              </span>
            )}
          </div>
        </td>
        <td className="py-2 px-3 text-sm text-muted-foreground whitespace-nowrap">{formatBytes(file.sizeBytes)}</td>
        <td className="py-2 px-3 text-sm text-muted-foreground whitespace-nowrap">{formatDateTime(file.createdAt)}</td>
        <td className="py-2 px-3 text-sm text-muted-foreground">
          {file.folderName ? (
            <span className="flex items-center gap-1 text-blue-500">
              <Folder size={12} />
              <span className="truncate max-w-[120px]" title={file.folderName}>{file.folderName}</span>
            </span>
          ) : (
            <span className="text-muted-foreground/30">—</span>
          )}
        </td>
        <td className="py-2 px-3 text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 px-2 opacity-0 group-hover:opacity-100">
                •••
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
        </td>
      </tr>

      {previewing && <FilePreviewModal file={file} onClose={() => setPreviewing(false)} />}
      {moving && <FileMoveModal file={file} onClose={() => setMoving(false)} />}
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

interface Props {
  files: FileMeta[];
  isLoading: boolean;
}

export function MediaList({ files, isLoading }: Props) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-9 bg-muted animate-pulse rounded" />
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
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wide">
            <th className="py-2 px-3 font-medium">Tên file</th>
            <th className="py-2 px-3 font-medium">Kích thước</th>
            <th className="py-2 px-3 font-medium">Ngày &amp; giờ tải lên</th>
            <th className="py-2 px-3 font-medium">Thư mục</th>
            <th className="py-2 px-3" />
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <FileRow key={file.id} file={file} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
