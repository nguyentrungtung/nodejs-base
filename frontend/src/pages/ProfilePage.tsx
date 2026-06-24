import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { UAParser } from 'ua-parser-js';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Tooltip, TooltipContent, TooltipTrigger } from '@shared/ui/tooltip';
import { apiClient } from '@shared/api/client';
import { useAuth } from '@shared/hooks/useAuth';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { PageHeader } from '@shared/ui/page-header';
import { DataTable } from '@shared/ui/data-table';

const updateProfileSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  displayName: z.string().optional(),
  locale: z.string().optional(),
  timezone: z.string().optional(),
});
type UpdateProfileForm = z.infer<typeof updateProfileSchema>;

export function ProfilePage() {
  const queryClient = useQueryClient();
  const { setUser } = useAuth();
  const { t } = useTranslation();

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: () => apiClient.get('/api/v1/users/me').then(r => r.data.data),
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateProfileForm) => apiClient.patch('/api/v1/users/me', data),
    onSuccess: (res) => {
      setUser(res.data.data);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });

  const { data: sessions } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => apiClient.get('/api/v1/users/me/sessions').then(r => r.data.data),
  });

  const revokeSession = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/users/me/sessions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast.success(t('ui.profile.revokeSuccess', 'Đã huỷ phiên đăng nhập thành công!'));
    },
    onError: () => {
      toast.error(t('ui.profile.revokeError', 'Có lỗi xảy ra khi huỷ phiên đăng nhập!'));
    }
  });

  const { register, handleSubmit, formState: { isSubmitting } } = useForm<UpdateProfileForm>({
    resolver: zodResolver(updateProfileSchema),
    values: profile ?? {},
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="space-y-8 max-w-2xl">
      <PageHeader title={t('ui.profile.title', 'My Profile')} />

      <div className="border rounded-lg p-6 space-y-4">
        <h2 className="font-semibold">{t('ui.profile.personalInfo', 'Personal Information')}</h2>
        <form onSubmit={handleSubmit((data) => updateMutation.mutate(data))} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">{t('ui.users.firstName')}</label>
              <Input {...register('firstName')} />
            </div>
            <div>
              <label className="text-sm font-medium">{t('ui.users.lastName')}</label>
              <Input {...register('lastName')} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">{t('ui.profile.displayName', 'Display name')}</label>
            <Input {...register('displayName')} />
          </div>
          <Button type="submit" loading={isSubmitting || updateMutation.isPending}>{t('ui.common.saveChanges')}</Button>
        </form>
      </div>

      <div className="border rounded-lg p-6 space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">{t('ui.profile.activeSessions', 'Active Sessions')} {sessions ? `(${sessions.length})` : ''}</h2>
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <button type="button" className="cursor-help text-muted-foreground hover:text-foreground transition-colors outline-none">
                <Info className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent sideOffset={6} className="bg-popover text-popover-foreground shadow-md rounded-md p-2">
              <p className="max-w-[250px] text-center text-sm">{t('ui.profile.sessionTooltip', 'Đăng xuất và đá văng các thiết bị khác đang sử dụng tài khoản của bạn để bảo vệ an toàn.')}</p>
            </TooltipContent>
          </Tooltip>
        </div>
        <DataTable
          columns={[
            { 
              key: 'deviceInfo', 
              header: t('ui.profile.device', 'Device'), 
              cell: (row: any) => {
                if (!row.deviceInfo) return t('ui.profile.unknownDevice', 'Unknown Device');
                const parser = new UAParser(row.deviceInfo);
                const browser = parser.getBrowser();
                const os = parser.getOS();
                return `${browser.name || 'Unknown Browser'} on ${os.name || 'Unknown OS'}`;
              }
            },
            { key: 'ipAddress', header: 'IP Address' },
            { key: 'createdAt', header: t('ui.profile.created', 'Created'), cell: (row: any) => new Date(row.createdAt).toLocaleString() },
            { key: 'actions', header: '', cell: (row: any) => (
              <Button 
                variant="destructive" 
                size="sm" 
                onClick={() => revokeSession.mutate(row.id)}
                loading={revokeSession.isPending && revokeSession.variables === row.id}
              >
                {t('ui.profile.revoke', 'Revoke')}
              </Button>
            )},
          ]}
          data={sessions ?? []}
        />
      </div>
    </div>
  );
}
