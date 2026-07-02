import { Request, Response } from 'express';
import * as lUwebhookService from './webhook.service';
import { success } from '@common/utils/response.util';

export async function getUwebhook(req: Request, res: Response) {
  const result = await lUwebhookService.getUwebhookById(req.params.id);
  res.json(success(result));
}
