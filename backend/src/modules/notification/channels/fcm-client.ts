import { initializeApp, App, cert, deleteApp } from 'firebase-admin/app';
import { ServiceAccount } from 'firebase-admin';
import { getSetting } from '../../settings';
import { logger } from '@common/logger/logger';

let fcmApp: App | null = null;

export async function initFcmApp(): Promise<void> {
  try {
    const setting = await getSetting('push.fcm_service_account');
    const json = String(setting.value ?? '');
    if (!json || json.trim() === '') {
      logger.warn('push.fcm_service_account not configured — push notifications disabled');
      return;
    }
    const serviceAccount = JSON.parse(json) as unknown as ServiceAccount;
    if (fcmApp) {
      try {
        await deleteApp(fcmApp);
      } catch {}
    }
    const appName = `fcm-${Date.now()}`;
    fcmApp = initializeApp({ credential: cert(serviceAccount) }, appName);
    logger.info('FCM app initialized');
  } catch (err) {
    logger.warn({ err }, 'Failed to initialize FCM app — push notifications disabled');
    fcmApp = null;
  }
}

export function getFcmApp(): App | null {
  return fcmApp;
}
