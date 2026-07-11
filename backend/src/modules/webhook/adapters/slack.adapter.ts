/**
 * slack.adapter.ts
 * Posts formatted Slack messages to an Incoming Webhooks URL.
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
        res.resume(); // drain body
        res.on('end', () => resolve({ status: res.statusCode ?? 0, latencyMs: Date.now() - start }));
      },
    );
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Slack request timed out')); });
    req.write(reqBody);
    req.end();
  });
}

function buildSlackMessage(event: string, payload: unknown, channel?: string): string {
  const text = `*Event*: \`${event}\`\n\`\`\`${JSON.stringify(payload, null, 2).slice(0, 1500)}\`\`\``;
  return JSON.stringify({
    ...(channel ? { channel } : {}),
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text } },
    ],
  });
}

export const slackAdapter: IntegrationAdapter = {
  async connect(config: IntegrationAdapterConfig): Promise<void> {
    const webhookUrl = config.config['webhookUrl'] as string | undefined;
    if (!webhookUrl) throw new Error('Slack adapter requires config.webhookUrl');
  },

  async disconnect(_config: IntegrationAdapterConfig): Promise<void> {
    // No teardown needed for Slack Incoming Webhooks
  },

  async send(event: string, payload: unknown, config: IntegrationAdapterConfig): Promise<void> {
    const webhookUrl = config.config['webhookUrl'] as string;
    const channel = config.config['channel'] as string | undefined;
    const body = buildSlackMessage(event, payload, channel);
    const { status } = await postJson(webhookUrl, body);
    if (status < 200 || status >= 300) {
      throw new Error(`Slack delivery failed: HTTP ${status}`);
    }
  },

  async testConnection(config: IntegrationAdapterConfig): Promise<{ latencyMs: number }> {
    const webhookUrl = config.config['webhookUrl'] as string | undefined;
    if (!webhookUrl) throw new Error('Slack adapter requires config.webhookUrl');
    const channel = config.config['channel'] as string | undefined;
    const body = buildSlackMessage('integration.test', { message: 'Connection test from webhook platform' }, channel);
    const { status, latencyMs } = await postJson(webhookUrl, body);
    if (status < 200 || status >= 300) throw new Error(`Slack test failed: HTTP ${status}`);
    return { latencyMs };
  },
};
