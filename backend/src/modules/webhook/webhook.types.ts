export type WebhookStatus = 'active' | 'inactive';
export type DeliveryStatus = 'pending' | 'retrying' | 'success' | 'permanently_failed';
export type ConnectorType = 'slack' | 'zapier' | 'woocommerce';
export type InboundProcessingStatus = 'success' | 'failed' | 'rejected' | 'unhandled' | 'duplicate';

export interface WebhookEndpointDto {
  id: string;
  name: string;
  targetUrl: string;
  isActive: boolean;
  fieldExclusions: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  subscriptions: string[];
}

export interface DeliveryAttemptDto {
  id: string;
  webhookId: string;
  eventId: string;
  eventType: string;
  status: DeliveryStatus;
  httpStatusCode: number | null;
  responseBody: string | null;
  attemptCount: number;
  nextRetryAt: string | null;
  firstAttemptedAt: string | null;
  lastAttemptedAt: string | null;
  permanentlyFailedAt: string | null;
  createdAt: string;
}

export interface WebhookDeliverPayload {
  deliveryAttemptId: string;
  webhookId: string;
  eventType: string;
  eventId: string;
  data: Record<string, unknown>;
}

export interface IntegrationDeliverPayload {
  connectorId: string;
  connectorType: string;
  eventType: string;
  data: Record<string, unknown>;
}

export interface InboundEventHandler {
  handle(channelId: string, payload: Record<string, unknown>): Promise<void>;
}

export interface IntegrationAdapterConfig {
  connectorId: string;
  connectorType: ConnectorType;
  config: Record<string, unknown>;
  subscribedEvents: string[];
}

export interface DeliveryResult {
  statusCode: number;
  body: string;
  latencyMs: number;
}
