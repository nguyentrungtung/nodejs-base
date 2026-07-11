export type ConnectorType = 'slack' | 'zapier' | 'woocommerce';
export type ConnectorStatus = 'connected' | 'disconnected' | 'error';

export interface IntegrationConnector {
  id: string;
  name: string;
  connectorType: ConnectorType;
  status: ConnectorStatus;
  subscribedEvents: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ConnectIntegrationDto {
  name: string;
  connectorType: ConnectorType;
  subscribedEvents: string[];
  config: Record<string, string>;
}

export interface TestConnectionResult {
  latencyMs: number;
}
