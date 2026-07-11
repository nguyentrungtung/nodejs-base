/**
 * channel.service.ts
 * Business logic for inbound webhook channel management.
 */
import crypto from 'node:crypto';
import { channelRepository } from './channel.repository';
import { ConflictException } from '@common/exception/conflict.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import type { CreateChannelDto, UpdateChannelDto, ListLogsQueryDto } from './channel.schema';

function buildEndpointUrl(slug: string): string {
  return `/api/v1/webhooks/inbound/${slug}`;
}

export const channelService = {
  async createChannel(dto: CreateChannelDto, userId: string) {
    const existing = await channelRepository.findBySlugOrNull(dto.slug);
    if (existing) {
      throw new ConflictException('Slug already taken', { code: ErrorCode.WEBHOOK_CHANNEL_SLUG_TAKEN });
    }

    const signingSecret = crypto.randomBytes(32).toString('hex');

    const channel = await channelRepository.create({
      name: dto.name,
      slug: dto.slug,
      signingSecret,
      rateLimit: dto.rateLimit,
      ipAllowlist: dto.ipAllowlist,
      createdBy: userId,
      updatedBy: userId,
    });

    return {
      ...channel,
      signingSecret, // returned once on creation only
      endpointUrl: buildEndpointUrl(channel.slug),
    };
  },

  async updateChannel(id: string, dto: UpdateChannelDto, userId: string) {
    await channelRepository.findById(id);
    const channel = await channelRepository.update(id, {
      name: dto.name,
      rateLimit: dto.rateLimit,
      ipAllowlist: dto.ipAllowlist,
      isActive: dto.isActive,
      updatedBy: userId,
    });
    const { signingSecret: _secret, ...safeChannel } = channel;
    return { ...safeChannel, endpointUrl: buildEndpointUrl(channel.slug) };
  },

  async deleteChannel(id: string) {
    await channelRepository.findById(id);
    await channelRepository.softDelete(id);
  },

  async rotateSecret(id: string, userId: string) {
    const channel = await channelRepository.findById(id);
    const newSecret = crypto.randomBytes(32).toString('hex');
    await channelRepository.rotateSecret(id, newSecret, userId);
    return {
      signingSecret: newSecret,
      endpointUrl: buildEndpointUrl(channel.slug),
    };
  },

  async listChannels() {
    const channels = await channelRepository.findAll();
    return channels.map((c) => {
      const { signingSecret: _secret, ...safeChannel } = c;
      return { ...safeChannel, endpointUrl: buildEndpointUrl(c.slug) };
    });
  },

  async getChannelById(id: string) {
    const channel = await channelRepository.findById(id);
    const { signingSecret: _secret, ...safeChannel } = channel;
    return { ...safeChannel, endpointUrl: buildEndpointUrl(channel.slug) };
  },

  async listLogs(channelId: string, query: ListLogsQueryDto) {
    await channelRepository.findById(channelId);
    return channelRepository.listInboundLogs(channelId, {
      status: query.status,
      limit: query.limit,
      offset: query.offset,
    });
  },
};
