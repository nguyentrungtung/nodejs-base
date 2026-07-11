import { useRef, useState, DragEvent, ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Upload, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@shared/ui/button';
import { Progress } from '@shared/ui/progress';
import { apiClient } from '@shared/api/client';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import type { FileMeta } from '@entities/file/file.types';
import { useUploadConfig } from '@entities/file/file.api';

const ALLOWED_MIME = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'text/csv',
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
  'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm',
]);
const MAX_SIZE = 10 * 1024 * 1024;
const VIDEO_MAX_SIZE = 200 * 1024 * 1024;

interface FileItem {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface Props {
  folderId: string | null;
  onComplete: (files: FileMeta[]) => void;
  onClose?: () => void;
}

export function FileUploader({ folderId, onComplete, onClose }: Props) {
  const [items, setItems] = useState<FileItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { data: uploadConfig } = useUploadConfig();

  function validate(file: File): string | null {
    if (!ALLOWED_MIME.has(file.type)) return t('ui.media.unsupportedFormat', '"{{name}}": Định dạng không được hỗ trợ', { name: file.name });
    const isVideo = file.type.startsWith('video/');
    const limit = isVideo ? VIDEO_MAX_SIZE : MAX_SIZE;
    const limitMb = isVideo ? 200 : 10;
    if (file.size > limit) return t('ui.media.fileTooLarge', '"{{name}}": File vượt quá {{limit}}MB', { name: file.name, limit: limitMb });
    return null;
  }

  function addFiles(files: File[]) {
    const valid: FileItem[] = [];
    for (const f of files) {
      const err = validate(f);
      if (err) { toast.error(err); continue; }
      valid.push({ file: f, progress: 0, status: 'pending' });
    }
    if (valid.length === 0) return;
    setItems((prev) => [...prev, ...valid]);
    uploadAll(valid);
  }

  async function uploadSingleMultipart(item: FileItem): Promise<FileMeta> {
    const fd = new FormData();
    fd.append('file', item.file);
    if (folderId) fd.append('folderId', folderId);
    const res = await apiClient.post<{ success: boolean; data: FileMeta }>(
      '/api/v1/files/upload',
      fd,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          const pct = e.total ? Math.round((e.loaded / e.total) * 100) : 0;
          setItems((prev) => prev.map((i) => i.file === item.file ? { ...i, progress: pct } : i));
        },
      }
    );
    return res.data.data;
  }

  async function uploadSinglePresigned(item: FileItem): Promise<FileMeta> {
    // Phase 1: get presigned PUT URL from backend
    const presignRes = await apiClient.post<{
      success: boolean;
      data: { uploadUrl: string; key: string; publicUrl: string | null; provider: string; expiresAt: string };
    }>('/api/v1/files/presign-upload', {
      originalName: item.file.name,
      mimeType: item.file.type,
      sizeBytes: item.file.size,
      folderId: folderId ?? null,
    });

    const { uploadUrl, key, publicUrl, provider } = presignRes.data.data;

    // Phase 2: PUT file directly to S3/GCS (no auth header — URL is pre-signed)
    await axios.put(uploadUrl, item.file, {
      headers: { 'Content-Type': item.file.type },
      onUploadProgress: (e) => {
        const pct = e.total ? Math.round((e.loaded / e.total) * 100) : 0;
        setItems((prev) => prev.map((i) => i.file === item.file ? { ...i, progress: pct } : i));
      },
    });

    // Phase 3: confirm with backend to create the DB record
    const confirmRes = await apiClient.post<{ success: boolean; data: FileMeta }>(
      '/api/v1/files/confirm-upload',
      { key, originalName: item.file.name, mimeType: item.file.type, sizeBytes: item.file.size, folderId: folderId ?? null, provider, publicUrl }
    );
    return confirmRes.data.data;
  }

  async function uploadAll(newItems: FileItem[]) {
    const usePresigned = uploadConfig?.method === 'presigned';
    const results: FileMeta[] = [];
    await Promise.all(
      newItems.map(async (item) => {
        setItems((prev) => prev.map((i) => i.file === item.file ? { ...i, status: 'uploading' } : i));
        try {
          const result = usePresigned
            ? await uploadSinglePresigned(item)
            : await uploadSingleMultipart(item);
          results.push(result);
          setItems((prev) => prev.map((i) => i.file === item.file ? { ...i, status: 'done', progress: 100 } : i));
        } catch {
          setItems((prev) =>
            prev.map((i) =>
              i.file === item.file ? { ...i, status: 'error', error: t('ui.media.uploadFailed', 'Upload thất bại') } : i
            )
          );
        }
      })
    );
    if (results.length > 0) {
      qc.invalidateQueries({ queryKey: ['files'] });
      onComplete(results);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    addFiles(Array.from(e.dataTransfer.files));
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) addFiles(Array.from(e.target.files));
  }

  const allDone = items.length > 0 && items.every((i) => i.status === 'done' || i.status === 'error');

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={onDrop}
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
          isDragOver ? 'border-primary bg-primary/10' : 'border-border hover:border-muted-foreground/30'
        }`}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="mx-auto mb-2 text-muted-foreground" size={32} />
        <p className="text-sm text-foreground font-medium">{t('ui.media.dragDropHint', 'Kéo thả file vào đây hoặc bấm để chọn')}</p>
        <p className="text-xs text-muted-foreground mt-1">{t('ui.media.supportedFormats', 'Hỗ trợ: ảnh, video (200MB), audio, PDF, Excel, Word, PPTX, TXT — tối đa 10MB/file')}</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={onInputChange}
          accept="image/*,video/mp4,video/webm,video/ogg,video/quicktime,audio/mpeg,audio/ogg,audio/wav,audio/webm,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/csv"
        />
      </div>

      {items.length > 0 && (
        <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-3 p-2 rounded bg-muted border border-border">
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate text-foreground font-medium">{item.file.name}</p>
                {item.status === 'uploading' && (
                  <Progress value={item.progress} className="h-1 mt-1" />
                )}
                {item.status === 'error' && (
                  <p className="text-xs text-red-500">{item.error}</p>
                )}
              </div>
              {item.status === 'uploading' && <Loader2 size={16} className="animate-spin text-blue-500 shrink-0" />}
              {item.status === 'done' && <CheckCircle size={16} className="text-green-500 shrink-0" />}
              {item.status === 'error' && <AlertCircle size={16} className="text-red-500 shrink-0" />}
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end gap-2">
        {onClose && (
          <Button variant="outline" onClick={onClose} size="sm">
            <X size={14} className="mr-1" />
            {allDone ? t('ui.common.close', 'Đóng') : t('ui.common.cancel', 'Hủy')}
          </Button>
        )}
      </div>
    </div>
  );
}
