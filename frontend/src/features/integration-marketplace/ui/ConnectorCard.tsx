import { clsx } from 'clsx';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { useDisconnectIntegration, useTestConnection } from '../model/useIntegrations';
import type { IntegrationConnector, ConnectorType } from '@entities/integration';

const CONNECTOR_META: Record<ConnectorType, { displayName: string; description: string; logo: string }> = {
  slack: {
    displayName: 'Slack',
    description: 'Send event notifications to a Slack channel.',
    logo: '💬',
  },
  zapier: {
    displayName: 'Zapier',
    description: 'Trigger Zaps from any business event.',
    logo: '⚡',
  },
  woocommerce: {
    displayName: 'WooCommerce',
    description: 'Sync order and inventory events with WooCommerce.',
    logo: '🛒',
  },
};

const STATUS_STYLES: Record<string, string> = {
  connected: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  disconnected: 'bg-muted text-muted-foreground',
  error: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

interface Props {
  connector?: IntegrationConnector;
  connectorType: ConnectorType;
  onConnect: () => void;
}

export function ConnectorCard({ connector, connectorType, onConnect }: Props) {
  const meta = CONNECTOR_META[connectorType];
  const disconnectMutation = useDisconnectIntegration();
  const testMutation = useTestConnection();

  return (
    <div className="border rounded-lg p-5 space-y-4 flex flex-col">
      <div className="flex items-start gap-3">
        <div className="text-3xl">{meta.logo}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-semibold">{meta.displayName}</h3>
            {connector && (
              <span
                className={clsx(
                  'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                  STATUS_STYLES[connector.status],
                )}
              >
                {connector.status}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">{meta.description}</p>
        </div>
      </div>

      {connector?.subscribedEvents && connector.subscribedEvents.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {connector.subscribedEvents.map((evt) => (
            <span key={evt} className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs">{evt}</span>
          ))}
        </div>
      )}

      <div className="flex gap-2 mt-auto">
        {!connector || connector.status === 'disconnected' ? (
          <Can permission="integration.connect">
            <Button size="sm" onClick={onConnect} className="flex-1">Connect</Button>
          </Can>
        ) : (
          <>
            <Can permission="integration.connect">
              <Button size="sm" variant="outline" onClick={onConnect}>Reconnect</Button>
            </Can>
            <Button
              size="sm"
              variant="outline"
              onClick={() => testMutation.mutate(connector.id)}
              disabled={testMutation.isPending}
            >
              Test
            </Button>
            <Can permission="integration.disconnect">
              <Button
                size="sm"
                variant="outline"
                className="text-destructive"
                onClick={() => disconnectMutation.mutate(connector.id)}
                disabled={disconnectMutation.isPending}
              >
                Disconnect
              </Button>
            </Can>
          </>
        )}
      </div>
    </div>
  );
}
