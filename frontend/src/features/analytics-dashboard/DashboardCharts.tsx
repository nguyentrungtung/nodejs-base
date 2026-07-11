import { useDashboardCharts } from '@entities/analytics';
import { ChartCard, TrendLineChart, CategoryBarChart, ProportionDonutChart } from '@shared/ui';

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function DashboardCharts() {
  const { data, isLoading, isError } = useDashboardCharts();

  const generatedLabel = data?.generatedAt ? `Updated at ${formatTime(data.generatedAt)}` : undefined;

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        Không thể tải dữ liệu biểu đồ. Vui lòng liên hệ admin để cấp quyền <code>analytics.view</code>.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <ChartCard
        title="User Registrations"
        description={generatedLabel ?? 'Last 30 days'}
        isLoading={isLoading}
        isEmpty={!isLoading && !!data && !data.userRegistrations?.some((d) => d.value > 0)}
        emptyMessage="Không có đăng ký nào trong 30 ngày qua"
      >
        <TrendLineChart data={data?.userRegistrations ?? []} color="#3b82f6" unit="users" />
      </ChartCard>

      <ChartCard
        title="Storage by Category"
        description={generatedLabel}
        isLoading={isLoading}
        isEmpty={!isLoading && !!data && !data.storageByCategory?.length}
        emptyMessage="Chưa có file nào được tải lên"
      >
        <ProportionDonutChart data={data?.storageByCategory?.map((d) => ({ name: d.name, value: d.value, color: d.color })) ?? []} unit="bytes" />
      </ChartCard>

      <ChartCard
        title="Background Jobs"
        description={generatedLabel ?? 'By status'}
        isLoading={isLoading}
        isEmpty={!isLoading && !!data && !data.jobsByStatus?.some((d) => d.value > 0)}
        emptyMessage="Chưa có job nào"
      >
        <CategoryBarChart
          data={data?.jobsByStatus?.map((d) => ({ label: d.name, value: d.value, color: d.color })) ?? []}
          orientation="vertical"
        />
      </ChartCard>

      <ChartCard
        title="Notifications by Channel"
        description={generatedLabel}
        isLoading={isLoading}
        isEmpty={!isLoading && !!data && !data.notificationsByChannel?.some((d) => d.value > 0)}
        emptyMessage="Chưa có thông báo nào"
      >
        <CategoryBarChart
          data={data?.notificationsByChannel?.map((d) => ({ label: d.name, value: d.value, color: d.color })) ?? []}
          orientation="horizontal"
        />
      </ChartCard>
    </div>
  );
}
