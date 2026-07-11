// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockCreate = jest.fn();
const mockFindByUserId = jest.fn();
const mockMarkAsRead = jest.fn();
const mockMarkAllAsRead = jest.fn();
const mockCountUnread = jest.fn();
const mockIsChannelEnabled = jest.fn();
const mockFindDuplicate = jest.fn();
const mockSetSentAt = jest.fn();
const mockSetErrorMessage = jest.fn();

jest.mock('@modules/notification/notification.repository', () => ({
  create: (...args: unknown[]) => mockCreate(...args),
  findByUserId: (...args: unknown[]) => mockFindByUserId(...args),
  markAsRead: (...args: unknown[]) => mockMarkAsRead(...args),
  markAllAsRead: (...args: unknown[]) => mockMarkAllAsRead(...args),
  countUnread: (...args: unknown[]) => mockCountUnread(...args),
  isChannelEnabled: (...args: unknown[]) => mockIsChannelEnabled(...args),
  findDuplicate: (...args: unknown[]) => mockFindDuplicate(...args),
  setSentAt: (...args: unknown[]) => mockSetSentAt(...args),
  setErrorMessage: (...args: unknown[]) => mockSetErrorMessage(...args),
}));

const mockEmailSend = jest.fn();
const mockInAppSend = jest.fn();
const mockPushSend = jest.fn();
const mockSmsSend = jest.fn();

jest.mock('@modules/notification/channels/email.channel', () => ({
  EmailChannelHandler: jest.fn().mockImplementation(() => ({ send: (...args: unknown[]) => mockEmailSend(...args) })),
}));
jest.mock('@modules/notification/channels/inapp.channel', () => ({
  InAppChannelHandler: jest.fn().mockImplementation(() => ({ send: (...args: unknown[]) => mockInAppSend(...args) })),
}));
jest.mock('@modules/notification/channels/push.channel', () => ({
  PushChannelHandler: jest.fn().mockImplementation(() => ({ send: (...args: unknown[]) => mockPushSend(...args) })),
}));
jest.mock('@modules/notification/channels/sms.channel', () => ({
  SmsChannelHandler: jest.fn().mockImplementation(() => ({ send: (...args: unknown[]) => mockSmsSend(...args) })),
}));

jest.mock('@common/logger/logger', () => ({ logger: { error: jest.fn() } }));

// ─── Imports ──────────────────────────────────────────────────────────────────

import * as notificationService from '../../src/modules/notification/notification.service';
import { DispatchNotificationDto } from '../../src/modules/notification/notification.types';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const makeDto = (overrides: Partial<DispatchNotificationDto> = {}): DispatchNotificationDto => ({
  userId: 'user-123',
  type: 'welcome',
  title: 'Welcome!',
  body: 'Thanks for joining.',
  channels: ['email'],
  ...overrides,
});

const makePaginatedResult = (items: unknown[] = []) => ({
  items,
  total: items.length,
  page: 1,
  pageSize: 20,
  totalPages: 1,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockEmailSend.mockResolvedValue(undefined);
  mockInAppSend.mockResolvedValue(undefined);
  mockPushSend.mockResolvedValue(undefined);
  mockSmsSend.mockResolvedValue(undefined);
  mockIsChannelEnabled.mockResolvedValue(true);
  mockSetSentAt.mockResolvedValue(undefined);
  mockSetErrorMessage.mockResolvedValue(undefined);
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('NotificationService', () => {
  // ── dispatch ───────────────────────────────────────────────────────────────

  describe('dispatch', () => {
    it('creates a DB record and calls the channel handler for each channel', async () => {
      mockCreate.mockResolvedValue({ id: 'notif-1' });
      const dto = makeDto({ channels: ['email'] });

      await notificationService.dispatch(dto);

      expect(mockCreate).toHaveBeenCalledTimes(1);
      expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-123', channel: 'email' }));
      expect(mockEmailSend).toHaveBeenCalledWith(dto);
    });

    it('creates one DB record per channel when multiple channels are specified', async () => {
      mockCreate.mockResolvedValue({ id: 'notif-1' });
      const dto = makeDto({ channels: ['email', 'inapp'] });

      await notificationService.dispatch(dto);

      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(mockEmailSend).toHaveBeenCalledTimes(1);
      expect(mockInAppSend).toHaveBeenCalledTimes(1);
    });

    it('continues dispatching remaining channels when one channel handler throws', async () => {
      mockCreate.mockResolvedValue({ id: 'notif-1' });
      mockEmailSend.mockRejectedValue(new Error('SMTP timeout'));
      const dto = makeDto({ channels: ['email', 'inapp'] });

      // Should not throw — channel failures are swallowed
      await expect(notificationService.dispatch(dto)).resolves.toBeUndefined();

      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(mockInAppSend).toHaveBeenCalledTimes(1);
    });

    it('handles in-app channel dispatch', async () => {
      mockCreate.mockResolvedValue({ id: 'notif-1' });
      const dto = makeDto({ channels: ['inapp'] });

      await notificationService.dispatch(dto);

      expect(mockInAppSend).toHaveBeenCalledWith(dto);
    });

    it('handles push and sms channels', async () => {
      mockCreate.mockResolvedValue({ id: 'notif-1' });
      const dto = makeDto({ channels: ['push', 'sms'] });

      await notificationService.dispatch(dto);

      expect(mockPushSend).toHaveBeenCalledWith(dto);
      expect(mockSmsSend).toHaveBeenCalledWith(dto);
    });
  });

  // ── listNotifications ──────────────────────────────────────────────────────

  describe('listNotifications', () => {
    it('delegates to repository and returns paginated result', async () => {
      const notifications = [{ id: 'n-1', title: 'Welcome!', readAt: null }];
      const paginated = makePaginatedResult(notifications);
      mockFindByUserId.mockResolvedValue(paginated);

      const result = await notificationService.listNotifications('user-123', { page: 1, size: 20 });

      expect(result).toEqual(paginated);
      expect(mockFindByUserId).toHaveBeenCalledWith('user-123', { page: 1, size: 20 });
    });
  });

  // ── markRead ───────────────────────────────────────────────────────────────

  describe('markRead', () => {
    it('delegates to repository markAsRead with id and userId', async () => {
      mockMarkAsRead.mockResolvedValue(undefined);

      await notificationService.markRead('notif-1', 'user-123');

      expect(mockMarkAsRead).toHaveBeenCalledWith('notif-1', 'user-123');
    });
  });

  // ── markAllRead ────────────────────────────────────────────────────────────

  describe('markAllRead', () => {
    it('delegates to repository markAllAsRead with userId', async () => {
      mockMarkAllAsRead.mockResolvedValue(undefined);

      await notificationService.markAllRead('user-123');

      expect(mockMarkAllAsRead).toHaveBeenCalledWith('user-123');
    });
  });

  // ── getUnreadCount ─────────────────────────────────────────────────────────

  describe('getUnreadCount', () => {
    it('returns the unread count from repository', async () => {
      mockCountUnread.mockResolvedValue(7);

      const count = await notificationService.getUnreadCount('user-123');

      expect(count).toBe(7);
      expect(mockCountUnread).toHaveBeenCalledWith('user-123');
    });

    it('returns 0 when no unread notifications', async () => {
      mockCountUnread.mockResolvedValue(0);

      const count = await notificationService.getUnreadCount('user-123');

      expect(count).toBe(0);
    });
  });
});
