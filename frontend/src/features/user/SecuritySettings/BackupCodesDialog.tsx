import { useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader } from '@shared/ui/dialog';
import * as RadixDialog from '@radix-ui/react-dialog';
import { Button } from '@shared/ui/button';

interface Props {
  open: boolean;
  onClose: () => void;
  codes: string[];
}

export function BackupCodesDialog({ open, onClose, codes }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(codes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([codes.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '2fa-backup-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <RadixDialog.Title className="text-lg font-semibold">Backup Codes</RadixDialog.Title>
          <RadixDialog.Description className="text-sm text-muted-foreground">
            Save these codes in a safe place. Each code can only be used once to sign in if you lose
            access to your authenticator app.
          </RadixDialog.Description>
        </DialogHeader>

        <div className="bg-muted rounded-lg p-4 font-mono text-sm grid grid-cols-2 gap-2 my-4">
          {codes.map((code) => (
            <span key={code} className="text-center tracking-widest">
              {code}
            </span>
          ))}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleCopy} className="flex-1 gap-2">
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied!' : 'Copy all'}
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownload} className="flex-1 gap-2">
            <Download size={14} />
            Download
          </Button>
        </div>

        <p className="text-xs text-destructive mt-3">
          These codes will not be shown again. Store them securely before closing.
        </p>

        <div className="flex justify-end mt-4">
          <Button onClick={onClose}>I've saved my codes</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
