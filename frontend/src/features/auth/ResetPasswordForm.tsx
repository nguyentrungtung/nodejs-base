import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiClient } from '@shared/api/client';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

const schema = z.object({
  newPassword: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/),
});
type Form = z.infer<typeof schema>;

export function ResetPasswordForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: Form) => {
    try {
      await apiClient.post('/api/v1/auth/reset-password', { token, newPassword: data.newPassword });
      navigate('/login');
    } catch (e: any) {
      setError(e?.response?.data?.message ?? 'Reset failed');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input type="password" placeholder="New password" {...register('newPassword')} />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Button type="submit" loading={isSubmitting} className="w-full">Reset password</Button>
    </form>
  );
}
