import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@shared/ui/button';
import { apiClient } from '@shared/api/client';
import type { ReportType, TimeRange } from '@entities/analytics';

interface ReportExportButtonProps {
  reportType: ReportType;
  range: TimeRange;
  disabled?: boolean;
}

export function ReportExportButton({ reportType, range, disabled }: ReportExportButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const from = range.from.toISOString().slice(0, 10);
  const to = range.to.toISOString().slice(0, 10);

  async function handleExport() {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const response = await apiClient.post(
        '/api/v1/analytics/reports/export',
        { reportType, from, to },
        { responseType: 'blob' },
      );
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report-${reportType}-${from}-${to}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Export thành công');
    } catch {
      toast.error('Export thất bại');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleExport} disabled={disabled || isLoading}>
      {isLoading ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <Download className="mr-2 h-4 w-4" />
      )}
      Export Excel
    </Button>
  );
}
