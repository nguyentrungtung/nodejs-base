import { Download, X, Calendar, HardDrive, Tag } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import type { FileMeta } from '@entities/file/file.types';
import { useFilePresignedUrl } from '@entities/file/file.api';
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
  const isVideo = file.mimeType.startsWith('video/');
  const isAudio = file.mimeType.startsWith('audio/');
  const { t } = useTranslation();

  const needsPresigned = !file.publicUrl;
  const presignedQuery = useFilePresignedUrl(needsPresigned ? file.id : '');
  const displayUrl = file.publicUrl ?? presignedQuery.data?.url ?? null;

  return (
    <Dialog open onOpenChange={(isOpen: boolean) => !isOpen && onClose()}>
      <DialogContent className="max-w-3xl flex flex-col">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{file.originalName}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto flex flex-col gap-4">
          {isImage && displayUrl && (
            <div className="flex justify-center bg-muted border border-border rounded p-2">
              <img
                src={displayUrl}
                alt={file.originalName}
                className="max-h-[50vh] object-contain"
              />
            </div>
          )}

          {isPdf && displayUrl && (
            <iframe
              src={displayUrl}
              className="w-full h-[50vh] rounded border"
              title={file.originalName}
            />
          )}

          {isVideo && displayUrl && (
            <div className="flex justify-center bg-black rounded overflow-hidden">
              <video
                src={displayUrl}
                controls
                className="max-h-[50vh] w-full"
              >
                {t('ui.media.videoNotSupported', 'Trình duyệt không hỗ trợ phát video')}
              </video>
            </div>
          )}

          {isAudio && displayUrl && (
            <div className="flex justify-center py-4 bg-muted border border-border rounded">
              <audio src={displayUrl} controls className="w-full max-w-md">
                {t('ui.media.audioNotSupported', 'Trình duyệt không hỗ trợ phát audio')}
              </audio>
            </div>
          )}

          {!isImage && !isPdf && !isVideo && !isAudio && (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <p className="text-sm">{t('ui.media.noPreview', 'Không có bản xem trước cho loại file này')}</p>
              <p className="text-xs mt-1">{file.mimeType}</p>
            </div>
          )}

          <div className="border-t border-border pt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <HardDrive size={14} />
              <span className="font-medium">{t('ui.media.size', 'Kích thước:')}</span>
              <span className="text-foreground">{formatBytes(file.sizeBytes)}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Tag size={14} />
              <span className="font-medium">{t('ui.media.type', 'Loại:')}</span>
              <span className="truncate text-foreground">{file.mimeType}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground col-span-2">
              <Calendar size={14} />
              <span className="font-medium">{t('ui.media.uploadedAt', 'Ngày tải lên:')}</span>
              <span className="text-foreground">{formatDate(file.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            <X size={14} className="mr-1" />
            {t('ui.common.close', 'Đóng')}
          </Button>
          {displayUrl && (
            <a
              href={displayUrl}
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
