import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@shared/api/client';

export type ExportState = 'idle' | 'downloading' | 'queued';

interface AsyncJobData {
  jobId: string;
  statusUrl: string;
  downloadUrl: string;
  estimatedRows: number;
  estimatedSeconds: number;
}

function triggerDownload(buffer: ArrayBuffer, filename: string): void {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function useExportFile(url: string, filename: string) {
  const [exportState, setExportState] = useState<ExportState>('idle');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  async function pollStatus(statusUrl: string, downloadUrl: string) {
    try {
      const { data } = await apiClient.get<{
        success: boolean;
        data: { status: string; error?: string };
      }>(statusUrl);
      const status = data.data?.status;

      if (status === 'completed') {
        stopPolling();
        const { data: fileBuffer } = await apiClient.get<ArrayBuffer>(downloadUrl, {
          responseType: 'arraybuffer',
        });
        const date = new Date().toISOString().slice(0, 10);
        triggerDownload(fileBuffer, `${filename}-${date}.xlsx`);
        toast.success('Xuất file Excel thành công');
        setExportState('idle');
      } else if (status === 'failed') {
        stopPolling();
        toast.error('Xuất file thất bại', { description: data.data?.error });
        setExportState('idle');
      }
    } catch {
      stopPolling();
      toast.error('Lỗi kiểm tra trạng thái xuất file');
      setExportState('idle');
    }
  }

  async function download(params?: Record<string, string | undefined>) {
    if (exportState !== 'idle') return;
    setExportState('downloading');

    try {
      const queryParams = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          if (v) queryParams.set(k, v);
        });
      }
      const fullUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

      const response = await apiClient.get<ArrayBuffer>(fullUrl, {
        responseType: 'arraybuffer',
        validateStatus: (s) => s === 200 || s === 202,
      });

      if (response.status === 200) {
        const date = new Date().toISOString().slice(0, 10);
        triggerDownload(response.data, `${filename}-${date}.xlsx`);
        const rowCount = response.headers['x-export-count'];
        toast.success(`Xuất Excel thành công${rowCount ? ` — ${rowCount} bản ghi` : ''}`);
        setExportState('idle');
      } else {
        // 202 - async job queued
        const jsonStr = new TextDecoder().decode(response.data);
        const jobResponse = JSON.parse(jsonStr) as {
          success: boolean;
          data: AsyncJobData;
        };
        const { statusUrl, downloadUrl } = jobResponse.data;
        setExportState('queued');
        toast.info('Đang xử lý xuất file, vui lòng chờ...');
        pollRef.current = setInterval(() => pollStatus(statusUrl, downloadUrl), 2000);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi xuất file';
      toast.error('Xuất file thất bại', { description: msg });
      setExportState('idle');
    }
  }

  return {
    download,
    exportState,
    isDownloading: exportState === 'downloading',
    isQueued: exportState === 'queued',
  };
}
