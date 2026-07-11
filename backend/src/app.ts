import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import passport from 'passport';
import cookieParser from 'cookie-parser';
import { config } from './config/env.config';
import { swaggerDefinition } from './config/swagger.config';
import { logger } from './common/logger/logger';
import { correlationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { errorHandler } from './common/middleware/error-handler.middleware';
import { authenticatedRateLimit } from './common/middleware/rate-limit.middleware';
import { i18nMiddleware } from './modules/i18n/i18n.middleware';

function safeRegister(
  app: Express,
  path: string,
  routerFile: string,
  routerName: string
): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require(routerFile);
    const router = mod[routerName];
    if (router) {
      app.use(path, router);
    }
  } catch {
    // Module not yet implemented — skip registration
  }
}

export function createApp(): Express {
  const app = express();

  // Trust proxy (for rate limiting behind Nginx/load balancer)
  app.set('trust proxy', 1);

  // Security
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // CORS
  app.use(
    cors({
      origin: config.cors.origins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-ID'],
    })
  );

  // Cookie parser (required for signed oauth_state cookie)
  app.use(cookieParser(config.oauth.stateSecret));

  // Passport (OAuth strategies registered async in server.ts after app creation)
  app.use(passport.initialize());

  // i18n (must be before route handlers)
  app.use(i18nMiddleware);

  // Correlation ID (must be before request logging)
  app.use(correlationIdMiddleware);

  // Maintenance mode (must be before request logging or domain routes, but after basic parsers)
  const { maintenanceMiddleware } = require('./common/middleware/maintenance.middleware');
  app.use(maintenanceMiddleware);

  // Request logging
  if (!config.isTest) {
    app.use(
      pinoHttp({
        logger,
        customProps: (req) => ({ correlationId: (req as express.Request).correlationId }),
        customSuccessMessage: (req, res) =>
          `${req.method} ${req.url} ${res.statusCode}`,
        customErrorMessage: (req, res, err) =>
          `${req.method} ${req.url} ${res.statusCode} - ${err.message}`,
      })
    );
  }

  // Rate limiting for authenticated routes
  app.use('/api/v1', authenticatedRateLimit);

  // Public inbound webhook handler — registered BEFORE body parsers so that
  // express.raw() at the route level can capture the raw buffer for HMAC verification.
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { inboundRouter } = require('./modules/webhook/inbound.handler');
    app.use('/api/v1/webhooks', inboundRouter);
  } catch {
    // module not yet implemented — skip
  }

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Public share link route — no auth required
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { resolveShareLink } = require('./modules/storage/storage.controller');
    app.get('/share/:token', resolveShareLink);
  } catch {
    // storage module not yet available — skip
  }

  // Static file serving for local uploads
  app.use('/uploads', express.static(config.storage.uploadDir));

  // ── Module Routers ──────────────────────────────────────────────
  // Registered via safeRegister to gracefully skip unimplemented modules.

  // Health check (always first)
  safeRegister(app, '/api/v1', './modules/health/health.routes', 'healthRouter');

  // Auth
  safeRegister(app, '/api/v1/auth', './modules/auth/auth.routes', 'authRouter');

  // User
  safeRegister(app, '/api/v1', './modules/user/user.routes', 'userRouter');

  // RBAC
  safeRegister(app, '/api/v1', './modules/rbac/rbac.routes', 'rbacRouter');

  // Settings
  safeRegister(app, '/api/v1/settings', './modules/settings/settings.routes', 'settingsRouter');

  // Storage
  safeRegister(app, '/api/v1/files', './modules/storage/storage.routes', 'storageRouter');
  safeRegister(app, '/api/v1/folders', './modules/storage/folder/folder.routes', 'folderRouter');

  // i18n
  safeRegister(app, '/api/v1/i18n', './modules/i18n/i18n.routes', 'i18nRouter');

  // Audit
  safeRegister(app, '/api/v1/audit-logs', './modules/audit/audit.routes', 'auditRouter');

  // Notification
  safeRegister(
    app,
    '/api/v1/notifications',
    './modules/notification/notification.routes',
    'notificationRouter'
  );

  // Device Tokens (push notification registration)
  safeRegister(
    app,
    '/api/v1/device-tokens',
    './modules/notification/device-token.routes',
    'deviceTokenRouter'
  );

  // Event Calendar
  safeRegister(
    app,
    '/api/v1/events',
    './modules/event-calendar/event-calendar.routes',
    'eventCalendarRouter'
  );

  // Email Template Manager
  safeRegister(
    app,
    '/api/v1/email-template-categories',
    './modules/email-template-category/email-template-category.routes',
    'emailTemplateCategoryRouter'
  );
  safeRegister(
    app,
    '/api/v1/email-templates',
    './modules/email-template/email-template.routes',
    'emailTemplateRouter'
  );

  // Queue Admin — REST API
  safeRegister(app, '/api/v1/admin/queues', './modules/queue/queue.routes', 'queueRouter');
  safeRegister(app, '/api/v1/admin/scheduled-jobs', './modules/queue/queue.routes', 'scheduledJobRouter');
  safeRegister(app, '/api/v1/admin/queue-handlers', './modules/queue/queue.routes', 'handlerRouter');
  safeRegister(app, '/api/v1/admin/reports', './modules/queue/queue.routes', 'reportRouter');

  // Webhooks — Outbound endpoints and event catalog
  safeRegister(app, '/api/v1/webhooks', './modules/webhook/webhook.routes', 'webhookRouter');
  safeRegister(app, '/api/v1/webhook-events', './modules/webhook/webhook.routes', 'webhookEventsRouter');

  // Webhooks — Inbound channel management (authenticated CRUD)
  safeRegister(app, '/api/v1/webhook-channels', './modules/webhook/channel.routes', 'channelRouter');

  // Integration marketplace
  safeRegister(app, '/api/v1/integrations', './modules/webhook/integration.routes', 'integrationRouter');

  // Analytics — dashboard charts, KPIs, reports
  safeRegister(app, '/api/v1/analytics', './modules/analytics/analytics.routes', 'analyticsRouter');

  // Bull Board — Visual queue dashboard (non-production or when BULL_BOARD_ENABLED=true)
  if (config.queue.driver === 'bullmq') {
    try {
      const { createBullBoard } = require('@bull-board/api');
      const { BullMQAdapter } = require('@bull-board/api/bullMQAdapter');
      const { ExpressAdapter } = require('@bull-board/express');
      const { bullmqAdapter } = require('./common/queue/adapters/bullmq.adapter');
      const { QUEUES } = require('./common/queue/queue-registry');
      const { authMiddleware } = require('./common/middleware/auth.middleware');
      const { requirePermission } = require('./common/middleware/require-permission.middleware');

      const serverAdapter = new ExpressAdapter();
      serverAdapter.setBasePath('/admin/queue-board');

      createBullBoard({
        queues: Object.values(QUEUES).map((name) =>
          new BullMQAdapter(bullmqAdapter.getQueueInstance(name as string)),
        ),
        serverAdapter,
      });

      app.use(
        '/admin/queue-board',
        authMiddleware,
        requirePermission('queue.board'),
        serverAdapter.getRouter(),
      );

      logger.info('Bull Board mounted at /admin/queue-board');
    } catch (err) {
      logger.warn({ err }, 'Bull Board not available — skipping mount');
    }
  }

  // ── Domain Event Listeners ─────────────────────────────────────
  // Wire up module-level listeners after all routes are registered.
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { registerUserListeners } = require('./modules/user/user.listeners');
    registerUserListeners();
  } catch {
    // user listeners not yet implemented — skip
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { registerNotificationListeners } = require('./modules/notification/notification.listeners');
    registerNotificationListeners();
  } catch {
    // notification listeners not yet implemented — skip
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { registerAuthListeners } = require('./modules/auth/auth.listeners');
    registerAuthListeners();
  } catch {
    // auth listeners not yet implemented — skip
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { registerWebhookEventListeners } = require('./modules/webhook/webhook.events');
    registerWebhookEventListeners();
  } catch {
    // webhook event listeners not yet implemented — skip
  }

  // Dev-only utilities (never exposed in production)
  if (config.isDev) {
    const devRouter = express.Router();
    devRouter.post('/verify-email/:userId', async (req, res) => {
      const { prisma: db } = await import('./common/db/prisma');
      await db.user.update({
        where: { id: req.params['userId'] },
        data: { emailVerified: true },
      });
      res.json({ success: true, data: { message: 'Email verified (dev bypass)' } });
    });
    app.use('/api/dev', devRouter);
    logger.warn('Dev-only routes enabled at /api/dev — disable in production');
  }

  // OpenAPI docs (non-production only)
  if (!config.isProd) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const swaggerJsdoc = require('swagger-jsdoc');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const swaggerUi = require('swagger-ui-express');

      const swaggerSpec = swaggerJsdoc({
        definition: swaggerDefinition,
        apis: ['./src/modules/**/*.routes.ts', './src/modules/**/*.routes.js'],
      });

      app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    } catch {
      // swagger packages not yet installed — skip docs
    }
  }

  // Error handler (MUST be last)
  app.use(errorHandler);

  return app;
}
