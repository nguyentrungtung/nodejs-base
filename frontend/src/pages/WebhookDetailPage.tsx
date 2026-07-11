import { useParams, useNavigate } from 'react-router-dom';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { clsx } from 'clsx';
import { DeliveryLogTable } from '@features/webhook-management/ui/DeliveryLogTable';
import { useWebhookDetail, useUpdateWebhook } from '@features/webhook-management/model/useWebhooks';

export function WebhookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: webhook, isLoading } = useWebhookDetail(id!);
  const updateMutation = useUpdateWebhook();

  if (isLoading) return <LoadingSpinner className="py-12" />;
  if (!webhook) return <p className="text-center text-muted-foreground py-12">Webhook not found.</p>;

  return (
    <div className="space-y-6">
      <BreadcrumbNav
        items={[
          { label: 'Webhooks', href: '/webhooks' },
          { label: webhook.name },
        ]}
      />

      <div className="border rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{webhook.name}</h2>
          <Can permission="webhook.update">
            <Button
              size="sm"
              variant="outline"
              onClick={() => updateMutation.mutate({ id: webhook.id, dto: { isActive: !webhook.isActive } })}
            >
              {webhook.isActive ? 'Disable' : 'Enable'}
            </Button>
          </Can>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground mb-1">Target URL</p>
            <p className="font-mono text-xs break-all">{webhook.targetUrl}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Status</p>
            <span
              className={clsx(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                webhook.isActive
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {webhook.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Subscribed Events</p>
            <div className="flex flex-wrap gap-1 mt-1">
              {webhook.subscriptions.map((evt) => (
                <span
                  key={evt}
                  className="inline-flex items-center rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 text-xs"
                >
                  {evt}
                </span>
              ))}
            </div>
          </div>
          {webhook.fieldExclusions.length > 0 && (
            <div>
              <p className="text-muted-foreground mb-1">Field Exclusions</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {webhook.fieldExclusions.map((f) => (
                  <span key={f} className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-xs font-mono">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold">Delivery Log</h3>
        <DeliveryLogTable webhookId={webhook.id} />
      </div>
    </div>
  );
}
