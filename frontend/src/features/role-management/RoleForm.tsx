import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { PermissionMatrix } from './PermissionMatrix';
import { useCreateRole, useUpdateRole, useAssignPermissions } from '@entities/role/role.api';
import { createRoleSchema, updateRoleSchema, type CreateRoleFormValues, type UpdateRoleFormValues } from './role.schema';
import type { Role } from '@entities/role/role.types';

interface RoleFormProps {
  mode: 'create' | 'edit';
  role?: Role;
}

export function RoleForm({ mode, role }: RoleFormProps) {
  const navigate = useNavigate();
  const createRole = useCreateRole();
  const updateRole = useUpdateRole(role?.id ?? '');
  const assignPermissions = useAssignPermissions(role?.id ?? '');
  const { t } = useTranslation();

  const schema = mode === 'create' ? createRoleSchema : updateRoleSchema;
  const { register, handleSubmit, control, reset, formState: { errors, isSubmitting, isDirty } } = useForm<CreateRoleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { permissionIds: [] },
  });

  useEffect(() => {
    if (role) {
      reset({
        ...(mode === 'create' ? { code: role.code } : {}),
        name: role.name,
        description: role.description ?? '',
        permissionIds: role.permissions.map((p) => p.id),
      });
    }
  }, [role, reset, mode]);

  const onSubmit = async (data: CreateRoleFormValues) => {
    try {
      if (mode === 'create') {
        await createRole.mutateAsync(data);
        toast.success(t('ui.roles.createSuccess', { defaultValue: 'Tạo vai trò thành công' }));
      } else if (role) {
        await updateRole.mutateAsync({
          name: data.name,
          description: data.description || undefined,
        });
        if (data.permissionIds !== undefined) {
          await assignPermissions.mutateAsync({ permissionIds: data.permissionIds });
        }
        toast.success(t('ui.roles.updateSuccess', { defaultValue: 'Cập nhật vai trò thành công' }));
      }
      navigate('/roles');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? t('ui.common.unexpectedError', { defaultValue: 'Thao tác thất bại' });
      toast.error(msg);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-2xl">
      {mode === 'create' && (
        <div className="space-y-1">
          <label className="text-sm font-medium">{t('ui.roles.roleCode')} *</label>
          <Input placeholder="VD: MANAGER" {...register('code')} />
          <p className="text-xs text-muted-foreground">{t('ui.roles.roleCodeDesc')}</p>
          {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
        </div>
      )}

      <div className="space-y-1">
        <label className="text-sm font-medium">{t('ui.roles.roleName')} *</label>
        <Input placeholder="VD: Quản lý" {...register('name')} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium">{t('ui.roles.description')}</label>
        <Input placeholder="Mô tả ngắn về vai trò này" {...register('description')} />
        {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">{t('ui.roles.permissions')} *</label>
        {errors.permissionIds && (
          <p className="text-xs text-destructive">{errors.permissionIds.message}</p>
        )}
        <Controller
          name="permissionIds"
          control={control}
          render={({ field }) => (
            <PermissionMatrix
              selectedIds={field.value ?? []}
              onChange={field.onChange}
              disabled={role?.isSystem}
            />
          )}
        />
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="button" variant="outline" onClick={() => navigate('/roles')}>
          {t('ui.common.cancel')}
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={mode === 'edit' && !isDirty}>
          {mode === 'create' ? t('ui.roles.createBtn') : t('ui.common.saveChanges')}
        </Button>
      </div>
    </form>
  );
}
