import { useState } from 'react';
import { clsx } from 'clsx';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { useDeliveryLog, useResendDelivery } from '../model/useWebhooks';
import type { DeliveryStatus, DeliveryAttempt } from '@entities/webhook';

const STATUS_STYLES: Record<DeliveryStatus, string> = {
  success: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  retrying: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  permanently_failed: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  pending: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
};

const STATUS_LABELS: Record<DeliveryStatus, string> = {
  success: 'Success',
  retrying: 'Retrying',
  permanently_failed: 'Failed',
  pending: 'Pending',
};

const FILTER_TABS: Array<{ label: string; value: DeliveryStatus | undefined }> = [
  { label: 'All', value: undefined },
  { label: 'Success', value: 'success' },
  { label: 'Retrying', value: 'retrying' },
  { label: 'Failed', value: 'permanently_failed' },
];

interface Props {
  webhookId: string;
}

export function DeliveryLogTable({ webhookId }: Props) {
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | undefined>(undefined);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { data, isLoading } = useDeliveryLog(webhookId, statusFilter);
  const resendMutation = useResendDelivery(webhookId);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.label}
            onClick={() => setStatusFilter(tab.value)}
            className={clsx(
              'px-3 py-1 rounded-full text-xs font-medium transition-colors',
              statusFilter === tab.value
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/70',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading && <LoadingSpinner className="py-8" />}

      {data && (
        <>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Event Type</th>
                  <th className="px-4 py-2 text-left font-medium">Status</th>
                  <th className="px-4 py-2 text-left font-medium">HTTP</th>
                  <th className="px-4 py-2 text-left font-medium">Attempts</th>
                  <th className="px-4 py-2 text-left font-medium">Timestamp</th>
                  <th className="px-4 py-2 w-24"></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((attempt) => (
                  <>
                    <tr
                      key={attempt.id}
                      className="border-t hover:bg-accent/50 cursor-pointer"
                      onClick={() => setExpandedId(expandedId === attempt.id ? null : attempt.id)}
                    >
                      <td className="px-4 py-2 font-mono text-xs">{attempt.eventType}</td>
                      <td className="px-4 py-2">
                        <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', STATUS_STYLES[attempt.status])}>
                          {STATUS_LABELS[attempt.status]}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {attempt.httpStatusCode ?? '—'}
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">{attempt.attemptCount}</td>
                      <td className="px-4 py-2 text-muted-foreground text-xs">
                        {attempt.lastAttemptedAt
                          ? new Date(attempt.lastAttemptedAt).toLocaleString()
                          : '—'}
                      </td>
                      <td className="px-4 py-2">
                        {attempt.status === 'permanently_failed' && (
                          <Can permission="webhook.resend">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => { e.stopPropagation(); resendMutation.mutate(attempt.id); }}
                              disabled={resendMutation.isPending}
                            >
                              Resend
                            </Button>
                          </Can>
                        )}
                      </td>
                    </tr>
                    {expandedId === attempt.id && (
                      <tr key={`${attempt.id}-expanded`} className="bg-muted/20">
                        <td colSpan={6} className="px-4 py-3">
                          <ResponsePreview attempt={attempt} />
                        </td>
                      </tr>
                    )}
                  </>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      No delivery attempts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Showing {data.items.length} of {data.total} deliveries
          </p>
        </>
      )}
    </div>
  );
}

function ResponsePreview({ attempt }: { attempt: DeliveryAttempt }) {
  return (
    <div className="space-y-2 text-xs">
      {attempt.responseBody && (
        <div>
          <p className="font-medium mb-1">Response Body</p>
          <pre className="bg-muted rounded p-2 overflow-x-auto text-xs max-h-32">
            {attempt.responseBody}
          </pre>
        </div>
      )}
      {attempt.nextRetryAt && (
        <p className="text-muted-foreground">
          Next retry: {new Date(attempt.nextRetryAt).toLocaleString()}
        </p>
      )}
    </div>
  );
}
