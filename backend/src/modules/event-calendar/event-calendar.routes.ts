import { Router } from 'express';
import * as lUeventUcalendarController from './event-calendar.controller';

export const lUeventUcalendarRouter = Router();

lUeventUcalendarRouter.get('/:id', lUeventUcalendarController.getUeventUcalendar);
