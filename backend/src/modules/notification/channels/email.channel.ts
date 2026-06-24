import { ChannelHandler, DispatchNotificationDto } from '../notification.types';

export class EmailChannelHandler implements ChannelHandler {
  async send(dto: DispatchNotificationDto): Promise<void> {
    // Lazy require to avoid circular dep
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { sendMail } = require('../../mail/index');
    await sendMail({
      to: dto.userId, // In real impl, would look up user email
      subject: dto.title,
      html: `<p>${dto.body}</p>`,
    });
  }
}
