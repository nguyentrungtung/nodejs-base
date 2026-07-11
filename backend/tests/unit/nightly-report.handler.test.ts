// ─── Mocks must be declared before any imports ───────────────────────────────

const mockUserCount = jest.fn();
const mockJobReportCreate = jest.fn();
const mockGetQueueStats = jest.fn();
const mockRecordRun = jest.fn();

const mockEventCount = jest.fn();

jest.mock('@common/db/prisma', () => ({
  prisma: {
    user: {
      count: (...args: unknown[]) => mockUserCount(...args),
    },
    jobReport: {
      create: (...args: unknown[]) => mockJobReportCreate(...args),
    },
    event: {
      count: (...args: unknown[]) => mockEventCount(...args),
    },
  },
}));

jest.mock('@common/queue', () => ({
  jobDispatcher: {
    getQueueStats: (...args: unknown[]) => mockGetQueueStats(...args),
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

import { generateNightlyReport } from '../../src/jobs/handlers/nightly-report.handler';

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockEventCount.mockResolvedValue(0);
});

describe('generateNightlyReport', () => {
  it('creates a nightly JobReport with aggregated payload and records success', async () => {
    mockUserCount
      .mockResolvedValueOnce(500) // active users
      .mockResolvedValueOnce(12); // new users last 24h
    mockGetQueueStats
      .mockResolvedValueOnce({ failed: 3 }) // mail queue
      .mockResolvedValueOnce({ failed: 1 }); // notification queue
    mockJobReportCreate.mockResolvedValue({});
    mockRecordRun.mockResolvedValue(undefined);

    await generateNightlyReport();

    expect(mockJobReportCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reportType: 'nightly-summary',
          generatedBy: 'scheduled',
          payload: expect.objectContaining({
            activeUsers: 500,
            newUsers24h: 12,
            failedJobCount: 4,
          }),
        }),
      }),
    );
    expect(mockRecordRun).toHaveBeenCalledWith('nightly-report', true);
  });

  it('sums failed counts from both mail and notification queues', async () => {
    mockUserCount.mockResolvedValue(0);
    mockGetQueueStats
      .mockResolvedValueOnce({ failed: 7 })
      .mockResolvedValueOnce({ failed: 3 });
    mockJobReportCreate.mockResolvedValue({});
    mockRecordRun.mockResolvedValue(undefined);

    await generateNightlyReport();

    const createCall = mockJobReportCreate.mock.calls[0][0];
    expect(createCall.data.payload.failedJobCount).toBe(10);
  });

  it('records failure with error message and rethrows when DB call fails', async () => {
    mockUserCount.mockRejectedValue(new Error('DB down'));
    // Must set up getQueueStats or undefined.then() throws synchronously before
    // Promise.all runs, creating unhandled rejections from the user.count promises.
    mockGetQueueStats.mockResolvedValue({ failed: 0 });
    mockRecordRun.mockResolvedValue(undefined);

    await expect(generateNightlyReport()).rejects.toThrow('DB down');

    expect(mockJobReportCreate).not.toHaveBeenCalled();
    expect(mockRecordRun).toHaveBeenCalledWith('nightly-report', false, 'DB down');
  });
});
