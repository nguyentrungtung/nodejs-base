import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiClient } from '@shared/api/client';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { useState } from 'react';
import { Link } from 'react-router-dom';

const schema = z.object({ email: z.string().email() });
type Form = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: Form) => {
    await apiClient.post('/api/v1/auth/forgot-password', data);
    setSent(true);
  };

  if (sent) return <p className="text-sm">If that email exists, we sent a reset link.</p>;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input type="email" placeholder="Email" {...register('email')} />
      <Button type="submit" loading={isSubmitting} className="w-full">Send reset link</Button>
      <Link to="/login" className="block text-sm text-center text-primary hover:underline">Back to login</Link>
    </form>
  );
}
