import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiClient, setAccessToken } from '@shared/api/client';
import { useAuth } from '@shared/hooks/useAuth';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';

const schema = z.object({
  totpCode: z.string().min(6, 'Enter the 6-digit code').max(8),
});
type Form = z.infer<typeof schema>;

interface Props {
  challengeToken: string;
  onSuccess: () => void;
  onBack: () => void;
}

export function TwoFactorChallenge({ challengeToken, onSuccess, onBack }: Props) {
  const { setUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isBackupMode, setIsBackupMode] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: Form) => {
    setError(null);
    try {
      const res = await apiClient.post('/api/v1/auth/2fa/verify', {
        challengeToken,
        totpCode: data.totpCode,
      });
      const { accessToken, user, permissions } = res.data.data;
      setAccessToken(accessToken);
      if (user) setUser(user);
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message ?? 'Invalid code. Please try again.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="rounded-full bg-primary/10 p-3">
          <ShieldCheck size={24} className="text-primary" />
        </div>
        <h2 className="text-lg font-semibold">Two-Factor Authentication</h2>
        <p className="text-sm text-muted-foreground">
          {isBackupMode
            ? 'Enter one of your backup codes to continue.'
            : 'Enter the 6-digit code from your authenticator app.'}
        </p>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1">
          <Input
            placeholder={isBackupMode ? 'XXXXX-XXXXX' : '000000'}
            maxLength={isBackupMode ? 11 : 8}
            inputMode={isBackupMode ? 'text' : 'numeric'}
            autoComplete="one-time-code"
            autoFocus
            {...register('totpCode')}
          />
          {errors.totpCode && (
            <p className="text-xs text-destructive">{errors.totpCode.message}</p>
          )}
        </div>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Verify
        </Button>
      </form>

      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={onBack}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          Back to login
        </button>
        <button
          type="button"
          onClick={() => setIsBackupMode(!isBackupMode)}
          className="text-primary hover:underline"
        >
          {isBackupMode ? 'Use authenticator code' : 'Use backup code'}
        </button>
      </div>
    </div>
  );
}
