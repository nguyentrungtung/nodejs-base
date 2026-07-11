import { Request, Response, NextFunction } from 'express';
import { integrationService } from './integration.service';
import { ConnectIntegrationSchema, UpdateIntegrationSchema } from './integration.schema';
import { success } from '@common/utils/response.util';
import type { JwtPayload } from '@common/utils/jwt.util';

export const integrationController = {
  async list(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const connectors = await integrationService.listConnectors();
      res.json(success(connectors));
    } catch (e) {
      next(e);
    }
  },

  async connect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = ConnectIntegrationSchema.parse(req.body);
      const userId = (req.user as JwtPayload).sub;
      const result = await integrationService.connect(dto, userId);
      res.status(201).json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const connector = await integrationService.getConnectorById(req.params['id']!);
      res.json(success(connector));
    } catch (e) {
      next(e);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = UpdateIntegrationSchema.parse(req.body);
      const userId = (req.user as JwtPayload).sub;
      const result = await integrationService.updateConnector(req.params['id']!, dto, userId);
      res.json(success(result));
    } catch (e) {
      next(e);
    }
  },

  async disconnect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req.user as JwtPayload).sub;
      await integrationService.disconnect(req.params['id']!, userId);
      res.json(success({ disconnected: true }));
    } catch (e) {
      next(e);
    }
  },

  async testConnection(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await integrationService.testConnection(req.params['id']!);
      res.json(success(result));
    } catch (e) {
      next(e);
    }
  },
};
