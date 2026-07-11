import { useState } from 'react';
import { PageHeader } from '@shared/ui/page-header';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { ConnectorCard } from '@features/integration-marketplace/ui/ConnectorCard';
import { ConnectWizard } from '@features/integration-marketplace/ui/ConnectWizard';
import { useIntegrationList } from '@features/integration-marketplace/model/useIntegrations';
import type { ConnectorType } from '@entities/integration';

const CONNECTOR_TYPES: ConnectorType[] = ['slack', 'zapier', 'woocommerce'];

export function IntegrationMarketplacePage() {
  const { data: connectors, isLoading } = useIntegrationList();
  const [connectingType, setConnectingType] = useState<ConnectorType | null>(null);

  const hasError = connectors?.some((c) => c.status === 'error');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integration Marketplace"
        description="Connect third-party services to receive event notifications"
      />

      {hasError && (
        <div className="border border-destructive/50 bg-destructive/10 rounded-md px-4 py-3 text-sm text-destructive">
          One or more integrations have an error. Please reconnect them.
        </div>
      )}

      {isLoading && <LoadingSpinner className="py-12" />}

      {!isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CONNECTOR_TYPES.map((type) => (
            <ConnectorCard
              key={type}
              connectorType={type}
              connector={connectors?.find((c) => c.connectorType === type && c.status !== 'disconnected')}
              onConnect={() => setConnectingType(type)}
            />
          ))}
        </div>
      )}

      <Dialog open={!!connectingType} onOpenChange={(open) => !open && setConnectingType(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect {connectingType}</DialogTitle>
          </DialogHeader>
          {connectingType && (
            <ConnectWizard
              connectorType={connectingType}
              onClose={() => setConnectingType(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
