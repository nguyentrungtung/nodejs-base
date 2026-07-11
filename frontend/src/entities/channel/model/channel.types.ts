export type InboundLogStatus = 'success' | 'rejected' | 'error' | 'duplicate' | 'unhandled';

export interface WebhookInboundChannel {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  rateLimit: number;
  ipAllowlist: string[] | null;
  endpointUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface InboundLog {
  id: string;
  channelId: string;
  sourceIp: string;
  eventType: string;
  signatureValid: boolean;
  processingStatus: InboundLogStatus;
  processingError: string | null;
  payloadSize: number;
  payloadHash: string;
  receivedAt: string;
}

export interface InboundLogListResponse {
  items: InboundLog[];
  total: number;
  limit: number;
  offset: number;
}

export interface CreateChannelDto {
  name: string;
  slug: string;
  rateLimit?: number;
  ipAllowlist?: string[] | null;
}

export interface UpdateChannelDto {
  name?: string;
  rateLimit?: number;
  ipAllowlist?: string[] | null;
  isActive?: boolean;
}
