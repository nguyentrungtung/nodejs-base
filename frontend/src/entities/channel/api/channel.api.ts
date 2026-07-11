import { apiClient } from '@shared/api/client';
import type {
  WebhookInboundChannel,
  InboundLogListResponse,
  CreateChannelDto,
  UpdateChannelDto,
} from '../model/channel.types';

type ApiResponse<T> = { success: boolean; data: T };

export async function listChannels(): Promise<WebhookInboundChannel[]> {
  const { data } = await apiClient.get<ApiResponse<WebhookInboundChannel[]>>('/api/v1/webhook-channels');
  return data.data;
}

export async function getChannel(id: string): Promise<WebhookInboundChannel> {
  const { data } = await apiClient.get<ApiResponse<WebhookInboundChannel>>(`/api/v1/webhook-channels/${id}`);
  return data.data;
}

export async function createChannel(dto: CreateChannelDto): Promise<WebhookInboundChannel & { signingSecret: string }> {
  const { data } = await apiClient.post<ApiResponse<WebhookInboundChannel & { signingSecret: string }>>('/api/v1/webhook-channels', dto);
  return data.data;
}

export async function updateChannel(id: string, dto: UpdateChannelDto): Promise<WebhookInboundChannel> {
  const { data } = await apiClient.patch<ApiResponse<WebhookInboundChannel>>(`/api/v1/webhook-channels/${id}`, dto);
  return data.data;
}

export async function deleteChannel(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/webhook-channels/${id}`);
}

export async function rotateChannelSecret(id: string): Promise<{ signingSecret: string; endpointUrl: string }> {
  const { data } = await apiClient.post<ApiResponse<{ signingSecret: string; endpointUrl: string }>>(
    `/api/v1/webhook-channels/${id}/rotate-secret`,
  );
  return data.data;
}

export async function listInboundLogs(channelId: string, params?: { status?: string; limit?: number; offset?: number }): Promise<InboundLogListResponse> {
  const { data } = await apiClient.get<ApiResponse<InboundLogListResponse>>(
    `/api/v1/webhook-channels/${channelId}/logs`,
    { params },
  );
  return data.data;
}
