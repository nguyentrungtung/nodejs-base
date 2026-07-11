export type DeliveryStatus = 'pending' | 'success' | 'retrying' | 'permanently_failed';

export interface WebhookSubscription {
  id: string;
  eventType: string;
  eventVersion: number;
  createdAt: string;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  targetUrl: string;
  isActive: boolean;
  fieldExclusions: string[];
  subscriptions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryAttempt {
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
  payloadSnapshot: Record<string, unknown>;
  createdAt: string;
}

export interface DeliveryListResponse {
  items: DeliveryAttempt[];
  total: number;
  limit: number;
  offset: number;
}

export interface WebhookEventCatalog {
  eventType: string;
  version: number;
  description: string;
  samplePayload: Record<string, unknown>;
}

export interface CreateWebhookEndpointDto {
  name: string;
  targetUrl: string;
  eventTypes: string[];
  fieldExclusions?: string[];
}

export interface UpdateWebhookEndpointDto {
  name?: string;
  targetUrl?: string;
  isActive?: boolean;
  eventTypes?: string[];
  fieldExclusions?: string[];
}
