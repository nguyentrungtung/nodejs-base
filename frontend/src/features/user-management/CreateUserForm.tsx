import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@shared/ui/card';
import { User, Shield, Lock } from 'lucide-react';
import { useCreateUser } from '@entities/user/user.api';
import { useRoles } from '@entities/role/role.api';
import { createUserSchema, type CreateUserFormValues } from './user.schema';

export function CreateUserForm() {
  const navigate = useNavigate();
  const createUser = useCreateUser();
  const { data: roles = [] } = useRoles();
  const { t } = useTranslation();

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { status: 'active' },
  });

  const onSubmit = async (data: CreateUserFormValues) => {
    try {
      await createUser.mutateAsync({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        username: data.username || undefined,
        phoneNumber: data.phoneNumber || undefined,
        address: data.address || undefined,
        city: data.city || undefined,
        country: data.country || undefined,
        ranking: data.ranking || undefined,
        points: data.points,
        temporaryPassword: data.temporaryPassword,
        roleId: data.roleId,
        status: data.status,
      });
      toast.success(t('ui.users.createSuccess', { defaultValue: 'Tạo người dùng thành công' }));
      navigate('/users');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? t('ui.users.createFailed');
      toast.error(msg);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Personal Info */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                {t('ui.users.personalInfo', { defaultValue: 'Thông tin cá nhân' })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('ui.users.firstName')} *</label>
                  <Input placeholder="Nguyễn" {...register('firstName')} />
                  {errors.firstName && <p className="text-xs text-destructive">{errors.firstName.message}</p>}
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('ui.users.lastName')} *</label>
                  <Input placeholder="Văn A" {...register('lastName')} />
                  {errors.lastName && <p className="text-xs text-destructive">{errors.lastName.message}</p>}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium">{t('ui.users.email')} *</label>
                <Input type="email" placeholder="user@example.com" {...register('email')} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Username</label>
                  <Input placeholder={t('ui.users.usernameOptional')} {...register('username')} />
                  {errors.username && <p className="text-xs text-destructive">{errors.username.message}</p>}
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('ui.users.phoneNumber', { defaultValue: 'Số điện thoại' })}</label>
                  <Input {...register('phoneNumber')} />
                  {errors.phoneNumber && <p className="text-xs text-destructive">{errors.phoneNumber.message}</p>}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium">{t('ui.users.address', { defaultValue: 'Địa chỉ' })}</label>
                <Input {...register('address')} />
                {errors.address && <p className="text-xs text-destructive">{errors.address.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('ui.users.city', { defaultValue: 'Thành phố' })}</label>
                  <Input {...register('city')} />
                  {errors.city && <p className="text-xs text-destructive">{errors.city.message}</p>}
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('ui.users.country', { defaultValue: 'Quốc gia' })}</label>
                  <Input {...register('country')} />
                  {errors.country && <p className="text-xs text-destructive">{errors.country.message}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Account Settings */}
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                {t('ui.users.accountSettings', { defaultValue: 'Cài đặt tài khoản' })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">{t('ui.users.roles')} *</label>
                <Controller
                  name="roleId"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">{t('ui.users.selectRole')}</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  )}
                />
                {errors.roleId && <p className="text-xs text-destructive">{errors.roleId.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">{t('ui.users.status')}</label>
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="banned">Banned</option>
                    </select>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{t('ui.users.ranking', { defaultValue: 'Hạng' })}</label>
                  <Input {...register('ranking')} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{t('ui.users.points', { defaultValue: 'Điểm' })}</label>
                  <Input type="number" {...register('points')} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Lock className="h-5 w-5 text-primary" />
                {t('ui.users.security', { defaultValue: 'Bảo mật' })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">{t('ui.users.tempPassword')} *</label>
                <Input type="password" {...register('temporaryPassword')} />
                {errors.temporaryPassword && <p className="text-xs text-destructive">{errors.temporaryPassword.message}</p>}
                <p className="text-xs text-muted-foreground mt-1">
                  {t('ui.users.tempPasswordHint', { defaultValue: 'Người dùng sẽ được yêu cầu đổi mật khẩu khi đăng nhập lần đầu.' })}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex gap-3 justify-end lg:sticky lg:top-20">
            <Button type="button" variant="outline" className="w-full" onClick={() => navigate('/users')}>
              {t('ui.common.cancel')}
            </Button>
            <Button type="submit" className="w-full" loading={isSubmitting}>
              {t('ui.users.createBtn')}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
