// ─── Mocks must be declared before any imports ───────────────────────────────

const mockFindByMonth = jest.fn();
const mockFindByIdAndUserId = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockSoftDelete = jest.fn();
const mockGetNotificationSetting = jest.fn();
const mockUpsertNotificationSetting = jest.fn();
const mockFindPendingNotifications = jest.fn();
const mockFindNotificationByIdAndUserId = jest.fn();
const mockDismissNotification = jest.fn();
const mockDeletePendingNotificationsForEvent = jest.fn();

jest.mock('@modules/event-calendar/event-calendar.repository', () => ({
  findByMonth: (...args: unknown[]) => mockFindByMonth(...args),
  findByIdAndUserId: (...args: unknown[]) => mockFindByIdAndUserId(...args),
  create: (...args: unknown[]) => mockCreate(...args),
  update: (...args: unknown[]) => mockUpdate(...args),
  softDelete: (...args: unknown[]) => mockSoftDelete(...args),
  getNotificationSetting: (...args: unknown[]) => mockGetNotificationSetting(...args),
  upsertNotificationSetting: (...args: unknown[]) => mockUpsertNotificationSetting(...args),
  findPendingNotifications: (...args: unknown[]) => mockFindPendingNotifications(...args),
  findNotificationByIdAndUserId: (...args: unknown[]) => mockFindNotificationByIdAndUserId(...args),
  dismissNotification: (...args: unknown[]) => mockDismissNotification(...args),
  deletePendingNotificationsForEvent: (...args: unknown[]) => mockDeletePendingNotificationsForEvent(...args),
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import * as service from '../../src/modules/event-calendar/event-calendar.service';
import { NotFoundException } from '../../src/common/exception/not-found.exception';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const USER_ID = 'user-abc';
const EVENT_ID = 'event-001';
const NOTIF_ID = 'notif-001';

const MOCK_EVENT_SUMMARY = {
  id: EVENT_ID,
  title: 'Team Meeting',
  colorTag: 'blue',
  eventDate: '2026-07-10',
  timeOfDay: '09:00',
  description: null,
};

const MOCK_EVENT_DETAIL = {
  ...MOCK_EVENT_SUMMARY,
  createdAt: new Date('2026-07-01'),
  updatedAt: new Date('2026-07-01'),
};

const MOCK_NOTIFICATION = {
  id: NOTIF_ID,
  triggerType: 'day_of',
  triggeredAt: new Date('2026-07-10'),
  event: {
    id: EVENT_ID,
    title: 'Team Meeting',
    colorTag: 'blue',
    eventDate: '2026-07-10',
    timeOfDay: '09:00',
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  // Default: notification settings exist and scanning is disabled to keep tests focused
  mockGetNotificationSetting.mockResolvedValue({ advanceDays: 3, isEnabled: false });
  mockUpsertNotificationSetting.mockResolvedValue({ advanceDays: 3, isEnabled: true });
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('EventCalendarService', () => {
  // ── listEventsByMonth ────────────────────────────────────────────────────────

  describe('listEventsByMonth', () => {
    it('calls repository with correctly parsed year and month from "YYYY-MM" string', async () => {
      mockFindByMonth.mockResolvedValue([MOCK_EVENT_SUMMARY]);

      const result = await service.listEventsByMonth(USER_ID, '2026-07');

      expect(mockFindByMonth).toHaveBeenCalledWith(USER_ID, 2026, 7);
      expect(result).toEqual([MOCK_EVENT_SUMMARY]);
    });

    it('passes year=2026, month=1 when given "2026-01"', async () => {
      mockFindByMonth.mockResolvedValue([]);

      await service.listEventsByMonth(USER_ID, '2026-01');

      expect(mockFindByMonth).toHaveBeenCalledWith(USER_ID, 2026, 1);
    });

    it('returns empty array when no events exist for the month', async () => {
      mockFindByMonth.mockResolvedValue([]);

      const result = await service.listEventsByMonth(USER_ID, '2026-07');

      expect(result).toEqual([]);
    });
  });

  // ── getEvent ─────────────────────────────────────────────────────────────────

  describe('getEvent', () => {
    it('returns the event when found', async () => {
      mockFindByIdAndUserId.mockResolvedValue(MOCK_EVENT_DETAIL);

      const result = await service.getEvent(EVENT_ID, USER_ID);

      expect(mockFindByIdAndUserId).toHaveBeenCalledWith(EVENT_ID, USER_ID);
      expect(result).toEqual(MOCK_EVENT_DETAIL);
    });

    it('throws NotFoundException when event is not found', async () => {
      mockFindByIdAndUserId.mockResolvedValue(null);

      await expect(service.getEvent(EVENT_ID, USER_ID)).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when event belongs to a different user (ownership check via repo null return)', async () => {
      // Repository returns null when userId does not match
      mockFindByIdAndUserId.mockResolvedValue(null);

      await expect(service.getEvent(EVENT_ID, 'other-user')).rejects.toThrow(NotFoundException);
    });
  });

  // ── createEvent ──────────────────────────────────────────────────────────────

  describe('createEvent', () => {
    it('delegates to repository and returns the created event', async () => {
      mockCreate.mockResolvedValue(MOCK_EVENT_DETAIL);

      const dto = { title: 'Team Meeting', colorTag: 'blue', eventDate: '2026-07-10' };
      const result = await service.createEvent(USER_ID, dto);

      expect(mockCreate).toHaveBeenCalledWith(USER_ID, dto);
      expect(result).toEqual(MOCK_EVENT_DETAIL);
    });
  });

  // ── updateEvent ──────────────────────────────────────────────────────────────

  describe('updateEvent', () => {
    it('updates and returns the event when user owns it', async () => {
      mockFindByIdAndUserId.mockResolvedValue(MOCK_EVENT_DETAIL);
      const updatedEvent = { ...MOCK_EVENT_DETAIL, title: 'Updated Meeting' };
      mockUpdate.mockResolvedValue(updatedEvent);

      const dto = { title: 'Updated Meeting' };
      const result = await service.updateEvent(EVENT_ID, USER_ID, dto);

      expect(mockFindByIdAndUserId).toHaveBeenCalledWith(EVENT_ID, USER_ID);
      expect(mockUpdate).toHaveBeenCalledWith(EVENT_ID, dto);
      expect(result.title).toBe('Updated Meeting');
    });

    it('throws NotFoundException when event is not owned by the user', async () => {
      mockFindByIdAndUserId.mockResolvedValue(null);

      await expect(
        service.updateEvent(EVENT_ID, 'other-user', { title: 'Hacked' }),
      ).rejects.toThrow(NotFoundException);

      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  // ── deleteEvent ──────────────────────────────────────────────────────────────

  describe('deleteEvent', () => {
    it('soft-deletes the event when user owns it', async () => {
      mockFindByIdAndUserId.mockResolvedValue(MOCK_EVENT_DETAIL);
      mockSoftDelete.mockResolvedValue(undefined);

      await service.deleteEvent(EVENT_ID, USER_ID);

      expect(mockFindByIdAndUserId).toHaveBeenCalledWith(EVENT_ID, USER_ID);
      expect(mockSoftDelete).toHaveBeenCalledWith(EVENT_ID);
    });

    it('throws NotFoundException when event is not owned by the user', async () => {
      mockFindByIdAndUserId.mockResolvedValue(null);

      await expect(service.deleteEvent(EVENT_ID, 'other-user')).rejects.toThrow(NotFoundException);

      expect(mockSoftDelete).not.toHaveBeenCalled();
    });
  });

  // ── getPendingNotifications ───────────────────────────────────────────────────

  describe('getPendingNotifications', () => {
    it('returns list from repository', async () => {
      mockFindPendingNotifications.mockResolvedValue([MOCK_NOTIFICATION]);

      const result = await service.getPendingNotifications(USER_ID);

      expect(mockFindPendingNotifications).toHaveBeenCalledWith(USER_ID);
      expect(result).toEqual([MOCK_NOTIFICATION]);
    });

    it('returns empty array when no pending notifications', async () => {
      mockFindPendingNotifications.mockResolvedValue([]);

      const result = await service.getPendingNotifications(USER_ID);

      expect(result).toEqual([]);
    });
  });

  // ── dismissNotification ───────────────────────────────────────────────────────

  describe('dismissNotification', () => {
    it('dismisses the notification when it exists and belongs to the user', async () => {
      mockFindNotificationByIdAndUserId.mockResolvedValue(MOCK_NOTIFICATION);
      mockDismissNotification.mockResolvedValue(undefined);

      await service.dismissNotification(NOTIF_ID, USER_ID);

      expect(mockFindNotificationByIdAndUserId).toHaveBeenCalledWith(NOTIF_ID, USER_ID);
      expect(mockDismissNotification).toHaveBeenCalledWith(NOTIF_ID, USER_ID);
    });

    it('throws NotFoundException when notification not found', async () => {
      mockFindNotificationByIdAndUserId.mockResolvedValue(null);

      await expect(service.dismissNotification(NOTIF_ID, USER_ID)).rejects.toThrow(NotFoundException);

      expect(mockDismissNotification).not.toHaveBeenCalled();
    });
  });

  // ── getNotificationSettings ───────────────────────────────────────────────────

  describe('getNotificationSettings', () => {
    it('returns the stored settings when a row exists', async () => {
      mockGetNotificationSetting.mockResolvedValue({ advanceDays: 5, isEnabled: true });

      const result = await service.getNotificationSettings(USER_ID);

      expect(result).toEqual({ advanceDays: 5, isEnabled: true });
    });

    it('returns default { advanceDays: 3, isEnabled: true } when no row exists', async () => {
      mockGetNotificationSetting.mockResolvedValue(null);

      const result = await service.getNotificationSettings(USER_ID);

      expect(result).toEqual({ advanceDays: 3, isEnabled: true });
    });
  });

  // ── updateNotificationSettings ────────────────────────────────────────────────

  describe('updateNotificationSettings', () => {
    it('delegates to repository upsert and returns result', async () => {
      const dto = { advanceDays: 10 as const, isEnabled: false };
      mockUpsertNotificationSetting.mockResolvedValue(dto);

      const result = await service.updateNotificationSettings(USER_ID, dto);

      expect(mockUpsertNotificationSetting).toHaveBeenCalledWith(USER_ID, dto);
      expect(result).toEqual(dto);
    });
  });
});
