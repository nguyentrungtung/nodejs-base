import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { useAuth } from '@shared/hooks/useAuth';
import { useUsers } from '@entities/user/user.api';
import { useRoles } from '@entities/role/role.api';
import { KPIStrip, DashboardCharts } from '@features/analytics-dashboard';
import { Users, Shield } from 'lucide-react';

function StatCard({
  icon: Icon,
  label,
  value,
  loading,
}: {
  icon: React.ElementType;
  label: string;
  value: number | undefined;
  loading: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 flex items-center gap-4">
      <div className="rounded-md bg-primary/10 p-2.5">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        {loading ? (
          <div className="h-6 w-16 bg-muted animate-pulse rounded mt-1" />
        ) : (
          <p className="text-2xl font-bold text-foreground">{value?.toLocaleString() ?? '—'}</p>
        )}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const { data: usersData, isLoading: usersLoading } = useUsers({ size: 1 });
  const { data: roles, isLoading: rolesLoading } = useRoles();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('ui.sidebar.dashboard')}
        description={t('ui.dashboard.welcome', { name: user?.firstName ?? 'bạn' })}
      />

      {/* Simple stat cards — always visible (uses existing permissions) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Users}
          label="Total Users"
          value={usersData?.meta?.total}
          loading={usersLoading}
        />
        <StatCard
          icon={Shield}
          label="Total Roles"
          value={roles?.length}
          loading={rolesLoading}
        />
      </div>

      {/* Analytics KPI cards (requires analytics.view) */}
      <KPIStrip />

      {/* Analytics charts (requires analytics.view) */}
      <DashboardCharts />
    </div>
  );
}
