export type SettingType = 'string' | 'number' | 'boolean' | 'json';

export type ConnectionMethod = 'smtp' | 'sendgrid_api' | 'mailgun_api' | 'aws_ses';
export type SmtpSecurity = 'tls' | 'ssl' | 'none';

export interface EmailConfig {
  protocol: 'smtp' | 'api';
  provider: 'smtp' | 'sendgrid' | 'mailgun' | 'ses' | 'gmail';
  smtpHost?: string;
  smtpPort?: number;
  smtpSecurity?: 'tls' | 'ssl' | 'none';
  smtpUsername?: string;
  smtpPassword?: string;
  fromAddress?: string;
  apiKey?: string;
  domain?: string;
  region?: string;
  accessKey?: string;
  secretKey?: string;
}

export interface EmailTestResult {
  connected: boolean;
  latencyMs?: number;
  error?: string;
}

export interface Setting {
  key: string;
  value: unknown;
  type: SettingType;
  group: string;
  isPublic: boolean;
  updatedAt: string;
}

export interface SettingGroup {
  group: string;
  settings: Setting[];
}

export interface NotificationPreference {
  eventKey: string;
  eventLabel: string;
  channels: {
    email: boolean;
    push: boolean;
    sms: boolean;
    inapp: boolean;
  };
}

export interface UpdateSettingDto {
  value: unknown;
}

export type StorageProvider = 'local' | 's3' | 'minio' | 'gcs';

export interface StorageConfig {
  provider: StorageProvider;
  region: string;
  endpoint: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
}

export interface StorageTestResult {
  connected: boolean;
  latencyMs?: number;
  error?: string;
}
