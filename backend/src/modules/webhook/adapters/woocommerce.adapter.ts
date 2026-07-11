/**
 * woocommerce.adapter.ts
 * Posts webhook payloads to a WooCommerce REST endpoint using Basic Auth.
 * WooCommerce can be slow — 10s timeout per plan.md.
 */
import https from 'node:https';
import http from 'node:http';
import crypto from 'node:crypto';
import type { IntegrationAdapter, IntegrationAdapterConfig } from './integration-adapter';

function request(
  url: string,
  method: string,
  body: string | null,
  auth: string,
  timeoutMs: number,
): Promise<{ status: number; latencyMs: number }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    const start = Date.now();
    const reqBody = body ? Buffer.from(body) : null;

    const headers: Record<string, string | number> = {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    };
    if (reqBody) headers['Content-Length'] = reqBody.length;

    const req = lib.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method,
        headers,
        timeout: timeoutMs,
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve({ status: res.statusCode ?? 0, latencyMs: Date.now() - start }));
      },
    );
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error(`WooCommerce request timed out after ${timeoutMs}ms`)); });
    if (reqBody) req.write(reqBody);
    req.end();
  });
}

function buildBasicAuth(consumerKey: string, consumerSecret: string): string {
  return Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
}

function buildSignature(consumerSecret: string, body: string): string {
  return 'sha256=' + crypto.createHmac('sha256', consumerSecret).update(body).digest('hex');
}

export const woocommerceAdapter: IntegrationAdapter = {
  async connect(config: IntegrationAdapterConfig): Promise<void> {
    const siteUrl = config.config['siteUrl'] as string | undefined;
    const consumerKey = config.config['consumerKey'] as string | undefined;
    const consumerSecret = config.config['consumerSecret'] as string | undefined;
    if (!siteUrl || !consumerKey || !consumerSecret) {
      throw new Error('WooCommerce adapter requires config.siteUrl, consumerKey, and consumerSecret');
    }
  },

  async disconnect(_config: IntegrationAdapterConfig): Promise<void> {
    // No teardown needed
  },

  async send(event: string, payload: unknown, config: IntegrationAdapterConfig): Promise<void> {
    const siteUrl = (config.config['siteUrl'] as string).replace(/\/$/, '');
    const consumerKey = config.config['consumerKey'] as string;
    const consumerSecret = config.config['consumerSecret'] as string;
    const targetUrl = `${siteUrl}/wp-json/wc/v3/webhooks`;
    const auth = buildBasicAuth(consumerKey, consumerSecret);
    const body = JSON.stringify({ event, payload });
    const sig = buildSignature(consumerSecret, body);

    // WooCommerce doesn't have a standard inbound webhook endpoint;
    // we POST to their REST API with a signature header
    const urlWithSig = `${targetUrl}?signature=${encodeURIComponent(sig)}`;
    const { status } = await request(urlWithSig, 'POST', body, auth, 10_000);
    if (status < 200 || status >= 300) {
      throw new Error(`WooCommerce delivery failed: HTTP ${status}`);
    }
  },

  async testConnection(config: IntegrationAdapterConfig): Promise<{ latencyMs: number }> {
    const siteUrl = (config.config['siteUrl'] as string | undefined ?? '').replace(/\/$/, '');
    const consumerKey = config.config['consumerKey'] as string | undefined;
    const consumerSecret = config.config['consumerSecret'] as string | undefined;
    if (!siteUrl || !consumerKey || !consumerSecret) {
      throw new Error('WooCommerce adapter requires siteUrl, consumerKey, and consumerSecret');
    }
    const auth = buildBasicAuth(consumerKey, consumerSecret);
    const { status, latencyMs } = await request(
      `${siteUrl}/wp-json/wc/v3/`,
      'GET',
      null,
      auth,
      10_000,
    );
    if (status < 200 || status >= 300) throw new Error(`WooCommerce test failed: HTTP ${status}`);
    return { latencyMs };
  },
};
