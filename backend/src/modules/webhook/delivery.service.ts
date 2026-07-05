/**
 * delivery.service.ts
 * Business logic for webhook delivery: envelope building, field exclusions, HMAC signing.
 */
import crypto from 'node:crypto';
import { sendWebhookRequest } from './webhook-http.adapter';
import type { DeliveryResult } from './webhook.types';
import { logger } from '@common/logger/logger';

// ─── Envelope ────────────────────────────────────────────────────────────────

/** Strip dot-notation paths from a data object (deep clone first). */
export function applyFieldExclusions(
  obj: Record<string, unknown>,
  paths: string[],
): Record<string, unknown> {
  const result = JSON.parse(JSON.stringify(obj)) as Record<string, unknown>;
  for (const path of paths) {
    const parts = path.split('.');
    let cur: Record<string, unknown> = result;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i]!;
      if (cur[key] === null || typeof cur[key] !== 'object') break;
      cur = cur[key] as Record<string, unknown>;
    }
    delete cur[parts[parts.length - 1]!];
  }
  return result;
}

/** Build the versioned payload envelope. eventId is the stable ID originated at dispatch time — same in DB log and in consumer payload for dedup. */
export function buildEnvelope(
  eventType: string,
  version: number,
  data: Record<string, unknown>,
  exclusions: string[],
  eventId: string,
): Record<string, unknown> {
  const cleaned = applyFieldExclusions(data, exclusions);
  return {
    event: eventType,
    version,
    id: eventId,
    timestamp: new Date().toISOString(),
    data: cleaned,
  };
}

// ─── Delivery ─────────────────────────────────────────────────────────────────

/**
 * Build envelope, compute HMAC-SHA256 signature, and dispatch HTTP request.
 *
 * The signingSecret stored in DB is the plaintext secret (returned once on
 * endpoint creation). The receiver verifies using the same value.
 */
export async function deliverWebhook(params: {
  webhookId: string;
  targetUrl: string;
  /** Plaintext signing secret stored in DB */
  signingSecret: string;
  eventType: string;
  eventVersion: number;
  /** Stable event ID from dispatch — stored in DB log and sent in payload for consumer dedup */
  eventId: string;
  data: Record<string, unknown>;
  fieldExclusions: string[];
}): Promise<DeliveryResult> {
  const envelope = buildEnvelope(
    params.eventType,
    params.eventVersion,
    params.data,
    params.fieldExclusions,
    params.eventId,
  );

  const payloadJson = JSON.stringify(envelope);
  const sig = crypto
    .createHmac('sha256', params.signingSecret)
    .update(payloadJson)
    .digest('hex');
  const signature = `sha256=${sig}`;

  const result = await sendWebhookRequest(
    params.webhookId,
    params.targetUrl,
    envelope,
    signature,
  );

  logger.info(
    {
      webhookId: params.webhookId,
      eventType: params.eventType,
      statusCode: result.statusCode,
      latencyMs: result.latencyMs,
    },
    'webhook.deliver.attempt',
  );

  return result;
}
