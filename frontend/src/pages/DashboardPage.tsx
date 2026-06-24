import { useQuery } from '@tanstack/react-query';
import { Users, Shield, Settings, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@shared/ui/page-header';
import { apiClient } from '@shared/api/client';
import { useAuth } from '@shared/hooks/useAuth';

interface StatCard {
  label: string;
  value: string | number;
  icon: React.ElementType;
  description?: string;
}

function StatCard({ label, value, icon: Icon, description }: StatCard) {
  return (
    <div className="rounded-lg border bg-card p-6 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground font-medium">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const { data: usersData } = useQuery({
    queryKey: ['users', { page: 1, size: 1 }],
    queryFn: () =>
      apiClient
        .get('/api/v1/users', { params: { page: 1, size: 1 } })
        .then((r) => r.data.data)
        .catch(() => null),
    staleTime: 60_000,
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: () =>
      apiClient
        .get('/api/v1/roles')
        .then((r) => r.data.data)
        .catch(() => null),
    staleTime: 60_000,
  });

  const totalUsers = usersData?.meta?.total ?? '—';
  const totalRoles = Array.isArray(rolesData)
    ? rolesData.length
    : rolesData?.items?.length ?? '—';

  const stats: StatCard[] = [
    {
      label: t('ui.dashboard.totalUsers', 'Tổng người dùng'),
      value: totalUsers,
      icon: Users,
      description: t('ui.dashboard.registeredAccounts', 'Tài khoản đã đăng ký'),
    },
    {
      label: t('ui.dashboard.roles', 'Vai trò'),
      value: totalRoles,
      icon: Shield,
      description: t('ui.dashboard.activeRoles', 'Vai trò đang hoạt động'),
    },
    {
      label: t('ui.dashboard.settings', 'Cài đặt'),
      value: t('ui.dashboard.system', 'Hệ thống'),
      icon: Settings,
      description: t('ui.dashboard.currentConfig', 'Cấu hình đang áp dụng'),
    },
    {
      label: t('ui.dashboard.status', 'Trạng thái'),
      value: t('ui.dashboard.active', 'Hoạt động'),
      icon: TrendingUp,
      description: t('ui.dashboard.systemRunning', 'Hệ thống đang vận hành'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('ui.sidebar.dashboard')}
        description={t('ui.dashboard.welcome', { name: user?.firstName ?? 'bạn' })}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>
    </div>
  );
}
