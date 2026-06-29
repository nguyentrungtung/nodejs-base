import { Request, Response, NextFunction } from 'express';
import * as notifService from './notification.service';
import { success } from '@common/utils/response.util';
import { parsePaginationQuery } from '@common/utils/pagination.util';
import { requireUser } from '@common/utils/request.util';
import { sseManager } from './sse-manager';

export async function listNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const pagination = parsePaginationQuery(req);
    const result = await notifService.listNotifications(requireUser(req).sub, pagination);
    res.json(success(result.items, { pagination: result }));
  } catch (e) {
    next(e);
  }
}

export async function markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await notifService.markRead(req.params['id']!, requireUser(req).sub);
    res.json(success({ message: 'Notification marked as read' }));
  } catch (e) {
    next(e);
  }
}

export async function markAllAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await notifService.markAllRead(requireUser(req).sub);
    res.json(success({ message: 'All notifications marked as read' }));
  } catch (e) {
    next(e);
  }
}

export async function getUnreadCount(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const count = await notifService.getUnreadCount(requireUser(req).sub);
    res.json(success({ count }));
  } catch (e) {
    next(e);
  }
}

export function streamNotifications(req: Request, res: Response): void {
  const userId = requireUser(req).sub;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering
  res.flushHeaders();

  sseManager.connect(userId, res);

  // Heartbeat every 25s to keep the connection alive through proxies
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseManager.disconnect(userId, res);
  });
}
