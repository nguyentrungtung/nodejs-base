/**
 * zapier.adapter.ts
 * Posts the full event envelope to a Zapier webhook URL (Zap trigger).
 */
import https from 'node:https';
import type { IntegrationAdapter, IntegrationAdapterConfig } from './integration-adapter';

function postJson(url: string, body: string): Promise<{ status: number; latencyMs: number }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const start = Date.now();
    const reqBody = Buffer.from(body);

    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': reqBody.length },
        timeout: 5_000,
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve({ status: res.statusCode ?? 0, latencyMs: Date.now() - start }));
      },
    );
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Zapier request timed out')); });
    req.write(reqBody);
    req.end();
  });
}

export const zapierAdapter: IntegrationAdapter = {
  async connect(config: IntegrationAdapterConfig): Promise<void> {
    const hookUrl = config.config['hookUrl'] as string | undefined;
    if (!hookUrl) throw new Error('Zapier adapter requires config.hookUrl');
  },

  async disconnect(_config: IntegrationAdapterConfig): Promise<void> {
    // No teardown needed
  },

  async send(event: string, payload: unknown, config: IntegrationAdapterConfig): Promise<void> {
    const hookUrl = config.config['hookUrl'] as string;
    const envelope = { event, payload, timestamp: new Date().toISOString() };
    const { status } = await postJson(hookUrl, JSON.stringify(envelope));
    if (status < 200 || status >= 300) {
      throw new Error(`Zapier delivery failed: HTTP ${status}`);
    }
  },

  async testConnection(config: IntegrationAdapterConfig): Promise<{ latencyMs: number }> {
    const hookUrl = config.config['hookUrl'] as string | undefined;
    if (!hookUrl) throw new Error('Zapier adapter requires config.hookUrl');
    const testPayload = JSON.stringify({
      event: 'integration.test',
      payload: { message: 'Connection test' },
      timestamp: new Date().toISOString(),
    });
    const { status, latencyMs } = await postJson(hookUrl, testPayload);
    if (status < 200 || status >= 300) throw new Error(`Zapier test failed: HTTP ${status}`);
    return { latencyMs };
  },
};
