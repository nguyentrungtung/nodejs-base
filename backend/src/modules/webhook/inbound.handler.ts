/**
 * inbound.handler.ts
 * Public Express handler for POST /api/v1/webhooks/inbound/:slug.
 * No authentication — validated by HMAC signature instead.
 *
 * Uses express.raw() as route-level middleware to receive the raw body buffer
 * so that HMAC signature verification is possible before JSON parsing.
 */
import express, { Request, Response, Router } from 'express';
import { inboundService } from './inbound.service';
import { success, fail } from '@common/utils/response.util';
import { logger } from '@common/logger/logger';
import { HttpException } from '@common/exception/http.exception';

export const inboundRouter = Router();

inboundRouter.post(
  '/inbound/:slug',
  // Route-specific raw body parser — captures raw bytes for HMAC before JSON parsing
  express.raw({ type: '*/*', limit: '1mb' }),
  async (req: Request, res: Response): Promise<void> => {
    const slug = req.params['slug']!;
    const sourceIp = (req.ip ?? req.socket.remoteAddress ?? 'unknown').toString();
    const rawBody = req.body as Buffer;

    let validationResult: Awaited<ReturnType<typeof inboundService.validateRequest>> | null = null;

    try {
      validationResult = await inboundService.validateRequest(
        slug,
        req.headers as Record<string, string | string[] | undefined>,
        rawBody,
        sourceIp,
      );
    } catch (err) {
      if (err instanceof HttpException) {
        res.status(err.statusCode).json(
          fail(err.errorCode, err.message),
        );
        return;
      }
      // Unknown error — internal server error
      logger.error({ err, slug }, 'inbound.handler.validation.error');
      res.status(500).json(fail('INTERNAL_ERROR', 'Internal server error'));
      return;
    }

    // Acknowledge receipt immediately (within 3s) before processing
    res.json(success({ received: true }));

    // Decouple event processing from the HTTP response
    const { channelId, eventType, isDuplicate } = validationResult;
    setImmediate(() => {
      inboundService
        .processEvent(channelId, eventType, rawBody, sourceIp, isDuplicate)
        .catch((err: unknown) => {
          logger.error({ err, slug, channelId, eventType }, 'inbound.handler.process.error');
        });
    });
  },
);
