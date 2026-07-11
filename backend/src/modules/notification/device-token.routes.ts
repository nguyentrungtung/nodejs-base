import { Router } from 'express';
import { authMiddleware } from '@common/middleware/auth.middleware';
import * as deviceTokenController from './device-token.controller';

export const deviceTokenRouter = Router();

deviceTokenRouter.get('/', authMiddleware, deviceTokenController.listTokens);
deviceTokenRouter.post('/', authMiddleware, deviceTokenController.registerToken);
deviceTokenRouter.delete('/:token', authMiddleware, deviceTokenController.deregisterToken);
