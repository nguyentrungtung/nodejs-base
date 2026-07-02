import { Request, Response, NextFunction } from 'express';
import { webhookService } from './webhook.service';
import {
  CreateWebhookEndpointSchema,
  UpdateWebhookEndpointSchema,
  ListDeliveriesQuerySchema,
} from './webhook.schema';
import { success } from '@common/utils/response.util';
import type { JwtPayload } from '@common/utils/jwt.util';

export const webhookController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const endpoints = await webhookService.listEndpoints();
      res.json(success(endpoints));
    } catch (e) {
      next(e);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = CreateWebhookEndpointSchema.parse(req.body);
      const userId = (req.user as JwtPayload).sub;
      const result = await webhookService.createEndpoint(dto, userId);
      res.status(201).json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const endpoint = await webhookService.getEndpointById(req.params['id']!);
      res.json(success(endpoint));
    } catch (e) {
      next(e);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = UpdateWebhookEndpointSchema.parse(req.body);
      const userId = (req.user as JwtPayload).sub;
      const result = await webhookService.updateEndpoint(req.params['id']!, dto, userId);
      res.json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await webhookService.deleteEndpoint(req.params['id']!);
      res.status(204).send();
    } catch (e) {
      next(e);
    }
  },

  async listDeliveries(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = ListDeliveriesQuerySchema.parse(req.query);
      const result = await webhookService.listDeliveries(req.params['id']!, query);
      res.json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async resendDelivery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await webhookService.resendDelivery(req.params['id']!, req.params['deliveryId']!);
      res.json(success({ message: 'Delivery re-queued' }));
    } catch (e) {
      next(e);
    }
  },
};
