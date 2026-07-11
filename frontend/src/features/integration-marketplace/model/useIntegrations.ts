import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ConnectIntegrationDto } from '@entities/integration';
import {
  listIntegrations,
  getIntegration,
  connectIntegration,
  disconnectIntegration,
  testIntegrationConnection,
} from '@entities/integration/api/integration.api';

export const INTEGRATION_LIST_KEY = ['integrations'] as const;
export const INTEGRATION_KEY = (id: string) => ['integrations', id] as const;

export function useIntegrationList() {
  return useQuery({ queryKey: INTEGRATION_LIST_KEY, queryFn: listIntegrations });
}

export function useIntegrationDetail(id: string) {
  return useQuery({ queryKey: INTEGRATION_KEY(id), queryFn: () => getIntegration(id), enabled: !!id });
}

export function useConnectIntegration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: ConnectIntegrationDto) => connectIntegration(dto),
    onSuccess: () => {
      toast.success('Integration connected');
      qc.invalidateQueries({ queryKey: INTEGRATION_LIST_KEY });
    },
    onError: () => toast.error('Failed to connect integration'),
  });
}

export function useDisconnectIntegration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => disconnectIntegration(id),
    onSuccess: () => {
      toast.success('Integration disconnected');
      qc.invalidateQueries({ queryKey: INTEGRATION_LIST_KEY });
    },
    onError: () => toast.error('Failed to disconnect integration'),
  });
}

export function useTestConnection() {
  return useMutation({
    mutationFn: (id: string) => testIntegrationConnection(id),
    onSuccess: (result) => toast.success(`Connection OK (${result.latencyMs}ms)`),
    onError: () => toast.error('Connection test failed'),
  });
}
