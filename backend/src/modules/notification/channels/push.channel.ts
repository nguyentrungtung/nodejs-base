import { ChannelHandler, DispatchNotificationDto } from '../notification.types';
import { logger } from '@common/logger/logger';

export class PushChannelHandler implements ChannelHandler {
  async send(_dto: DispatchNotificationDto): Promise<void> {
    logger.warn({ channel: 'push' }, 'Push channel not implemented');
  }
}
