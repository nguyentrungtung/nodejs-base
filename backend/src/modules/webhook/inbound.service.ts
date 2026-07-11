/**
 * inbound.service.ts
 * Signature validation, rate limiting, IP allowlist, duplicate detection, and event routing.
 */
import crypto from 'node:crypto';
import { channelRepository } from './channel.repository';
import { redis } from '@common/cache/redis';
import { logger } from '@common/logger/logger';
import { HttpException } from '@common/exception/http.exception';
import { NotFoundException } from '@common/exception/not-found.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import type { InboundEventHandler } from './webhook.types';

const MAX_PAYLOAD_BYTES = 1 * 1024 * 1024; // 1 MB
const DUPLICATE_WINDOW_MINUTES = 5;

// ─── IP allowlist helpers ─────────────────────────────────────────────────────

/**
 * Convert an IPv4 CIDR block to its network address and mask.
 * Returns null if the input is not valid IPv4 CIDR.
 */
function parseCidr(cidr: string): { networkInt: number; maskInt: number } | null {
  const [ipPart, prefixStr] = cidr.split('/');
  if (!ipPart || !prefixStr) return null;
  const prefix = parseInt(prefixStr, 10);
  if (isNaN(prefix) || prefix < 0 || prefix > 32) return null;

  const parts = ipPart.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) return null;

  const networkInt =
    ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0;
  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return { networkInt: networkInt & maskInt, maskInt };
}

function parseIpv4(ip: string): number | null {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) return null;
  return ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0;
}

function isIpAllowed(sourceIp: string, allowlist: string[]): boolean {
  // Strip IPv6-mapped IPv4 prefix (::ffff:1.2.3.4)
  const cleanIp = sourceIp.startsWith('::ffff:') ? sourceIp.slice(7) : sourceIp;

  const ipInt = parseIpv4(cleanIp);
  if (ipInt === null) {
    // IPv6 or unparseable — exact match only
    return allowlist.some((entry) => entry === sourceIp || entry === cleanIp);
  }

  for (const entry of allowlist) {
    if (entry.includes('/')) {
      const cidr = parseCidr(entry);
      if (cidr && (ipInt & cidr.maskInt) === cidr.networkInt) return true;
    } else if (entry === cleanIp || entry === sourceIp) {
      return true;
    }
  }
  return false;
}

// ─── Inbound handler registry ─────────────────────────────────────────────────

const handlerRegistry = new Map<string, InboundEventHandler>();

handlerRegistry.set('payment.completed', {
  async handle(channelId, payload) {
    logger.info({ channelId, payload }, 'inbound.handler.payment.completed — stub: mark order paid');
    // TODO: integrate with order module when available
  },
});

handlerRegistry.set('inventory.updated', {
  async handle(channelId, payload) {
    logger.info({ channelId, payload }, 'inbound.handler.inventory.updated — stub');
  },
});

// ─── Core service ─────────────────────────────────────────────────────────────

export interface ValidationResult {
  channelId: string;
  slug: string;
  eventType: string;
  isDuplicate: boolean;
}

export const inboundService = {
  async validateRequest(
    slug: string,
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer,
    sourceIp: string,
  ): Promise<ValidationResult> {
    // 1. Lookup channel
    const channel = await channelRepository.findBySlug(slug);

    if (!channel.isActive) {
      throw new NotFoundException('Inbound channel not found', { code: ErrorCode.WEBHOOK_CHANNEL_NOT_FOUND });
    }

    // 2. Payload size check
    if (rawBody.length > MAX_PAYLOAD_BYTES) {
      throw new HttpException(413, ErrorCode.WEBHOOK_PAYLOAD_TOO_LARGE, 'Payload exceeds 1 MB limit');
    }

    // 3. Signature validation
    const sigHeader = (headers['x-webhook-signature'] as string | undefined) ?? '';
    const expectedSig = 'sha256=' + crypto
      .createHmac('sha256', channel.signingSecret)
      .update(rawBody)
      .digest('hex');

    const sigHeaderBuf = Buffer.from(sigHeader);
    const expectedSigBuf = Buffer.from(expectedSig);
    // timingSafeEqual requires identical lengths; different lengths → definitely not equal
    const sigValid =
      sigHeader.length > 0 &&
      sigHeaderBuf.length === expectedSigBuf.length &&
      crypto.timingSafeEqual(sigHeaderBuf, expectedSigBuf);

    if (!sigValid) {
      // Log the rejected attempt before throwing
      const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
      const eventType = (headers['x-webhook-event'] as string | undefined) ?? 'unknown';
      await channelRepository.createInboundLog({
        channelId: channel.id,
        sourceIp,
        eventType,
        signatureValid: false,
        processingStatus: 'rejected',
        processingError: 'Invalid HMAC signature',
        payloadSize: rawBody.length,
        payloadHash,
      });
      throw new HttpException(401, ErrorCode.WEBHOOK_SIGNATURE_INVALID, 'Invalid webhook signature');
    }

    // 4. Rate limit (Redis INCR per channel per minute)
    const minuteEpoch = Math.floor(Date.now() / 60_000);
    const rateKey = `webhook:ratelimit:${channel.id}:${minuteEpoch}`;
    const currentCount = await redis.incr(rateKey);
    if (currentCount === 1) {
      await redis.expire(rateKey, 60);
    }
    if (currentCount > channel.rateLimit) {
      throw new HttpException(429, ErrorCode.WEBHOOK_RATE_LIMIT_EXCEEDED, 'Rate limit exceeded');
    }

    // 5. IP allowlist
    const ipAllowlist = Array.isArray(channel.ipAllowlist)
      ? (channel.ipAllowlist as string[])
      : null;

    if (ipAllowlist !== null && ipAllowlist.length > 0) {
      if (!isIpAllowed(sourceIp, ipAllowlist)) {
        throw new HttpException(403, ErrorCode.WEBHOOK_IP_BLOCKED, 'Source IP not in allowlist');
      }
    }

    // 6. Duplicate detection
    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
    const eventType = (headers['x-webhook-event'] as string | undefined) ?? 'unknown';
    const duplicate = await channelRepository.findDuplicateLog(
      channel.id,
      payloadHash,
      DUPLICATE_WINDOW_MINUTES,
    );

    return {
      channelId: channel.id,
      slug: channel.slug,
      eventType,
      isDuplicate: duplicate !== null,
    };
  },

  async processEvent(
    channelId: string,
    eventType: string,
    rawBody: Buffer,
    sourceIp: string,
    isDuplicate: boolean,
  ): Promise<void> {
    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
    let payload: Record<string, unknown> = {};

    try {
      payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    } catch {
      // Non-JSON body — still log it
    }

    if (isDuplicate) {
      await channelRepository.createInboundLog({
        channelId,
        sourceIp,
        eventType,
        signatureValid: true,
        processingStatus: 'duplicate',
        payloadSize: rawBody.length,
        payloadHash,
      });
      logger.info({ channelId, eventType, payloadHash }, 'inbound.process.duplicate — skipped');
      return;
    }

    const handler = handlerRegistry.get(eventType);
    let processingStatus = 'unhandled';
    let processingError: string | undefined;

    if (handler) {
      try {
        await handler.handle(channelId, payload);
        processingStatus = 'success';
      } catch (err) {
        processingStatus = 'failed';
        processingError = err instanceof Error ? err.message : String(err);
        logger.error({ err, channelId, eventType }, 'inbound.process.handler.error');
      }
    } else {
      logger.info({ channelId, eventType }, 'inbound.process.unhandled — no registered handler');
    }

    await channelRepository.createInboundLog({
      channelId,
      sourceIp,
      eventType,
      signatureValid: true,
      processingStatus,
      processingError,
      payloadSize: rawBody.length,
      payloadHash,
    });
  },
};
