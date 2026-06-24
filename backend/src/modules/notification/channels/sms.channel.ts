import { ChannelHandler, DispatchNotificationDto } from '../notification.types';
import { logger } from '@common/logger/logger';

export class SmsChannelHandler implements ChannelHandler {
  async send(_dto: DispatchNotificationDto): Promise<void> {
    logger.warn({ channel: 'sms' }, 'SMS channel not implemented');
  }
}
