import { Request, Response } from 'express';
import * as lUeventUcalendarService from './event-calendar.service';
import { success } from '@common/utils/response.util';

export async function getUeventUcalendar(req: Request, res: Response) {
  const result = await lUeventUcalendarService.getUeventUcalendarById(req.params.id);
  res.json(success(result));
}
