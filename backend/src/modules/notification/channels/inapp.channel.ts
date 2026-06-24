import { ChannelHandler, DispatchNotificationDto } from '../notification.types';

export class InAppChannelHandler implements ChannelHandler {
  async send(_dto: DispatchNotificationDto): Promise<void> {
    // Stored in DB by dispatch(); SSE push is handled in notification.service.ts after create
  }
}
