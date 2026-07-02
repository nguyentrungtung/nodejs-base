import { Router } from 'express';
import * as lUwebhookController from './webhook.controller';

export const lUwebhookRouter = Router();

lUwebhookRouter.get('/:id', lUwebhookController.getUwebhook);
