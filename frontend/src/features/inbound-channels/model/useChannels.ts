import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { CreateChannelDto, UpdateChannelDto } from '@entities/channel';
import {
  listChannels,
  getChannel,
  createChannel,
  updateChannel,
  deleteChannel,
  rotateChannelSecret,
  listInboundLogs,
} from '@entities/channel/api/channel.api';

export const CHANNEL_LIST_KEY = ['channels'] as const;
export const CHANNEL_KEY = (id: string) => ['channels', id] as const;
export const CHANNEL_LOGS_KEY = (id: string, status?: string) => ['channels', id, 'logs', status] as const;

export function useChannelList() {
  return useQuery({ queryKey: CHANNEL_LIST_KEY, queryFn: listChannels });
}

export function useChannelDetail(id: string) {
  return useQuery({ queryKey: CHANNEL_KEY(id), queryFn: () => getChannel(id), enabled: !!id });
}

export function useInboundLogs(channelId: string, status?: string) {
  return useQuery({
    queryKey: CHANNEL_LOGS_KEY(channelId, status),
    queryFn: () => listInboundLogs(channelId, { status, limit: 50 }),
    enabled: !!channelId,
  });
}

export function useCreateChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateChannelDto) => createChannel(dto),
    onSuccess: () => {
      toast.success('Inbound channel created');
      qc.invalidateQueries({ queryKey: CHANNEL_LIST_KEY });
    },
    onError: () => toast.error('Failed to create channel'),
  });
}

export function useUpdateChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateChannelDto }) => updateChannel(id, dto),
    onSuccess: (_data, { id }) => {
      toast.success('Channel updated');
      qc.invalidateQueries({ queryKey: CHANNEL_KEY(id) });
      qc.invalidateQueries({ queryKey: CHANNEL_LIST_KEY });
    },
    onError: () => toast.error('Failed to update channel'),
  });
}

export function useDeleteChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteChannel(id),
    onSuccess: () => {
      toast.success('Channel deleted');
      qc.invalidateQueries({ queryKey: CHANNEL_LIST_KEY });
    },
    onError: () => toast.error('Failed to delete channel'),
  });
}

export function useRotateSecret() {
  return useMutation({
    mutationFn: (id: string) => rotateChannelSecret(id),
    onSuccess: () => toast.success('Secret rotated — copy the new secret now'),
    onError: () => toast.error('Failed to rotate secret'),
  });
}
