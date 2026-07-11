import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { useWebhookList, useUpdateWebhook, useDeleteWebhook } from '../model/useWebhooks';
import { WebhookForm } from './WebhookForm';
import type { WebhookEndpoint } from '@entities/webhook';

const STATUS_COLORS: Record<string, string> = {
  success: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  retrying: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  permanently_failed: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  pending: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
};

export function WebhookList() {
  const navigate = useNavigate();
  const { data: webhooks, isLoading } = useWebhookList();
  const updateMutation = useUpdateWebhook();
  const deleteMutation = useDeleteWebhook();
  const [editTarget, setEditTarget] = useState<WebhookEndpoint | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  if (isLoading) return <LoadingSpinner className="py-12" />;
  if (!webhooks?.length) {
    return <p className="text-center text-muted-foreground py-12">No webhook endpoints configured.</p>;
  }

  return (
    <>
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Name</th>
              <th className="px-4 py-2 text-left font-medium">Target URL</th>
              <th className="px-4 py-2 text-left font-medium">Events</th>
              <th className="px-4 py-2 text-left font-medium">Active</th>
              <th className="px-4 py-2 text-left font-medium w-32"></th>
            </tr>
          </thead>
          <tbody>
            {webhooks.map((wh) => (
              <tr key={wh.id} className="border-t hover:bg-accent/50">
                <td className="px-4 py-2 font-medium">
                  <button
                    className="hover:underline text-left"
                    onClick={() => navigate(`/webhooks/${wh.id}`)}
                  >
                    {wh.name}
                  </button>
                </td>
                <td className="px-4 py-2 text-muted-foreground max-w-[200px] truncate">
                  <span title={wh.targetUrl}>{wh.targetUrl}</span>
                </td>
                <td className="px-4 py-2">
                  <div className="flex flex-wrap gap-1">
                    {wh.subscriptions.map((evt) => (
                      <span
                        key={evt}
                        className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', STATUS_COLORS['pending'])}
                      >
                        {evt}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-2">
                  <Can permission="webhook.update">
                    <button
                      className={clsx(
                        'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                        wh.isActive ? 'bg-primary' : 'bg-muted',
                      )}
                      onClick={() => updateMutation.mutate({ id: wh.id, dto: { isActive: !wh.isActive } })}
                    >
                      <span
                        className={clsx(
                          'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                          wh.isActive ? 'translate-x-4' : 'translate-x-0.5',
                        )}
                      />
                    </button>
                  </Can>
                </td>
                <td className="px-4 py-2">
                  <div className="flex gap-1 justify-end">
                    <Can permission="webhook.update">
                      <Button size="sm" variant="outline" onClick={() => setEditTarget(wh)}>
                        Edit
                      </Button>
                    </Can>
                    <Can permission="webhook.delete">
                      <Button size="sm" variant="outline" className="text-destructive" onClick={() => setDeleteTarget(wh.id)}>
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
          <DialogHeader><DialogTitle>Edit Webhook</DialogTitle></DialogHeader>
          {editTarget && <WebhookForm existing={editTarget} onClose={() => setEditTarget(null)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Webhook"
        description="This will permanently delete the webhook endpoint and stop all future deliveries."
        confirmLabel="Delete"
        onConfirm={() => { deleteMutation.mutate(deleteTarget!); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
