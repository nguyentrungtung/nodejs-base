import nodemailer from 'nodemailer';
import * as settingsRepo from './settings.repository';
import { NotFoundException, HttpException } from '@common/exception';
import { UpdateSettingDto, TestEmailConnectionDto, TestStorageConnectionDto } from './settings.schema';
import { S3Client, ListObjectsV2Command, S3ClientConfig } from '@aws-sdk/client-s3';
import { invalidateStorageAdapterCache } from '../storage/storage.factory';
import { eventBus } from '@common/events/mitt-event-bus';
import type { SettingSummary } from './settings.types';

const MASKED_SETTING_KEYS = new Set([
  'oauth.google.client_secret',
  'oauth.facebook.app_secret',
  'smtp.password',
  'email.api_key',
  'email.secret_key',
  'storage.secret_key',
]);

function maskSensitive(s: SettingSummary): SettingSummary {
  if (MASKED_SETTING_KEYS.has(s.key) && s.value) return { ...s, value: '***' };
  return s;
}

export async function getSetting(key: string) {
  const setting = await settingsRepo.findByKey(key);
  if (!setting) throw new NotFoundException(`Setting '${key}' not found`);
  return maskSensitive(setting);
}

export async function getPublicSettings() {
  const settings = await settingsRepo.findPublic();
  return settings.map(maskSensitive);
}

export async function listSettings(group?: string) {
  const settings = group ? await settingsRepo.findByGroup(group) : await settingsRepo.findAll();
  return settings.map(maskSensitive);
}

export async function updateSetting(key: string, dto: UpdateSettingDto, actorId?: string) {
  // Skip update if a masked key receives the placeholder sentinel ('***' or '')
  // The frontend displays masked secrets as '***' and sends that back unchanged.
  if (MASKED_SETTING_KEYS.has(key) && (dto.value === '' || dto.value === '***')) {
    return getSetting(key);
  }

  if (key === 'localization.timezone') {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: dto.value as string });
    } catch {
      throw new HttpException(400, 'INVALID_TIMEZONE', 'Invalid timezone');
    }
  }

  const existing = await settingsRepo.findByKey(key);
  if (!existing) throw new NotFoundException(`Setting '${key}' not found`);

  const result = await settingsRepo.upsert(key, dto.value, actorId);

  if (key.startsWith('storage.')) await invalidateStorageAdapterCache();

  eventBus.emit('setting.updated', {
    key,
    oldValue: existing?.value ?? null,
    newValue: dto.value,
    updatedBy: actorId ?? '',
  });

  return maskSensitive(result);
}

export async function testStorageConnection(
  cfg: TestStorageConnectionDto,
): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
  if (cfg.provider === 'local') return { connected: true, latencyMs: 0 };
  if (cfg.provider === 'gcs') return { connected: false, error: 'GCS adapter not yet implemented' };

  const start = Date.now();
  try {
    const clientCfg: S3ClientConfig = { region: cfg.region || 'us-east-1' };
    if (cfg.endpoint) {
      clientCfg.endpoint = cfg.endpoint;
      clientCfg.forcePathStyle = true;
    }
    if (cfg.accessKey && cfg.secretKey) {
      clientCfg.credentials = { accessKeyId: cfg.accessKey, secretAccessKey: cfg.secretKey };
    }
    const client = new S3Client(clientCfg);
    await client.send(new ListObjectsV2Command({ Bucket: cfg.bucket || '', MaxKeys: 1 }));
    client.destroy();
    return { connected: true, latencyMs: Date.now() - start };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Connection failed';
    return { connected: false, error: message };
  }
}

export interface SecurityPolicy {
  require2fa: boolean;
  lockoutEnabled: boolean;
  lockoutThreshold: number;
  lockoutDurationMin: number;
  passwordMinLength: number;
  passwordRequireUpper: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSpecial: boolean;
  maxSessionsPerUser: number;
}

export async function getSecurityPolicy(): Promise<SecurityPolicy> {
  const settings = await settingsRepo.findByGroup('security');
  const map = new Map(settings.map((s) => [s.key, s.value]));
  return {
    require2fa: (map.get('security.require_2fa') as boolean) ?? false,
    lockoutEnabled: (map.get('security.lockout_enabled') as boolean) ?? true,
    lockoutThreshold: (map.get('security.lockout_threshold') as number) ?? 5,
    lockoutDurationMin: (map.get('security.lockout_duration_min') as number) ?? 15,
    passwordMinLength: (map.get('security.password_min_length') as number) ?? 8,
    passwordRequireUpper: (map.get('security.password_require_upper') as boolean) ?? false,
    passwordRequireNumber: (map.get('security.password_require_number') as boolean) ?? true,
    passwordRequireSpecial: (map.get('security.password_require_special') as boolean) ?? false,
    maxSessionsPerUser: (map.get('security.max_sessions_per_user') as number) ?? 10,
  };
}

export async function updateSecuritySettings(updates: Record<string, unknown>, actorId?: string): Promise<SettingSummary[]> {
  const results = await Promise.all(
    Object.entries(updates)
      .filter(([key]) => key.startsWith('security.'))
      .map(([key, value]) => updateSetting(key, { value }, actorId))
  );
  try {
    await require('../audit/index').auditLog('auth.security_settings_changed', { actorId, entityType: 'Setting', details: updates });
  } catch (auditErr) {
    require('@common/logger/logger').logger.error({ err: auditErr }, 'Audit log failed');
  }
  return results;
}

export async function testSmtpConnection(
  cfg: TestEmailConnectionDto,
): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
  const start = Date.now();
  try {
    const toAddress = cfg.fromAddress || cfg.smtpUsername || 'admin@example.com';
    const fromAddress = cfg.fromAddress || cfg.smtpUsername || 'admin@example.com';

    if (cfg.protocol === 'api') {
      if (cfg.provider === 'sendgrid') {
        const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: toAddress }] }],
            from: { email: fromAddress, name: 'System Test' },
            subject: 'Test Email Connection via SendGrid API',
            content: [{ type: 'text/html', value: '<b>Hello!</b> If you are reading this, the API test connection was successful.' }],
          }),
        });
        if (!resp.ok) {
          const err = await resp.text();
          throw new Error(`SendGrid Error: ${resp.status} ${err}`);
        }
      } else if (cfg.provider === 'mailgun') {
        const baseUrl = cfg.region === 'eu' ? 'api.eu.mailgun.net' : 'api.mailgun.net';
        const auth = Buffer.from(`api:${cfg.apiKey}`).toString('base64');
        const formData = new URLSearchParams();
        formData.append('from', `System Test <${fromAddress}>`);
        formData.append('to', toAddress);
        formData.append('subject', 'Test Email Connection via Mailgun API');
        formData.append('html', '<b>Hello!</b> If you are reading this, the API test connection was successful.');

        const resp = await fetch(`https://${baseUrl}/v3/${cfg.domain}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formData.toString(),
        });
        if (!resp.ok) {
          const err = await resp.text();
          throw new Error(`Mailgun Error: ${resp.status} ${err}`);
        }
      } else if (cfg.provider === 'ses') {
        throw new Error('AWS SES API protocol is not fully implemented yet. Please use SMTP protocol for SES.');
      } else {
        throw new Error('Unsupported API provider');
      }
    } else {
      // SMTP logic
      const transport = nodemailer.createTransport({
        host: cfg.smtpHost,
        port: cfg.smtpPort,
        secure: cfg.smtpSecurity === 'ssl' || cfg.smtpPort === 465,
        auth: { user: cfg.smtpUsername, pass: cfg.smtpPassword },
        tls: { rejectUnauthorized: false },
        connectionTimeout: 10_000,
      });

      await transport.verify();

      if (toAddress && fromAddress) {
        await transport.sendMail({
          from: `"System Test" <${fromAddress}>`,
          to: toAddress,
          subject: 'Test Email Connection',
          text: 'Hello! If you are reading this, the SMTP test connection was successful.',
          html: '<b>Hello!</b> If you are reading this, the SMTP test connection was successful.',
        });
      }
    }

    return { connected: true, latencyMs: Date.now() - start };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Connection failed';
    return { connected: false, error: message };
  }
}
