import { Request, Response, NextFunction } from 'express';
import { channelService } from './channel.service';
import {
  CreateChannelSchema,
  UpdateChannelSchema,
  ListLogsQuerySchema,
} from './channel.schema';
import { success } from '@common/utils/response.util';
import type { JwtPayload } from '@common/utils/jwt.util';

export const channelController = {
  async list(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const channels = await channelService.listChannels();
      res.json(success(channels));
    } catch (e) {
      next(e);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = CreateChannelSchema.parse(req.body);
      const userId = (req.user as JwtPayload).sub;
      const result = await channelService.createChannel(dto, userId);
      res.status(201).json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const channel = await channelService.getChannelById(req.params['id']!);
      res.json(success(channel));
    } catch (e) {
      next(e);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = UpdateChannelSchema.parse(req.body);
      const userId = (req.user as JwtPayload).sub;
      const result = await channelService.updateChannel(req.params['id']!, dto, userId);
      res.json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await channelService.deleteChannel(req.params['id']!);
      res.status(204).send();
    } catch (e) {
      next(e);
    }
  },

  async rotateSecret(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req.user as JwtPayload).sub;
      const result = await channelService.rotateSecret(req.params['id']!, userId);
      res.json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async listLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = ListLogsQuerySchema.parse(req.query);
      const result = await channelService.listLogs(req.params['id']!, query);
      res.json(success(result));
    } catch (e) {
      next(e);
    }
  },
};
