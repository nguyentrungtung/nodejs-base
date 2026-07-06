import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const NOTIFICATION_EVENTS = [
  'notify.system.errors',
  'notify.user.registered',
  'notify.user.login_failed',
  'notify.role.changed',
  'notify.settings.changed',
];
const NOTIFICATION_CHANNELS = ['email', 'push', 'sms', 'inapp'];

const notificationSettings = NOTIFICATION_EVENTS.flatMap((ev) =>
  NOTIFICATION_CHANNELS.map((ch) => ({
    key: `${ev}.${ch}`,
    value: false,
    type: 'boolean',
    group: 'notifications',
    isPublic: false,
  })),
);

const settings = [
  { key: 'app.locale.default', value: 'en', type: 'string', group: 'app', isPublic: true },
  { key: 'app.locale.available', value: ['en', 'vi', 'fr'], type: 'array', group: 'app', isPublic: true },
  { key: 'app.theme.default', value: 'light', type: 'string', group: 'app', isPublic: true },
  { key: 'app.pagination.default', value: 20, type: 'number', group: 'app', isPublic: true },
  { key: 'app.name', value: 'MyApp', type: 'string', group: 'app', isPublic: true },
  { key: 'system.maintenance_mode', value: false, type: 'boolean', group: 'system', isPublic: true },
  { key: 'system.maintenance_message', value: 'Hệ thống đang được bảo trì. Vui lòng quay lại sau.', type: 'string', group: 'system', isPublic: true },
  { key: 'email.protocol', value: 'smtp', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.provider', value: 'gmail', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.host', value: 'smtp.gmail.com', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.port', value: 465, type: 'number', group: 'smtp', isPublic: false },
  { key: 'smtp.security', value: 'ssl', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.username', value: 'tungnt.mmo@gmail.com', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.password', value: 'upqdmvvoybkdhsyw', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.from', value: 'tungnt.mmo@gmail.com', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.api_key', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.domain', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.region', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.access_key', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.secret_key', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'app_logo_url', value: '', type: 'string', group: 'general', isPublic: false },
  { key: 'localization.default_language', value: 'en', type: 'string', group: 'localization', isPublic: true },
  { key: 'localization.timezone', value: 'Asia/Ho_Chi_Minh', type: 'string', group: 'localization', isPublic: true },
  { key: 'localization.date_format', value: 'DD/MM/YYYY', type: 'string', group: 'localization', isPublic: true },
  { key: 'localization.currency', value: 'USD', type: 'string', group: 'localization', isPublic: true },
  { key: 'localization.lang_vi', value: true, type: 'boolean', group: 'localization', isPublic: false },
  { key: 'localization.lang_fr', value: false, type: 'boolean', group: 'localization', isPublic: false },
  { key: 'storage.provider', value: 'local', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.region', value: 'us-east-1', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.endpoint', value: '', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.bucket', value: '', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.access_key', value: '', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.secret_key', value: '', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.gcs_bucket', value: '', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.gcs_project_id', value: '', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.gcs_key_path', value: '', type: 'string', group: 'storage', isPublic: false },
  { key: 'storage.default_quota_bytes', value: 0, type: 'number', group: 'storage', isPublic: false },
  // OAuth social login
  { key: 'oauth.google.enabled',       value: false, type: 'boolean', group: 'oauth', isPublic: true,  description: 'Enable Google OAuth login' },
  { key: 'oauth.google.client_id',     value: '',    type: 'string',  group: 'oauth', isPublic: false, description: 'Google OAuth Client ID' },
  { key: 'oauth.google.client_secret', value: '',    type: 'string',  group: 'oauth', isPublic: false, description: 'Google OAuth Client Secret (masked)' },
  { key: 'oauth.facebook.enabled',     value: false, type: 'boolean', group: 'oauth', isPublic: true,  description: 'Enable Facebook OAuth login' },
  { key: 'oauth.facebook.app_id',      value: '',    type: 'string',  group: 'oauth', isPublic: false, description: 'Facebook App ID' },
  { key: 'oauth.facebook.app_secret',  value: '',    type: 'string',  group: 'oauth', isPublic: false, description: 'Facebook App Secret (masked)' },
  { key: 'seo.meta_title', value: 'MyApp', type: 'string', group: 'seo', isPublic: true },
  { key: 'seo.meta_description', value: '', type: 'string', group: 'seo', isPublic: true },
  { key: 'seo.meta_keywords', value: '', type: 'string', group: 'seo', isPublic: true },
  { key: 'seo.favicon_url', value: '', type: 'string', group: 'seo', isPublic: true },
  ...notificationSettings,
];

export async function seed05Settings() {
  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }
  console.log(`✔ 05_settings — ${settings.length} settings seeded`);
}
