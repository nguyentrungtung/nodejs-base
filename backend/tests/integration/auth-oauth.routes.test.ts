/**
 * OAuth Routes Integration Tests
 *
 * Tests middleware behaviour (state verification, route presence) without
 * requiring real Google/Facebook credentials or a live database.
 * Passport strategies are mocked so the middleware chain can be exercised
 * in isolation.
 */

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('../../src/common/db/prisma', () => ({ prisma: {} }));
jest.mock('../../src/common/cache/redis', () => ({ redis: { get: jest.fn(), set: jest.fn(), del: jest.fn() } }));
jest.mock('../../src/common/queue', () => ({ jobDispatcher: { enqueue: jest.fn() } }));
jest.mock('../../src/common/events', () => ({ eventBus: { emit: jest.fn(), on: jest.fn() } }));
jest.mock('../../src/common/logger/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../src/config/env.config', () => ({
  config: {
    isProd: false,
    oauth: {
      google: { clientId: 'test-client-id', clientSecret: 'test-secret' },
      facebook: { appId: 'test-app-id', appSecret: 'test-app-secret' },
      callbackBaseUrl: 'http://localhost:3000',
      frontendUrl: 'http://localhost:5173',
      stateSecret: 'test-state-secret',
    },
    port: 3000,
    jwtPublicKey: '',
    jwtPrivateKey: '',
    databaseUrl: '',
    redisUrl: '',
    nodeEnv: 'test',
    corsOrigin: '*',
    bcryptRounds: 10,
    rateLimitWindowMs: 60000,
    rateLimitMax: 100,
    uploadDir: '/tmp',
    storageProvider: 'local',
    maxFileSizeMb: 10,
  },
}));

// Mock passport to avoid real OAuth strategy registration
jest.mock('passport', () => {
  const authenticateMock = jest.fn(() => (_req: unknown, _res: unknown, next: (err?: unknown) => void) => {
    next(new Error('Passport strategy not configured in test environment'));
  });
  return {
    __esModule: true,
    default: {
      use: jest.fn(),
      initialize: () => (_req: unknown, _res: unknown, next: () => void) => next(),
      authenticate: authenticateMock,
      serializeUser: jest.fn(),
      deserializeUser: jest.fn(),
    },
  };
});

// ─── Imports ──────────────────────────────────────────────────────────────────

import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import { oauthController } from '../../src/modules/auth/auth-oauth.controller';

// ─── Minimal test app ─────────────────────────────────────────────────────────

function buildTestApp() {
  const app = express();
  app.use(cookieParser('test-state-secret'));
  app.use(express.json());

  // Callback route: verifyOAuthState comes before passport
  app.get('/api/v1/auth/google/callback', oauthController.verifyOAuthState, (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.get('/api/v1/auth/facebook/callback', oauthController.verifyOAuthState, (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // Generic error handler
  app.use((err: { statusCode?: number; message?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(err.statusCode ?? 500).json({ message: err.message ?? 'Internal error' });
  });

  return app;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('OAuth Routes — state verification middleware', () => {
  const app = buildTestApp();

  describe('GET /api/v1/auth/google/callback', () => {
    it('returns 401 when no state cookie is present', async () => {
      const res = await request(app)
        .get('/api/v1/auth/google/callback?state=some-state')
        .expect(401);

      expect(res.body.message).toMatch(/state mismatch|CSRF/i);
    });

    it('returns 401 when state query param is missing', async () => {
      const agent = request.agent(app);
      await request(app).get('/api/v1/auth/google/callback').expect(401);
    });

    it('returns 401 when state cookie does not match state query param', async () => {
      // Build a signed cookie for value 'aaa' but send state='bbb' in query
      const cookieValue = 'aaa';
      const res = await request(app)
        .get('/api/v1/auth/google/callback?state=bbb')
        .set('Cookie', `oauth_state=s%3A${cookieValue}.fake-sig`)
        .expect(401);

      expect(res.body.message).toMatch(/state mismatch|CSRF/i);
    });

    it('returns 200 when state cookie matches state query param', async () => {
      // Use the signed cookie helper: supertest → sign cookie server-side
      const agent = request.agent(app);

      // Hit a helper endpoint that sets the signed cookie, then call callback
      const helperApp = express();
      helperApp.use(cookieParser('test-state-secret'));
      helperApp.get('/set-state', (req, res) => {
        res.cookie('oauth_state', 'matched-state', { signed: true, httpOnly: true });
        res.status(200).end();
      });
      helperApp.get('/api/v1/auth/google/callback', oauthController.verifyOAuthState, (_req, res) => {
        res.status(200).json({ ok: true });
      });
      helperApp.use((err: { statusCode?: number; message?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
        res.status(err.statusCode ?? 500).json({ message: err.message });
      });

      const helperAgent = request.agent(helperApp);
      await helperAgent.get('/set-state').expect(200);
      const res = await helperAgent.get('/api/v1/auth/google/callback?state=matched-state').expect(200);
      expect(res.body.ok).toBe(true);
    });
  });

  describe('GET /api/v1/auth/facebook/callback', () => {
    it('returns 401 when no state cookie is present', async () => {
      const res = await request(app)
        .get('/api/v1/auth/facebook/callback?state=some-state')
        .expect(401);

      expect(res.body.message).toMatch(/state mismatch|CSRF/i);
    });

    it('returns 401 when state cookie does not match', async () => {
      const res = await request(app)
        .get('/api/v1/auth/facebook/callback?state=wrong')
        .set('Cookie', 'oauth_state=s%3Aright.fake-sig')
        .expect(401);

      expect(res.body.message).toMatch(/state mismatch|CSRF/i);
    });
  });
});
