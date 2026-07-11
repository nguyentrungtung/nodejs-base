import { apiClient } from '@shared/api/client';
import type {
  WebhookEndpoint,
  DeliveryListResponse,
  WebhookEventCatalog,
  CreateWebhookEndpointDto,
  UpdateWebhookEndpointDto,
} from '../model/webhook.types';

type ApiResponse<T> = { success: boolean; data: T };

export async function listWebhooks(): Promise<WebhookEndpoint[]> {
  const { data } = await apiClient.get<ApiResponse<WebhookEndpoint[]>>('/api/v1/webhooks');
  return data.data;
}

export async function getWebhook(id: string): Promise<WebhookEndpoint> {
  const { data } = await apiClient.get<ApiResponse<WebhookEndpoint>>(`/api/v1/webhooks/${id}`);
  return data.data;
}

export async function createWebhook(dto: CreateWebhookEndpointDto): Promise<WebhookEndpoint & { signingSecret: string }> {
  const { data } = await apiClient.post<ApiResponse<WebhookEndpoint & { signingSecret: string }>>('/api/v1/webhooks', dto);
  return data.data;
}

export async function updateWebhook(id: string, dto: UpdateWebhookEndpointDto): Promise<WebhookEndpoint> {
  const { data } = await apiClient.patch<ApiResponse<WebhookEndpoint>>(`/api/v1/webhooks/${id}`, dto);
  return data.data;
}

export async function deleteWebhook(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/webhooks/${id}`);
}

export async function listDeliveries(
  webhookId: string,
  params?: { status?: string; limit?: number; offset?: number },
): Promise<DeliveryListResponse> {
  const { data } = await apiClient.get<ApiResponse<DeliveryListResponse>>(
    `/api/v1/webhooks/${webhookId}/deliveries`,
    { params },
  );
  return data.data;
}

export async function resendDelivery(webhookId: string, deliveryId: string): Promise<void> {
  await apiClient.post(`/api/v1/webhooks/${webhookId}/deliveries/${deliveryId}/resend`);
}

export async function listWebhookEvents(): Promise<WebhookEventCatalog[]> {
  const { data } = await apiClient.get<ApiResponse<WebhookEventCatalog[]>>('/api/v1/webhook-events');
  return data.data;
}
