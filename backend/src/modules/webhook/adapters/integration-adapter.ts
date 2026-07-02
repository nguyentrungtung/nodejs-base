export interface IntegrationAdapterConfig {
  connectorId: string;
  connectorType: string;
  config: Record<string, unknown>;
  subscribedEvents: string[];
}

export interface IntegrationAdapter {
  connect(config: IntegrationAdapterConfig): Promise<void>;
  disconnect(config: IntegrationAdapterConfig): Promise<void>;
  send(event: string, payload: unknown, config: IntegrationAdapterConfig): Promise<void>;
  testConnection(config: IntegrationAdapterConfig): Promise<{ latencyMs: number }>;
}
