import { Router } from 'express';
import { healthCheck } from './health.controller';

/**
 * @openapi
 * /api/v1/health:
 *   get:
 *     tags: [Health]
 *     summary: Health check
 *     description: Returns the health status of the application, database, and cache
 *     security: []
 *     responses:
 *       200:
 *         description: Application is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       enum: [ok, degraded]
 *                     database:
 *                       type: string
 *                     cache:
 *                       type: string
 *                     uptime:
 *                       type: number
 */
export const healthRouter = Router();
healthRouter.get('/health', healthCheck);
