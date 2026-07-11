import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { CreateWebhookEndpointDto, UpdateWebhookEndpointDto } from '@entities/webhook';
import {
  listWebhooks,
  getWebhook,
  createWebhook,
  updateWebhook,
  deleteWebhook,
  listDeliveries,
  resendDelivery,
  listWebhookEvents,
} from '@entities/webhook/api/webhook.api';
import type { DeliveryStatus } from '@entities/webhook';

export const WEBHOOK_LIST_KEY = ['webhooks'] as const;
export const WEBHOOK_KEY = (id: string) => ['webhooks', id] as const;
export const DELIVERY_LOG_KEY = (id: string, status?: string) => ['webhooks', id, 'deliveries', status] as const;
export const WEBHOOK_EVENTS_KEY = ['webhook-events'] as const;

export function useWebhookList() {
  return useQuery({ queryKey: WEBHOOK_LIST_KEY, queryFn: listWebhooks });
}

export function useWebhookDetail(id: string) {
  return useQuery({ queryKey: WEBHOOK_KEY(id), queryFn: () => getWebhook(id), enabled: !!id });
}

export function useDeliveryLog(webhookId: string, status?: DeliveryStatus) {
  const hasActiveDeliveries = (data: Awaited<ReturnType<typeof listDeliveries>>) =>
    data.items.some((d) => d.status === 'pending' || d.status === 'retrying');

  return useQuery({
    queryKey: DELIVERY_LOG_KEY(webhookId, status),
    queryFn: () => listDeliveries(webhookId, { status, limit: 50 }),
    enabled: !!webhookId,
    refetchInterval: (query) => {
      const data = query.state.data;
      return data && hasActiveDeliveries(data) ? 5_000 : false;
    },
  });
}

export function useWebhookEvents() {
  return useQuery({ queryKey: WEBHOOK_EVENTS_KEY, queryFn: listWebhookEvents });
}

export function useCreateWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateWebhookEndpointDto) => createWebhook(dto),
    onSuccess: () => {
      toast.success('Webhook endpoint created');
      qc.invalidateQueries({ queryKey: WEBHOOK_LIST_KEY });
    },
    onError: () => toast.error('Failed to create webhook'),
  });
}

export function useUpdateWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateWebhookEndpointDto }) => updateWebhook(id, dto),
    onSuccess: (_data, { id }) => {
      toast.success('Webhook updated');
      qc.invalidateQueries({ queryKey: WEBHOOK_KEY(id) });
      qc.invalidateQueries({ queryKey: WEBHOOK_LIST_KEY });
    },
    onError: () => toast.error('Failed to update webhook'),
  });
}

export function useDeleteWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteWebhook(id),
    onSuccess: () => {
      toast.success('Webhook deleted');
      qc.invalidateQueries({ queryKey: WEBHOOK_LIST_KEY });
    },
    onError: () => toast.error('Failed to delete webhook'),
  });
}

export function useResendDelivery(webhookId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (deliveryId: string) => resendDelivery(webhookId, deliveryId),
    onSuccess: () => {
      toast.success('Delivery re-queued');
      qc.invalidateQueries({ queryKey: ['webhooks', webhookId, 'deliveries'] });
    },
    onError: () => toast.error('Failed to resend delivery'),
  });
}
