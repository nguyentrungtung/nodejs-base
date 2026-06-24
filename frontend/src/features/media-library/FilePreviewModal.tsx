import { Download, X, Calendar, HardDrive, Tag } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import type { FileMeta } from '@entities/file/file.types';
import { useTranslation } from 'react-i18next';

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

interface Props {
  file: FileMeta;
  onClose: () => void;
}

export function FilePreviewModal({ file, onClose }: Props) {
  const isImage = file.mimeType.startsWith('image/');
  const isPdf = file.mimeType === 'application/pdf';
  const { t } = useTranslation();

  return (
    <Dialog open onOpenChange={(isOpen: boolean) => !isOpen && onClose()}>
      <DialogContent className="max-w-3xl flex flex-col">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{file.originalName}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto flex flex-col gap-4">
          {isImage && file.publicUrl && (
            <div className="flex justify-center bg-gray-50 rounded p-2">
              <img
                src={file.publicUrl}
                alt={file.originalName}
                className="max-h-[50vh] object-contain"
              />
            </div>
          )}

          {isPdf && file.publicUrl && (
            <iframe
              src={file.publicUrl}
              className="w-full h-[50vh] rounded border"
              title={file.originalName}
            />
          )}

          {!isImage && !isPdf && (
            <div className="flex flex-col items-center justify-center py-8 text-gray-400">
              <p className="text-sm">{t('ui.media.noPreview', 'Không có bản xem trước cho loại file này')}</p>
              <p className="text-xs mt-1">{file.mimeType}</p>
            </div>
          )}

          <div className="border-t pt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2 text-gray-600">
              <HardDrive size={14} />
              <span className="font-medium">{t('ui.media.size', 'Kích thước:')}</span>
              <span>{formatBytes(file.sizeBytes)}</span>
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <Tag size={14} />
              <span className="font-medium">{t('ui.media.type', 'Loại:')}</span>
              <span className="truncate">{file.mimeType}</span>
            </div>
            <div className="flex items-center gap-2 text-gray-600 col-span-2">
              <Calendar size={14} />
              <span className="font-medium">{t('ui.media.uploadedAt', 'Ngày tải lên:')}</span>
              <span>{formatDate(file.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            <X size={14} className="mr-1" />
            {t('ui.common.close', 'Đóng')}
          </Button>
          {file.publicUrl && (
            <a
              href={file.publicUrl}
              download={file.originalName}
              className="inline-flex items-center gap-1 rounded-md bg-primary text-primary-foreground px-3 py-2 text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <Download size={14} />
              {t('ui.media.download', 'Tải xuống')}
            </a>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
