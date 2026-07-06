import { useState, useRef, useEffect, useCallback, DragEvent, ChangeEvent } from 'react';
import { Upload, Search, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@shared/ui/tabs';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Progress } from '@shared/ui/progress';
import { useFiles, useUploadFile, useFilePresignedUrl } from '@entities/file/file.api';
import type { FileMeta } from '@entities/file/file.types';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
}

type Tab = 'library' | 'upload' | 'url';

export function MediaPickerDialog({ open, onClose, onSelect }: Props) {
  const [tab, setTab] = useState<Tab>('library');

  useEffect(() => {
    if (open) setTab('library');
  }, [open]);

  function pick(url: string) {
    onSelect(url);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="!max-w-2xl">
        <DialogHeader>
          <DialogTitle>Chèn hình ảnh</DialogTitle>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="space-y-4">
          <TabsList>
            <TabsTrigger value="library">Thư viện ảnh</TabsTrigger>
            <TabsTrigger value="upload">Tải lên</TabsTrigger>
            <TabsTrigger value="url">URL ngoài</TabsTrigger>
          </TabsList>
          {tab === 'library' && <LibraryTab onSelect={pick} />}
          {tab === 'upload' && <UploadTab onSelect={pick} />}
          {tab === 'url' && <UrlTab onSelect={pick} />}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Library Tab
// ---------------------------------------------------------------------------

function PickerImageItem({ file, onSelect }: { file: FileMeta; onSelect: (url: string) => void }) {
  const needsPresigned = !file.publicUrl;
  const presigned = useFilePresignedUrl(needsPresigned ? file.id : '');
  const url = file.publicUrl ?? presigned.data?.url;
  if (!url) return null;
  return (
    <button
      type="button"
      onClick={() => onSelect(url)}
      className="group relative aspect-square rounded-md overflow-hidden border border-gray-200 hover:border-primary hover:ring-2 hover:ring-primary/30 transition-all"
      title={file.originalName}
    >
      <img
        src={url}
        alt={file.originalName}
        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-150"
        loading="lazy"
      />
    </button>
  );
}

function LibraryTab({ onSelect }: { onSelect: (url: string) => void }) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(input), 300);
    return () => clearTimeout(t);
  }, [input]);

  const { data, isLoading } = useFiles({
    page: 1,
    size: 24,
    category: 'image',
    search: search || undefined,
  });

  const images = data?.data ?? [];

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-8 h-8 text-sm"
          placeholder="Tìm ảnh theo tên..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-md bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : images.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-sm text-muted-foreground">
          {search ? 'Không tìm thấy ảnh phù hợp' : 'Chưa có ảnh nào trong thư viện'}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2 max-h-72 overflow-y-auto pr-1">
          {images.map((file) => (
            <PickerImageItem key={file.id} file={file} onSelect={onSelect} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Upload Tab
// ---------------------------------------------------------------------------

const IMAGE_MIME = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
]);

interface UploadState {
  file: File;
  progress: number;
  status: 'uploading' | 'done' | 'error';
}

function UploadTab({ onSelect }: { onSelect: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [item, setItem] = useState<UploadState | null>(null);
  const upload = useUploadFile();

  const startUpload = useCallback(async (file: File) => {
    if (!IMAGE_MIME.has(file.type)) return;
    if (file.size > 10 * 1024 * 1024) return;

    setItem({ file, progress: 0, status: 'uploading' });
    try {
      const result = await upload.mutateAsync({
        file,
        onProgress: (pct) =>
          setItem((prev) => (prev ? { ...prev, progress: pct } : prev)),
      });
      setItem((prev) => (prev ? { ...prev, progress: 100, status: 'done' } : prev));
      if (result.publicUrl) onSelect(result.publicUrl);
    } catch {
      setItem((prev) => (prev ? { ...prev, status: 'error' } : prev));
    }
  }, [upload, onSelect]);

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) startUpload(file);
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) startUpload(file);
    e.target.value = '';
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
          isDragOver ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <Upload className="mx-auto mb-2 text-gray-400" size={28} />
        <p className="text-sm font-medium text-gray-600">Kéo thả ảnh vào đây hoặc bấm để chọn</p>
        <p className="text-xs text-gray-400 mt-1">JPEG, PNG, GIF, WebP, SVG — tối đa 10MB</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onInputChange}
        />
      </div>

      {item && (
        <div className="flex items-center gap-3 p-2 rounded bg-gray-50">
          <div className="flex-1 min-w-0">
            <p className="text-sm truncate">{item.file.name}</p>
            {item.status === 'uploading' && (
              <Progress value={item.progress} className="h-1 mt-1" />
            )}
            {item.status === 'done' && (
              <p className="text-xs text-green-600 mt-0.5">Tải lên thành công — đang chèn...</p>
            )}
            {item.status === 'error' && (
              <p className="text-xs text-red-500 mt-0.5">Upload thất bại. Vui lòng thử lại.</p>
            )}
          </div>
          {item.status === 'uploading' && (
            <Loader2 size={16} className="animate-spin text-blue-500 shrink-0" />
          )}
          {item.status === 'done' && (
            <CheckCircle size={16} className="text-green-500 shrink-0" />
          )}
          {item.status === 'error' && (
            <AlertCircle size={16} className="text-red-500 shrink-0" />
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// URL Tab
// ---------------------------------------------------------------------------

function UrlTab({ onSelect }: { onSelect: (url: string) => void }) {
  const [url, setUrl] = useState('');
  const trimmed = url.trim();

  return (
    <div className="space-y-3">
      <div>
        <label className="text-sm font-medium">URL hình ảnh</label>
        <div className="flex gap-2 mt-1.5">
          <Input
            placeholder="https://example.com/image.png"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && trimmed && onSelect(trimmed)}
            className="flex-1"
            autoFocus
          />
          <Button
            type="button"
            onClick={() => trimmed && onSelect(trimmed)}
            disabled={!trimmed}
          >
            Chèn
          </Button>
        </div>
      </div>

      {trimmed && (
        <div className="rounded-md overflow-hidden border border-gray-200 max-h-48 flex items-center justify-center bg-gray-50">
          <img
            src={trimmed}
            alt="preview"
            className="max-h-48 max-w-full object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
      )}
    </div>
  );
}
