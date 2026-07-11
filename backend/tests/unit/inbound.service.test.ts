/**
 * Unit tests for inbound.service.ts
 * Tests: signature validation, IP allowlist check, duplicate detection logic.
 */

jest.mock('../../src/modules/webhook/channel.repository', () => ({
  channelRepository: {
    findBySlug: jest.fn(),
    createInboundLog: jest.fn().mockResolvedValue({}),
    findDuplicateLog: jest.fn(),
  },
}));

// Mock Redis INCR/EXPIRE for rate limit tests
jest.mock('@common/cache/redis', () => ({
  redis: {
    incr: jest.fn().mockResolvedValue(1),
    expire: jest.fn().mockResolvedValue(1),
  },
}));

jest.mock('@common/logger/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() },
}));

import crypto from 'node:crypto';
import { inboundService } from '../../src/modules/webhook/inbound.service';
import { channelRepository } from '../../src/modules/webhook/channel.repository';
import { redis } from '@common/cache/redis';

const repo = channelRepository as jest.Mocked<typeof channelRepository>;
const mockRedis = redis as jest.Mocked<typeof redis>;

const SECRET = 'abc123deadbeef'.padEnd(64, '0');

const baseChannel = {
  id: 'ch-uuid',
  name: 'Test Channel',
  slug: 'test-channel',
  signingSecret: SECRET,
  rateLimit: 100,
  ipAllowlist: null,
  isActive: true,
  createdBy: 'user-uuid',
  updatedBy: 'user-uuid',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

function makeSignature(body: string, secret: string): string {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRedis.incr.mockResolvedValue(1); // below rate limit
  repo.createInboundLog.mockResolvedValue({} as never);
  repo.findDuplicateLog.mockResolvedValue(null);
});

describe('inboundService.validateRequest — signature validation', () => {
  it('accepts a valid HMAC-SHA256 signature', async () => {
    repo.findBySlug.mockResolvedValue(baseChannel);
    const body = Buffer.from(JSON.stringify({ event: 'test' }));
    const sig = makeSignature(body.toString(), SECRET);

    const result = await inboundService.validateRequest(
      'test-channel',
      { 'x-webhook-signature': sig, 'x-webhook-event': 'test.event' },
      body,
      '127.0.0.1',
    );
    expect(result.channelId).toBe('ch-uuid');
    expect(result.isDuplicate).toBe(false);
  });

  it('rejects an invalid HMAC signature → 401', async () => {
    repo.findBySlug.mockResolvedValue(baseChannel);
    const body = Buffer.from(JSON.stringify({ event: 'test' }));

    await expect(
      inboundService.validateRequest(
        'test-channel',
        { 'x-webhook-signature': 'sha256=badhash', 'x-webhook-event': 'test.event' },
        body,
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it('rejects when signature header is missing → 401', async () => {
    repo.findBySlug.mockResolvedValue(baseChannel);
    const body = Buffer.from('{}');

    await expect(
      inboundService.validateRequest('test-channel', {}, body, '127.0.0.1'),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('inboundService.validateRequest — rate limit', () => {
  it('rejects when Redis count exceeds channel rateLimit → 429', async () => {
    repo.findBySlug.mockResolvedValue({ ...baseChannel, rateLimit: 5 });
    mockRedis.incr.mockResolvedValue(6); // exceeds limit of 5

    const body = Buffer.from('{}');
    const sig = makeSignature(body.toString(), SECRET);

    await expect(
      inboundService.validateRequest(
        'test-channel',
        { 'x-webhook-signature': sig },
        body,
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({ statusCode: 429 });
  });
});

describe('inboundService.validateRequest — IP allowlist', () => {
  it('allows request from matching CIDR range', async () => {
    repo.findBySlug.mockResolvedValue({ ...baseChannel, ipAllowlist: ['127.0.0.0/8'] });
    const body = Buffer.from('{}');
    const sig = makeSignature(body.toString(), SECRET);

    const result = await inboundService.validateRequest(
      'test-channel',
      { 'x-webhook-signature': sig, 'x-webhook-event': 'test' },
      body,
      '127.0.0.1',
    );
    expect(result.channelId).toBe('ch-uuid');
  });

  it('blocks request from non-allowlisted IP → 403', async () => {
    repo.findBySlug.mockResolvedValue({ ...baseChannel, ipAllowlist: ['10.0.0.1/32'] });
    const body = Buffer.from('{}');
    const sig = makeSignature(body.toString(), SECRET);

    await expect(
      inboundService.validateRequest(
        'test-channel',
        { 'x-webhook-signature': sig },
        body,
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('allows all IPs when allowlist is null', async () => {
    repo.findBySlug.mockResolvedValue({ ...baseChannel, ipAllowlist: null });
    const body = Buffer.from('{}');
    const sig = makeSignature(body.toString(), SECRET);

    const result = await inboundService.validateRequest(
      'test-channel',
      { 'x-webhook-signature': sig, 'x-webhook-event': 'test' },
      body,
      '1.2.3.4',
    );
    expect(result.channelId).toBe('ch-uuid');
  });
});

describe('inboundService.validateRequest — duplicate detection', () => {
  it('marks isDuplicate=true when same hash exists within window', async () => {
    repo.findBySlug.mockResolvedValue(baseChannel);
    repo.findDuplicateLog.mockResolvedValue({ id: 'existing-log' } as never);

    const body = Buffer.from('{}');
    const sig = makeSignature(body.toString(), SECRET);

    const result = await inboundService.validateRequest(
      'test-channel',
      { 'x-webhook-signature': sig, 'x-webhook-event': 'test' },
      body,
      '127.0.0.1',
    );
    expect(result.isDuplicate).toBe(true);
  });
});

describe('inboundService.validateRequest — payload size', () => {
  it('rejects payloads exceeding 1 MB → 413', async () => {
    repo.findBySlug.mockResolvedValue(baseChannel);
    const body = Buffer.alloc(1024 * 1024 + 1, 'x'); // 1MB + 1 byte

    await expect(
      inboundService.validateRequest('test-channel', {}, body, '127.0.0.1'),
    ).rejects.toMatchObject({ statusCode: 413 });
  });
});
