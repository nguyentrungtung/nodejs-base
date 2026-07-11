/**
 * Unit tests for webhook.service.ts
 * Tests: create (secret returned once), update (secret suppressed), list (no secret), resend validation.
 */

jest.mock('../../src/modules/webhook/webhook.repository', () => ({
  webhookRepository: {
    create: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    findAll: jest.fn(),
    findDeliveryAttemptById: jest.fn(),
    updateDeliveryAttempt: jest.fn(),
    listDeliveryAttempts: jest.fn(),
  },
}));

jest.mock('@common/queue', () => ({
  jobDispatcher: { enqueue: jest.fn() },
}));

jest.mock('@common/queue/queue-registry', () => ({
  QUEUES: { WEBHOOK: 'webhook' },
}));

jest.mock('../../src/modules/webhook/webhook.jobs', () => ({
  WEBHOOK_JOB_NAMES: { DELIVER: 'webhook.deliver' },
}));

import { webhookService } from '../../src/modules/webhook/webhook.service';
import { webhookRepository } from '../../src/modules/webhook/webhook.repository';
import { NotFoundException } from '../../src/common/exception/not-found.exception';
import { UnprocessableException } from '../../src/common/exception/unprocessable.exception';

const repo = webhookRepository as jest.Mocked<typeof webhookRepository>;

const baseEndpoint = {
  id: 'endpoint-uuid',
  name: 'Test Hook',
  targetUrl: 'https://example.com/hook',
  signingSecret: 'stored-plaintext-secret',
  isActive: true,
  fieldExclusions: [],
  createdBy: 'user-uuid',
  updatedBy: 'user-uuid',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  subscriptions: [{ id: 'sub-1', webhookId: 'endpoint-uuid', eventType: 'user.created', eventVersion: 1, createdAt: new Date() }],
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('webhookService.createEndpoint', () => {
  it('returns signingSecret on creation', async () => {
    repo.create.mockResolvedValue(baseEndpoint);

    const result = await webhookService.createEndpoint(
      { name: 'Test', targetUrl: 'https://example.com', eventTypes: ['user.created'], fieldExclusions: [] },
      'user-uuid',
    );

    expect(typeof result.signingSecret).toBe('string');
    expect(result.signingSecret).toHaveLength(64); // 32 bytes hex
    expect(result.subscriptions).toEqual(['user.created']);
  });
});

describe('webhookService.updateEndpoint', () => {
  it('does NOT return signingSecret after update', async () => {
    repo.findById.mockResolvedValue(baseEndpoint);
    repo.update.mockResolvedValue(baseEndpoint);

    const result = await webhookService.updateEndpoint('endpoint-uuid', { name: 'New Name' }, 'user-uuid');
    expect((result as Record<string, unknown>)['signingSecret']).toBeUndefined();
  });
});

describe('webhookService.listEndpoints', () => {
  it('strips signingSecret from all endpoints', async () => {
    repo.findAll.mockResolvedValue([baseEndpoint, { ...baseEndpoint, id: 'endpoint-uuid-2' }]);

    const results = await webhookService.listEndpoints();
    for (const ep of results) {
      expect((ep as Record<string, unknown>)['signingSecret']).toBeUndefined();
    }
  });
});

describe('webhookService.resendDelivery', () => {
  it('throws UnprocessableException if delivery is not permanently_failed', async () => {
    repo.findDeliveryAttemptById.mockResolvedValue({
      id: 'del-uuid',
      webhookId: 'endpoint-uuid',
      status: 'retrying',
      eventType: 'user.created',
      eventId: 'evt-1',
      payloadSnapshot: {},
      httpStatusCode: null,
      responseBody: null,
      attemptCount: 1,
      nextRetryAt: null,
      firstAttemptedAt: null,
      lastAttemptedAt: null,
      permanentlyFailedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      webhookService.resendDelivery('endpoint-uuid', 'del-uuid'),
    ).rejects.toBeInstanceOf(UnprocessableException);
  });

  it('throws NotFoundException if delivery belongs to different webhook', async () => {
    repo.findDeliveryAttemptById.mockResolvedValue({
      id: 'del-uuid',
      webhookId: 'different-webhook-uuid',
      status: 'permanently_failed',
      eventType: 'user.created',
      eventId: 'evt-1',
      payloadSnapshot: {},
      httpStatusCode: null,
      responseBody: null,
      attemptCount: 3,
      nextRetryAt: null,
      firstAttemptedAt: null,
      lastAttemptedAt: null,
      permanentlyFailedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      webhookService.resendDelivery('endpoint-uuid', 'del-uuid'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
