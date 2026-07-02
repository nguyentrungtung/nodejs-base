import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@shared/ui/page-header';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { apiClient } from '@shared/api/client';

interface ReportItem {
  id: string;
  reportType: string;
  reportDate: string;
  payload: Record<string, unknown>;
  generatedAt: string;
}

interface ReportsPage {
  items: ReportItem[];
  total: number;
  page: number;
  size: number;
}

function useReports() {
  return useQuery({
    queryKey: ['job-reports'],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; data: ReportsPage }>(
        '/api/v1/admin/reports',
        { params: { page: 1, size: 20 } },
      );
      return data.data;
    },
  });
}

export function JobReportsPage() {
  const { data, isLoading } = useReports();

  return (
    <div className="space-y-6">
      <PageHeader title="Job Reports" description="Generated nightly and on-demand reports" />

      {isLoading && <LoadingSpinner className="py-12" />}

      {data && (
        <div className="rounded-md border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Type</th>
                <th className="px-4 py-2 text-left font-medium">Report Date</th>
                <th className="px-4 py-2 text-left font-medium">Generated At</th>
                <th className="px-4 py-2 text-left font-medium">Summary</th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                    No reports generated yet
                  </td>
                </tr>
              )}
              {data.items.map((report) => (
                <tr key={report.id} className="border-t hover:bg-accent/30">
                  <td className="px-4 py-3 font-mono text-xs">{report.reportType}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(report.reportDate).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(report.generatedAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
                    {JSON.stringify(report.payload).slice(0, 80)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
