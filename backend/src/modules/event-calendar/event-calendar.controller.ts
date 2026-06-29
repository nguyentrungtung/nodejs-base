import { Request, Response, NextFunction } from 'express';
import { success } from '@common/utils/response.util';
import { requireUser } from '@common/utils/request.util';
import * as service from './event-calendar.service';
import { CreateEventDto, UpdateEventDto, UpdateNotificationSettingDto } from './event-calendar.types';

// ── Events ────────────────────────────────────────────────────────────────────

export async function listEvents(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const month = req.query['month'] as string;
    const result = await service.listEventsByMonth(userId, month);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function getEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const result = await service.getEvent(req.params['id']!, userId);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function createEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const dto = req.body as CreateEventDto;
    const result = await service.createEvent(userId, dto);
    res.status(201).json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function updateEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const dto = req.body as UpdateEventDto;
    const result = await service.updateEvent(req.params['id']!, userId, dto);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function deleteEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    await service.deleteEvent(req.params['id']!, userId);
    res.status(204).send();
  } catch (e) {
    next(e);
  }
}

// ── Notifications ─────────────────────────────────────────────────────────────

export async function listNotifications(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const result = await service.getPendingNotifications(userId);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function dismissNotification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    await service.dismissNotification(req.params['id']!, userId);
    res.json(success({ message: 'Notification dismissed' }));
  } catch (e) {
    next(e);
  }
}

// ── Notification Settings ─────────────────────────────────────────────────────

export async function getNotificationSettings(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const result = await service.getNotificationSettings(userId);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function updateNotificationSettings(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUser(req).sub;
    const dto = req.body as UpdateNotificationSettingDto;
    const result = await service.updateNotificationSettings(userId, dto);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}
