import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { useState } from 'react';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
const PASSWORD_MSG = 'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt (@$!%*?&)';

const schema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: z.string().min(8, 'Tối thiểu 8 ký tự').regex(PASSWORD_REGEX, PASSWORD_MSG),
});
type Form = z.infer<typeof schema>;

export function ChangePasswordForm() {
  const [success, setSuccess] = useState(false);
  const mutation = useMutation({
    mutationFn: (data: Form) => apiClient.post('/api/v1/users/me/change-password', data),
    onSuccess: () => setSuccess(true),
  });

  const { register, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema) });

  if (success) return <p className="text-sm text-green-600">Password changed successfully.</p>;

  return (
    <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-3">
      <div>
        <Input type="password" placeholder="Current password" {...register('currentPassword')} />
        {errors.currentPassword && <p className="text-xs text-destructive mt-1">{errors.currentPassword.message}</p>}
      </div>
      <div>
        <Input type="password" placeholder="New password" {...register('newPassword')} />
        {errors.newPassword && <p className="text-xs text-destructive mt-1">{errors.newPassword.message}</p>}
      </div>
      {mutation.error && <p className="text-xs text-destructive">{(mutation.error as any)?.response?.data?.message}</p>}
      <Button type="submit" loading={mutation.isPending}>Change password</Button>
    </form>
  );
}
