import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as deviceTokenRepo from './device-token.repository';
import { requireUser } from '@common/utils/request.util';
import { success } from '@common/utils/response.util';
import { UnprocessableException } from '@common/exception';

const registerTokenSchema = z.object({
  token: z.string().min(1).max(512),
  platform: z.enum(['ios', 'android', 'web']),
  deviceId: z.string().max(255).optional(),
});

export async function listTokens(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const tokens = await deviceTokenRepo.findTokensByUserId(userId);
    res.json(success(tokens));
  } catch (err) {
    next(err);
  }
}

export async function registerToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const parsed = registerTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new UnprocessableException('Invalid token payload', parsed.error.flatten().fieldErrors);
    }
    const { token, platform, deviceId } = parsed.data;
    const record = await deviceTokenRepo.upsertToken(userId, token, platform, deviceId);
    res.status(201).json(success(record));
  } catch (err) {
    next(err);
  }
}

export async function deregisterToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const { token } = req.params as { token: string };
    await deviceTokenRepo.deleteByUserIdAndToken(userId, decodeURIComponent(token));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
