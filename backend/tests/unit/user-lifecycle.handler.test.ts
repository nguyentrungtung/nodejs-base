// ─── Mocks must be declared before any imports ───────────────────────────────

const mockUserFindMany = jest.fn();
const mockUserUpdate = jest.fn();
const mockEnqueue = jest.fn();
const mockRecordRun = jest.fn();

const mockSettingFindUnique = jest.fn();

jest.mock('@common/db/prisma', () => ({
  prisma: {
    user: {
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
      update: (...args: unknown[]) => mockUserUpdate(...args),
    },
    setting: {
      findUnique: (...args: unknown[]) => mockSettingFindUnique(...args),
    },
  },
}));

jest.mock('@common/queue', () => ({
  jobDispatcher: {
    enqueue: (...args: unknown[]) => mockEnqueue(...args),
  },
  QUEUES: {
    MAIL: 'mail',
    NOTIFICATION: 'notification',
    LOW: 'low',
    EVENT_CALENDAR: 'event-calendar',
    LIFECYCLE: 'lifecycle',
  },
}));

jest.mock('../../src/jobs/scheduler-registry', () => ({
  schedulerRegistry: {
    recordRun: (...args: unknown[]) => mockRecordRun(...args),
  },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import { evaluateUserLifecycle } from '../../src/jobs/handlers/user-lifecycle.handler';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const now = new Date();
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

// Verified, logged in recently — should NOT be deactivated
const COMPLIANT_USER = {
  id: 'user-good',
  emailVerified: true,
  createdAt: daysAgo(60),
  lastLoginAt: daysAgo(1),
  status: 'active',
};

// Unverified and created 10 days ago (> 7-day grace) — should be deactivated
const UNVERIFIED_PAST_GRACE = {
  id: 'user-unverified',
  emailVerified: false,
  createdAt: daysAgo(10),
  lastLoginAt: daysAgo(1),
  status: 'active',
};

// Verified but has not logged in for 200 days (> 180-day threshold) — should be deactivated
const LONG_INACTIVE = {
  id: 'user-inactive',
  emailVerified: true,
  createdAt: daysAgo(365),
  lastLoginAt: daysAgo(200),
  status: 'active',
};

beforeEach(() => {
  jest.clearAllMocks();
  // mockReset clears the mockResolvedValueOnce queue so leftovers from one test
  // don't contaminate the next (clearAllMocks only clears calls/results, not the queue).
  mockUserFindMany.mockReset();
  mockUserUpdate.mockResolvedValue({});
  mockEnqueue.mockResolvedValue('notif-job-id');
  mockRecordRun.mockResolvedValue(undefined);
  mockSettingFindUnique.mockResolvedValue(null); // use handler defaults (7 days grace, 180 days inactivity)
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('evaluateUserLifecycle', () => {
  // ── Deactivation: unverified past grace ──────────────────────────────────────

  describe('unverified users past grace period', () => {
    it('deactivates user and enqueues account-deactivated notification', async () => {
      mockUserFindMany
        .mockResolvedValueOnce([UNVERIFIED_PAST_GRACE])
        .mockResolvedValueOnce([]); // signals end of batch

      await evaluateUserLifecycle();

      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: 'user-unverified' },
        data: { status: 'inactive', updatedBy: 'system' },
      });
      expect(mockEnqueue).toHaveBeenCalledWith(
        'notification',
        'notification.account-deactivated',
        { userId: 'user-unverified' },
      );
      expect(mockRecordRun).toHaveBeenCalledWith('user-lifecycle', true);
    });
  });

  // ── Deactivation: long inactivity ────────────────────────────────────────────

  describe('users inactive beyond threshold', () => {
    it('deactivates user who has not logged in for more than 180 days', async () => {
      mockUserFindMany
        .mockResolvedValueOnce([LONG_INACTIVE])
        .mockResolvedValueOnce([]);

      await evaluateUserLifecycle();

      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: 'user-inactive' },
        data: { status: 'inactive', updatedBy: 'system' },
      });
      expect(mockEnqueue).toHaveBeenCalledTimes(1);
    });
  });

  // ── No deactivation for compliant user ───────────────────────────────────────

  describe('compliant users', () => {
    it('does not deactivate a verified, recently-active user', async () => {
      mockUserFindMany
        .mockResolvedValueOnce([COMPLIANT_USER])
        .mockResolvedValueOnce([]);

      await evaluateUserLifecycle();

      expect(mockUserUpdate).not.toHaveBeenCalled();
      expect(mockEnqueue).not.toHaveBeenCalled();
      expect(mockRecordRun).toHaveBeenCalledWith('user-lifecycle', true);
    });
  });

  // ── Mixed batch ──────────────────────────────────────────────────────────────

  describe('mixed batch with compliant and non-compliant users', () => {
    it('deactivates only non-compliant users in the same batch', async () => {
      mockUserFindMany
        .mockResolvedValueOnce([COMPLIANT_USER, UNVERIFIED_PAST_GRACE, LONG_INACTIVE])
        .mockResolvedValueOnce([]);

      await evaluateUserLifecycle();

      expect(mockUserUpdate).toHaveBeenCalledTimes(2);
      expect(mockEnqueue).toHaveBeenCalledTimes(2);
      expect(mockUserUpdate).not.toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'user-good' } }),
      );
    });
  });

  // ── Error handling ───────────────────────────────────────────────────────────

  describe('error handling', () => {
    it('records failure with error message and rethrows when DB call fails', async () => {
      mockUserFindMany.mockRejectedValue(new Error('DB error'));

      await expect(evaluateUserLifecycle()).rejects.toThrow('DB error');

      expect(mockRecordRun).toHaveBeenCalledWith('user-lifecycle', false, 'DB error');
    });
  });
});
