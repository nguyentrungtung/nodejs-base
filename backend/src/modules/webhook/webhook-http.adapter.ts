/**
 * webhook-http.adapter.ts
 * Transport layer: handles HTTP dispatch, timeout, and circuit breaker per endpoint.
 */
import https from 'node:https';
import http from 'node:http';
import { URL } from 'node:url';
import { circuitBreaker, ConsecutiveBreaker, timeout, TimeoutStrategy, wrap, handleAll } from 'cockatiel';
import type { DeliveryResult } from './webhook.types';

type PolicyType = ReturnType<typeof wrap>;

// Per-endpoint circuit breaker map (in-memory, resets on restart)
const policies = new Map<string, PolicyType>();

function getPolicyForEndpoint(webhookId: string): PolicyType {
  if (!policies.has(webhookId)) {
    const breaker = circuitBreaker(handleAll, {
      halfOpenAfter: 10_000,
      breaker: new ConsecutiveBreaker(5),
    });
    const timeoutPolicy = timeout(5_000, TimeoutStrategy.Aggressive);
    policies.set(webhookId, wrap(breaker, timeoutPolicy));
  }
  return policies.get(webhookId)!;
}

function postJson(
  targetUrl: string,
  body: string,
  headers: Record<string, string>,
): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const lib = parsed.protocol === 'https:' ? https : http;

    const reqHeaders: Record<string, string | number> = {
      ...headers,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    };

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'POST',
      headers: reqHeaders,
    };

    const req = lib.request(options, (res) => {
      let data = '';
      res.on('data', (chunk: string) => { data += chunk; });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode ?? 0,
          body: data.slice(0, 1024),
        });
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

export async function sendWebhookRequest(
  webhookId: string,
  targetUrl: string,
  payload: Record<string, unknown>,
  signature: string,
): Promise<DeliveryResult> {
  if (new URL(targetUrl).protocol !== 'https:') {
    throw new Error(`Webhook target must use HTTPS; received ${new URL(targetUrl).protocol}`);
  }

  const policy = getPolicyForEndpoint(webhookId);
  const start = Date.now();

  const bodyStr = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json',
    'X-Webhook-Signature': signature,
    'X-Webhook-Event': String(payload['event'] ?? ''),
  };

  const response = await policy.execute(({ signal }) => {
    void signal; // signal is available but not used for simple node:https
    return postJson(targetUrl, bodyStr, headers);
  }) as { statusCode: number; body: string };

  return {
    statusCode: response.statusCode,
    body: response.body,
    latencyMs: Date.now() - start,
  };
}
