/**
 * Unit tests for delivery.service.ts
 * Tests: applyFieldExclusions (dot-notation), buildEnvelope structure, HMAC signing.
 */

jest.mock('../../src/modules/webhook/webhook-http.adapter', () => ({
  sendWebhookRequest: jest.fn().mockResolvedValue({ statusCode: 200, body: 'ok', latencyMs: 10 }),
}));

jest.mock('@common/logger/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() },
}));

import { applyFieldExclusions, buildEnvelope, deliverWebhook } from '../../src/modules/webhook/delivery.service';
import crypto from 'node:crypto';

beforeEach(() => { jest.clearAllMocks(); });

describe('applyFieldExclusions', () => {
  it('removes a top-level field', () => {
    const result = applyFieldExclusions({ name: 'John', secret: 'hidden' }, ['secret']);
    expect(result['secret']).toBeUndefined();
    expect(result['name']).toBe('John');
  });

  it('removes a nested field via dot notation', () => {
    const data = { user: { name: 'John', password: 'secret' }, other: 'keep' };
    const result = applyFieldExclusions(data, ['user.password']);
    expect((result['user'] as Record<string, unknown>)['password']).toBeUndefined();
    expect((result['user'] as Record<string, unknown>)['name']).toBe('John');
    expect(result['other']).toBe('keep');
  });

  it('does not mutate the original object', () => {
    const data = { a: 1, b: 2 };
    applyFieldExclusions(data, ['a']);
    expect(data['a']).toBe(1);
  });

  it('handles non-existent paths gracefully', () => {
    const data = { x: 1 };
    expect(() => applyFieldExclusions(data, ['x.y.z'])).not.toThrow();
  });
});

describe('buildEnvelope', () => {
  it('includes required envelope fields', () => {
    const envelope = buildEnvelope('user.created', 1, { userId: 'abc' }, [], 'evt-abc-123');
    expect(envelope['event']).toBe('user.created');
    expect(envelope['version']).toBe(1);
    expect(typeof envelope['id']).toBe('string');
    expect(typeof envelope['timestamp']).toBe('string');
    expect((envelope['data'] as Record<string, unknown>)['userId']).toBe('abc');
  });

  it('applies exclusions to the data field', () => {
    const envelope = buildEnvelope('order.created', 1, { orderId: '1', internalNote: 'hidden' }, ['internalNote'], 'evt-order-1');
    expect((envelope['data'] as Record<string, unknown>)['internalNote']).toBeUndefined();
    expect((envelope['data'] as Record<string, unknown>)['orderId']).toBe('1');
  });

  it('uses the supplied eventId as the envelope id (H1 fix: same ID in DB log and consumer payload)', () => {
    const stableId = 'abc123def456';
    const env = buildEnvelope('test', 1, {}, [], stableId);
    expect(env['id']).toBe(stableId);
  });
});

describe('deliverWebhook', () => {
  it('returns delivery result with statusCode and latencyMs', async () => {
    const result = await deliverWebhook({
      webhookId: 'wh-1',
      targetUrl: 'https://example.com/hook',
      signingSecret: 'test-secret',
      eventType: 'user.created',
      eventVersion: 1,
      eventId: 'evt-test-001',
      data: { userId: '123' },
      fieldExclusions: [],
    });
    expect(result.statusCode).toBe(200);
    expect(typeof result.latencyMs).toBe('number');
  });
});

describe('HMAC signing', () => {
  it('signature matches HMAC-SHA256 of the payload string', async () => {
    const { sendWebhookRequest } = jest.requireMock('../../src/modules/webhook/webhook-http.adapter') as {
      sendWebhookRequest: jest.Mock;
    };

    let capturedSignature = '';
    sendWebhookRequest.mockImplementation(
      (_id: string, _url: string, _payload: unknown, sig: string) => {
        capturedSignature = sig;
        return Promise.resolve({ statusCode: 200, body: 'ok', latencyMs: 5 });
      },
    );

    const secret = 'my-signing-secret';
    await deliverWebhook({
      webhookId: 'wh-2',
      targetUrl: 'https://example.com/hook',
      signingSecret: secret,
      eventType: 'payment.received',
      eventVersion: 1,
      eventId: 'evt-hmac-test',
      data: { amount: 100 },
      fieldExclusions: [],
    });

    expect(capturedSignature).toMatch(/^sha256=[a-f0-9]{64}$/);

    // Verify the signature is correct by extracting the payload from the last mock call
    const lastCall = sendWebhookRequest.mock.calls.at(-1) as [string, string, Record<string, unknown>, string];
    const [, , sentPayload] = lastCall;
    const payloadStr = JSON.stringify(sentPayload);
    const expectedSig = 'sha256=' + crypto.createHmac('sha256', secret).update(payloadStr).digest('hex');
    expect(capturedSignature).toBe(expectedSig);
  });
});
