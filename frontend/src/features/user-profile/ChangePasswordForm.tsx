import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { useState } from 'react';

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/),
});
type Form = z.infer<typeof schema>;

export function ChangePasswordForm() {
  const [success, setSuccess] = useState(false);
  const mutation = useMutation({
    mutationFn: (data: Form) => apiClient.post('/api/v1/users/me/change-password', data),
    onSuccess: () => setSuccess(true),
  });

  const { register, handleSubmit } = useForm<Form>({ resolver: zodResolver(schema) });

  if (success) return <p className="text-sm text-green-600">Password changed successfully.</p>;

  return (
    <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-3">
      <Input type="password" placeholder="Current password" {...register('currentPassword')} />
      <Input type="password" placeholder="New password" {...register('newPassword')} />
      {mutation.error && <p className="text-xs text-destructive">{(mutation.error as any)?.response?.data?.message}</p>}
      <Button type="submit" loading={mutation.isPending}>Change password</Button>
    </form>
  );
}
