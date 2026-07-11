import { ChannelHandler, DispatchNotificationDto } from '../notification.types';
import { logger } from '@common/logger/logger';
import { getUserContactInfo } from '../../user';
import { getSetting } from '../../settings';

const PERMANENT_ERROR_CODES = new Set([21211, 21610, 21614]);

export class SmsChannelHandler implements ChannelHandler {
  async send(dto: DispatchNotificationDto): Promise<void> {
    const contact = await getUserContactInfo(dto.userId);
    if (!contact?.phone) {
      logger.debug({ userId: dto.userId }, 'No phone number configured for user, skipping SMS');
      return;
    }

    let accountSid: string;
    let authToken: string;
    let fromNumber: string;

    try {
      const [sidSetting, tokenSetting, fromSetting] = await Promise.all([
        getSetting('sms.twilio_account_sid'),
        getSetting('sms.twilio_auth_token'),
        getSetting('sms.twilio_from_number'),
      ]);
      accountSid = String(sidSetting.value ?? '');
      authToken = String(tokenSetting.value ?? '');
      fromNumber = String(fromSetting.value ?? '');
    } catch {
      logger.warn('Twilio credentials not configured, skipping SMS');
      return;
    }

    if (!accountSid || !authToken || !fromNumber) {
      logger.warn('Twilio credentials empty, skipping SMS');
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const twilio = require('twilio');
      const client = twilio(accountSid, authToken);
      await client.messages.create({
        to: contact.phone,
        from: fromNumber,
        body: `${dto.title}: ${dto.body}`,
      });
      logger.info({ userId: dto.userId }, 'SMS sent via Twilio');
    } catch (err: unknown) {
      const code = (err as Record<string, unknown>)?.['code'] as number | undefined;
      if (code !== undefined && PERMANENT_ERROR_CODES.has(code)) {
        logger.warn({ userId: dto.userId, code }, 'SMS permanent error — not retrying');
        return;
      }
      logger.error({ err, userId: dto.userId }, 'Twilio SMS failed');
      throw err;
    }
  }
}
