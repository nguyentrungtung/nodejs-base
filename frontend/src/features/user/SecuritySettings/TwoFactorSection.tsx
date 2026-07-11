import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { apiClient } from '@shared/api/client';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { TwoFactorSetupWizard } from './TwoFactorSetupWizard';
import { BackupCodesDialog } from './BackupCodesDialog';

const codeSchema = z.object({ totpCode: z.string().min(6).max(8) });
type CodeForm = z.infer<typeof codeSchema>;

interface TotpStatus {
  enabled: boolean;
  enabledAt: string | null;
}

export function TwoFactorSection() {
  const queryClient = useQueryClient();
  const [showSetup, setShowSetup] = useState(false);
  const [showDisable, setShowDisable] = useState(false);
  const [showRegenBackup, setShowRegenBackup] = useState(false);
  const [newBackupCodes, setNewBackupCodes] = useState<string[]>([]);
  const [showBackupDialog, setShowBackupDialog] = useState(false);

  const { data: status, isLoading } = useQuery<TotpStatus>({
    queryKey: ['2fa-status'],
    queryFn: () => apiClient.get('/api/v1/users/me/2fa/status').then(r => r.data.data),
  });

  const disableForm = useForm<CodeForm>({ resolver: zodResolver(codeSchema) });
  const regenForm = useForm<CodeForm>({ resolver: zodResolver(codeSchema) });

  const disableMutation = useMutation({
    mutationFn: (data: CodeForm) => apiClient.delete('/api/v1/users/me/2fa', { data }),
    onSuccess: () => {
      toast.success('Two-factor authentication disabled');
      queryClient.invalidateQueries({ queryKey: ['2fa-status'] });
      setShowDisable(false);
      disableForm.reset();
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.error?.message ?? 'Invalid code'),
  });

  const regenMutation = useMutation({
    mutationFn: (data: CodeForm) =>
      apiClient.post('/api/v1/users/me/2fa/backup-codes/regenerate', data).then(r => r.data.data),
    onSuccess: (data) => {
      setNewBackupCodes(data.backupCodes ?? []);
      setShowBackupDialog(true);
      setShowRegenBackup(false);
      regenForm.reset();
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.error?.message ?? 'Invalid code'),
  });

  const handleSetupSuccess = () => {
    setShowSetup(false);
    queryClient.invalidateQueries({ queryKey: ['2fa-status'] });
    toast.success('Two-factor authentication enabled successfully');
  };

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading 2FA status…</div>;

  return (
    <div className="rounded-lg border bg-card p-6 space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          {status?.enabled ? (
            <ShieldCheck size={20} className="text-green-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldOff size={20} className="text-muted-foreground shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-medium text-sm">Two-Factor Authentication (2FA)</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {status?.enabled
                ? `Enabled${status.enabledAt ? ` on ${new Date(status.enabledAt).toLocaleDateString()}` : ''}`
                : 'Add an extra layer of security to your account'}
            </p>
          </div>
        </div>
        {!showSetup && !showDisable && !showRegenBackup && (
          <Button
            variant={status?.enabled ? 'outline' : 'default'}
            size="sm"
            onClick={() => (status?.enabled ? setShowDisable(true) : setShowSetup(true))}
          >
            {status?.enabled ? 'Disable' : 'Enable'}
          </Button>
        )}
      </div>

      {showSetup && (
        <div className="border-t pt-4">
          <TwoFactorSetupWizard onSuccess={handleSetupSuccess} onCancel={() => setShowSetup(false)} />
        </div>
      )}

      {showDisable && (
        <form
          onSubmit={disableForm.handleSubmit((d) => disableMutation.mutate(d))}
          className="border-t pt-4 space-y-3"
        >
          <p className="text-sm">Enter your authenticator code to disable 2FA:</p>
          <Input
            placeholder="000000"
            maxLength={8}
            inputMode="numeric"
            {...disableForm.register('totpCode')}
          />
          {disableForm.formState.errors.totpCode && (
            <p className="text-xs text-destructive">{disableForm.formState.errors.totpCode.message}</p>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setShowDisable(false)} className="flex-1">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              loading={disableMutation.isPending}
              className="flex-1"
            >
              Disable 2FA
            </Button>
          </div>
        </form>
      )}

      {status?.enabled && !showSetup && !showDisable && (
        <div className="border-t pt-3">
          {!showRegenBackup ? (
            <button
              type="button"
              onClick={() => setShowRegenBackup(true)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Regenerate backup codes
            </button>
          ) : (
            <form
              onSubmit={regenForm.handleSubmit((d) => regenMutation.mutate(d))}
              className="space-y-3"
            >
              <p className="text-sm">Enter your authenticator code to regenerate backup codes:</p>
              <Input
                placeholder="000000"
                maxLength={8}
                inputMode="numeric"
                {...regenForm.register('totpCode')}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowRegenBackup(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" loading={regenMutation.isPending} className="flex-1">
                  Regenerate
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      <BackupCodesDialog
        open={showBackupDialog}
        onClose={() => setShowBackupDialog(false)}
        codes={newBackupCodes}
      />
    </div>
  );
}
