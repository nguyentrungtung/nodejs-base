import { useState } from 'react';
import { Copy, Check, X, Trash2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { useCreateShareLink, useRevokeShareLink } from '@entities/file/file.api';
import type { FileMeta } from '@entities/file/file.types';

interface Props {
  file: FileMeta;
  onClose: () => void;
}

interface ShareResult {
  token: string;
  expiresAt: string;
  shareUrl: string;
  fullUrl: string;
}

export function FileShareModal({ file, onClose }: Props) {
  const [shareResult, setShareResult] = useState<ShareResult | null>(null);
  const [copied, setCopied] = useState(false);
  const createShareLink = useCreateShareLink(file.id);
  const revokeShareLink = useRevokeShareLink(file.id);

  async function handleCreate() {
    try {
      const result = await createShareLink.mutateAsync(7);
      const fullUrl = `${window.location.origin}${result.shareUrl}`;
      setShareResult({ ...result, fullUrl });
    } catch {
      toast.error('Không thể tạo link chia sẻ');
    }
  }

  async function handleRevoke() {
    if (!shareResult) return;
    try {
      await revokeShareLink.mutateAsync(shareResult.token);
      toast.success('Đã thu hồi link chia sẻ');
      setShareResult(null);
    } catch {
      toast.error('Không thể thu hồi link');
    }
  }

  async function handleCopy() {
    if (!shareResult) return;
    try {
      await navigator.clipboard.writeText(shareResult.fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Không thể sao chép');
    }
  }

  function formatExpiry(iso: string) {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 size={16} />
            Chia sẻ file
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground truncate" title={file.originalName}>
            {file.originalName}
          </p>

          {!shareResult ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm">Tạo link chia sẻ công khai (có hiệu lực 7 ngày). Ai có link đều có thể tải file mà không cần đăng nhập.</p>
              <Button onClick={handleCreate} disabled={createShareLink.isPending}>
                {createShareLink.isPending ? 'Đang tạo...' : 'Tạo link chia sẻ'}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-2 bg-muted rounded border">
                <span className="flex-1 text-xs truncate font-mono">{shareResult.fullUrl}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="shrink-0 p-1 rounded hover:bg-background"
                  title="Sao chép"
                >
                  {copied ? (
                    <Check size={14} className="text-green-500" />
                  ) : (
                    <Copy size={14} />
                  )}
                </button>
              </div>

              <p className="text-xs text-muted-foreground">
                Hết hạn: {formatExpiry(shareResult.expiresAt)}
              </p>

              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleCopy} className="flex-1">
                  {copied ? <Check size={14} className="mr-1" /> : <Copy size={14} className="mr-1" />}
                  {copied ? 'Đã sao chép!' : 'Sao chép link'}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleRevoke}
                  disabled={revokeShareLink.isPending}
                >
                  <Trash2 size={14} className="mr-1" />
                  Thu hồi
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            <X size={14} className="mr-1" />
            Đóng
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
