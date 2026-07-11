import { ChannelHandler, DispatchNotificationDto } from '../notification.types';
import { getUserContactInfo } from '../../user';
import { logger } from '@common/logger/logger';

export class EmailChannelHandler implements ChannelHandler {
  async send(dto: DispatchNotificationDto): Promise<void> {
    const contact = await getUserContactInfo(dto.userId);
    if (!contact) {
      logger.warn({ userId: dto.userId }, 'Email channel: user not found, skipping');
      return;
    }

    try {
      // Lazy require to avoid circular dep
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { sendMail } = require('../../mail/index');
      await sendMail({
        to: contact.email,
        subject: dto.title,
        html: `<p>${dto.body}</p>`,
      });
    } catch (err) {
      logger.error({ err, userId: dto.userId, to: contact.email }, 'Email channel: send failed');
    }
  }
}
