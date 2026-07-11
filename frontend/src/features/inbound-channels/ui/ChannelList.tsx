import { useState } from 'react';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { useChannelList, useDeleteChannel, useRotateSecret } from '../model/useChannels';
import { ChannelForm } from './ChannelForm';
import type { WebhookInboundChannel } from '@entities/channel';

export function ChannelList() {
  const { data: channels, isLoading } = useChannelList();
  const deleteMutation = useDeleteChannel();
  const rotateSecretMutation = useRotateSecret();
  const [editTarget, setEditTarget] = useState<WebhookInboundChannel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [rotatedSecret, setRotatedSecret] = useState<{ secret: string; url: string } | null>(null);
  const [copiedRotated, setCopiedRotated] = useState(false);

  const handleRotate = async (channelId: string) => {
    const result = await rotateSecretMutation.mutateAsync(channelId);
    setRotatedSecret({ secret: result.signingSecret, url: result.endpointUrl });
  };

  const copyRotatedSecret = async () => {
    if (rotatedSecret) {
      await navigator.clipboard.writeText(rotatedSecret.secret);
      setCopiedRotated(true);
      setTimeout(() => setCopiedRotated(false), 2000);
    }
  };

  if (isLoading) return <LoadingSpinner className="py-12" />;
  if (!channels?.length) {
    return <p className="text-center text-muted-foreground py-12">No inbound channels configured.</p>;
  }

  return (
    <>
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Name</th>
              <th className="px-4 py-2 text-left font-medium">Endpoint URL</th>
              <th className="px-4 py-2 text-left font-medium">Rate Limit</th>
              <th className="px-4 py-2 text-left font-medium">Active</th>
              <th className="px-4 py-2 w-40"></th>
            </tr>
          </thead>
          <tbody>
            {channels.map((ch) => (
              <tr key={ch.id} className="border-t hover:bg-accent/50">
                <td className="px-4 py-2 font-medium">{ch.name}</td>
                <td className="px-4 py-2 font-mono text-xs max-w-[240px] truncate">
                  <div className="flex items-center gap-1">
                    <span title={ch.endpointUrl}>{ch.endpointUrl}</span>
                    <button
                      className="text-muted-foreground hover:text-foreground"
                      onClick={() => navigator.clipboard.writeText(ch.endpointUrl)}
                      title="Copy URL"
                    >
                      ⎘
                    </button>
                  </div>
                </td>
                <td className="px-4 py-2 text-muted-foreground">{ch.rateLimit}/min</td>
                <td className="px-4 py-2">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${ch.isActive ? 'bg-green-100 text-green-800' : 'bg-muted text-muted-foreground'}`}>
                    {ch.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <div className="flex gap-1 justify-end flex-wrap">
                    <Can permission="webhook.channel.update">
                      <Button size="sm" variant="outline" onClick={() => setEditTarget(ch)}>Edit</Button>
                    </Can>
                    <Can permission="webhook.channel.rotate">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRotate(ch.id)}
                        disabled={rotateSecretMutation.isPending}
                      >
                        Rotate
                      </Button>
                    </Can>
                    <Can permission="webhook.channel.delete">
                      <Button size="sm" variant="outline" className="text-destructive" onClick={() => setDeleteTarget(ch.id)}>
                        Delete
                      </Button>
                    </Can>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Channel</DialogTitle></DialogHeader>
          {editTarget && <ChannelForm existing={editTarget} onClose={() => setEditTarget(null)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!rotatedSecret} onOpenChange={(open) => !open && setRotatedSecret(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Signing Secret</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-amber-600 font-medium">
              ⚠️ The old secret is now invalid. Copy the new secret — it will not be shown again.
            </p>
            <div className="flex gap-2">
              <input
                className="flex-1 font-mono text-xs border rounded px-2 py-1 bg-muted"
                value={rotatedSecret?.secret ?? ''}
                readOnly
              />
              <Button size="sm" variant="outline" onClick={copyRotatedSecret}>
                {copiedRotated ? 'Copied!' : 'Copy'}
              </Button>
            </div>
            <Button className="w-full" onClick={() => setRotatedSecret(null)}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Channel"
        description="This will permanently delete the inbound channel. External senders will no longer be able to deliver to this endpoint."
        confirmLabel="Delete"
        onConfirm={() => { deleteMutation.mutate(deleteTarget!); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
