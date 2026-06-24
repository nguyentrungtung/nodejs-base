import { useRef, useState } from 'react';
import { Upload, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@shared/ui/button';
import { useUploadFile } from '@entities/file/file.api';
import type { FileMeta } from '@entities/file/file.types';

interface LogoUploadProps {
  currentUrl?: string;
  onUploaded?: (meta: FileMeta) => void;
  onRemove: () => void;
}

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];
const MAX_SIZE_MB = 2;

export function LogoUpload({ currentUrl, onUploaded, onRemove }: LogoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const uploadFile = useUploadFile();

  async function handleFile(file: File) {
    setError(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Chỉ chấp nhận PNG, JPEG, SVG, WEBP');
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`Kích thước tối đa ${MAX_SIZE_MB}MB`);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    try {
      const meta = await uploadFile.mutateAsync({ file });
      onUploaded?.(meta);
      toast.success('Đã cập nhật logo');
    } catch {
      toast.error('Tải lên logo thất bại');
      setPreview(currentUrl ?? null);
    }
  }

  return (
    <div className="space-y-3">
      <div
        className="relative flex items-center justify-center w-32 h-32 rounded-lg border-2 border-dashed border-border hover:border-primary transition-colors cursor-pointer bg-muted/30"
        onClick={() => inputRef.current?.click()}
      >
        {preview ? (
          <img
            src={preview}
            alt="Logo"
            className="w-full h-full object-contain rounded-lg p-2"
            onError={() => setPreview(null)}
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-muted-foreground">
            <Upload className="h-6 w-6" />
            <span className="text-xs">Tải lên</span>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept={ALLOWED_TYPES.join(',')}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
      </div>

      {preview && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRemove}
          disabled={uploadFile.isPending}
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5 mr-1.5" />
          Xóa logo
        </Button>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">PNG, JPEG, SVG, WEBP · Tối đa {MAX_SIZE_MB}MB</p>
    </div>
  );
}
