import { Download, Clock } from 'lucide-react';
import { Button } from './button';
import { useExportFile } from '@shared/hooks/useExportFile';

interface ExportButtonProps {
  url: string;
  filename: string;
  params?: Record<string, string | undefined>;
  label?: string;
  className?: string;
}

export function ExportButton({
  url,
  filename,
  params,
  label = 'Export Excel',
  className,
}: ExportButtonProps) {
  const { download, exportState, isDownloading, isQueued } = useExportFile(url, filename);

  const Icon = isQueued ? Clock : Download;
  const buttonLabel = isQueued
    ? 'Đang xử lý...'
    : isDownloading
    ? 'Đang tải...'
    : label;

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => download(params)}
      disabled={exportState !== 'idle'}
      loading={isDownloading}
      className={className}
    >
      {!isDownloading && <Icon className="mr-2 h-4 w-4" />}
      {buttonLabel}
    </Button>
  );
}
