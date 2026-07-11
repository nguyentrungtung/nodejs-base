import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@shared/api/client';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { BackupCodesDialog } from './BackupCodesDialog';

interface SetupData {
  secret: string;
  qrCodeDataUrl: string;
  setupToken: string;
}

interface Props {
  onSuccess: () => void;
  onCancel: () => void;
}

const confirmSchema = z.object({
  totpCode: z.string().min(6, 'Enter the 6-digit code').max(8),
});
type ConfirmForm = z.infer<typeof confirmSchema>;

type Step = 'qr' | 'verify' | 'backup';

export function TwoFactorSetupWizard({ onSuccess, onCancel }: Props) {
  const [step, setStep] = useState<Step>('qr');
  const [setupData, setSetupData] = useState<SetupData | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [showBackupDialog, setShowBackupDialog] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ConfirmForm>({
    resolver: zodResolver(confirmSchema),
  });

  const initMutation = useMutation({
    mutationFn: () => apiClient.post('/api/v1/users/me/2fa/setup').then(r => r.data.data as SetupData),
    onSuccess: (data) => {
      setSetupData(data);
      setStep('qr');
    },
    onError: () => toast.error('Failed to initialize 2FA setup'),
  });

  const confirmMutation = useMutation({
    mutationFn: (data: ConfirmForm) =>
      apiClient.post('/api/v1/users/me/2fa/confirm', {
        setupToken: setupData!.setupToken,
        totpCode: data.totpCode,
      }).then(r => r.data.data),
    onSuccess: (data) => {
      setBackupCodes(data.backupCodes ?? []);
      setShowBackupDialog(true);
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.error?.message ?? 'Invalid code. Please try again.'),
  });

  // Kick off init on first render
  useState(() => {
    initMutation.mutate();
  });

  const onConfirmSubmit = (data: ConfirmForm) => {
    confirmMutation.mutate(data);
  };

  const handleBackupClose = () => {
    setShowBackupDialog(false);
    onSuccess();
  };

  if (initMutation.isPending) {
    return <div className="text-sm text-muted-foreground">Generating setup data…</div>;
  }

  return (
    <div className="space-y-5">
      {step === 'qr' && setupData && (
        <>
          <div>
            <p className="text-sm mb-3">
              Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
            </p>
            <div className="flex justify-center">
              <img src={setupData.qrCodeDataUrl} alt="TOTP QR Code" className="w-48 h-48 rounded-md border" />
            </div>
            <details className="mt-3">
              <summary className="text-xs text-muted-foreground cursor-pointer">
                Can't scan? Enter code manually
              </summary>
              <p className="mt-2 font-mono text-xs bg-muted rounded px-3 py-2 break-all">
                {setupData.secret}
              </p>
            </details>
          </div>
          <Button className="w-full" onClick={() => setStep('verify')}>
            Continue
          </Button>
        </>
      )}

      {step === 'verify' && (
        <form onSubmit={handleSubmit(onConfirmSubmit)} className="space-y-4">
          <p className="text-sm">
            Enter the 6-digit code from your authenticator app to confirm setup.
          </p>
          <div className="space-y-1">
            <Input
              placeholder="000000"
              maxLength={8}
              inputMode="numeric"
              autoComplete="one-time-code"
              {...register('totpCode')}
            />
            {errors.totpCode && (
              <p className="text-xs text-destructive">{errors.totpCode.message}</p>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setStep('qr')} className="flex-1">
              Back
            </Button>
            <Button type="submit" loading={isSubmitting || confirmMutation.isPending} className="flex-1">
              Enable 2FA
            </Button>
          </div>
        </form>
      )}

      <BackupCodesDialog
        open={showBackupDialog}
        onClose={handleBackupClose}
        codes={backupCodes}
      />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          Cancel setup
        </button>
      </div>
    </div>
  );
}
