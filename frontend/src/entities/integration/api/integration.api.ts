import { apiClient } from '@shared/api/client';
import type { IntegrationConnector, ConnectIntegrationDto, TestConnectionResult } from '../model/integration.types';

type ApiResponse<T> = { success: boolean; data: T };

export async function listIntegrations(): Promise<IntegrationConnector[]> {
  const { data } = await apiClient.get<ApiResponse<IntegrationConnector[]>>('/api/v1/integrations');
  return data.data;
}

export async function getIntegration(id: string): Promise<IntegrationConnector> {
  const { data } = await apiClient.get<ApiResponse<IntegrationConnector>>(`/api/v1/integrations/${id}`);
  return data.data;
}

export async function connectIntegration(dto: ConnectIntegrationDto): Promise<IntegrationConnector> {
  const { data } = await apiClient.post<ApiResponse<IntegrationConnector>>('/api/v1/integrations', dto);
  return data.data;
}

export async function disconnectIntegration(id: string): Promise<void> {
  await apiClient.post(`/api/v1/integrations/${id}/disconnect`);
}

export async function testIntegrationConnection(id: string): Promise<TestConnectionResult> {
  const { data } = await apiClient.post<ApiResponse<TestConnectionResult>>(`/api/v1/integrations/${id}/test`);
  return data.data;
}
