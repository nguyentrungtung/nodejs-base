import { useState } from 'react';
import { clsx } from 'clsx';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { useInboundLogs } from '../model/useChannels';
import type { InboundLogStatus } from '@entities/channel';

const STATUS_STYLES: Record<InboundLogStatus, string> = {
  success: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  error: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  duplicate: 'bg-gray-100 text-gray-800 dark:bg-gray-800/50 dark:text-gray-400',
  unhandled: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
};

const STATUS_FILTERS = ['all', 'success', 'rejected', 'error', 'duplicate', 'unhandled'];

interface Props { channelId: string }

export function InboundLogTable({ channelId }: Props) {
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const { data, isLoading } = useInboundLogs(channelId, statusFilter);

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s === 'all' ? undefined : s)}
            className={clsx(
              'px-3 py-1 rounded-full text-xs font-medium transition-colors capitalize',
              (s === 'all' ? !statusFilter : statusFilter === s)
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/70',
            )}
          >
            {s}
          </button>
        ))}
      </div>

      {isLoading && <LoadingSpinner className="py-8" />}

      {data && (
        <div className="rounded-md border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Source IP</th>
                <th className="px-4 py-2 text-left font-medium">Event Type</th>
                <th className="px-4 py-2 text-left font-medium">Signature</th>
                <th className="px-4 py-2 text-left font-medium">Status</th>
                <th className="px-4 py-2 text-left font-medium">Size</th>
                <th className="px-4 py-2 text-left font-medium">Received</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((log) => (
                <tr key={log.id} className="border-t hover:bg-accent/50">
                  <td className="px-4 py-2 font-mono text-xs">{log.sourceIp}</td>
                  <td className="px-4 py-2 font-mono text-xs">{log.eventType || '—'}</td>
                  <td className="px-4 py-2">
                    <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', log.signatureValid ? STATUS_STYLES['success'] : STATUS_STYLES['rejected'])}>
                      {log.signatureValid ? 'Valid' : 'Invalid'}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize', STATUS_STYLES[log.processingStatus])}>
                      {log.processingStatus}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-muted-foreground text-xs">
                    {log.payloadSize < 1024 ? `${log.payloadSize}B` : `${(log.payloadSize / 1024).toFixed(1)}KB`}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground text-xs">
                    {new Date(log.receivedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No inbound events found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="px-4 py-2 border-t text-xs text-muted-foreground">
            Showing {data.items.length} of {data.total} events
          </div>
        </div>
      )}
    </div>
  );
}
