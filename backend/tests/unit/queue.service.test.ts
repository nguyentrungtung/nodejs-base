// ─── Mocks must be declared before any imports ───────────────────────────────

const mockGetQueueStats = jest.fn();
const mockGetJob = jest.fn();
const mockRetryJob = jest.fn();
const mockRemoveJob = jest.fn();
const mockDrainQueue = jest.fn();
const mockEnqueue = jest.fn();
const mockListJobs = jest.fn();
const mockRemoveSchedule = jest.fn();
const mockAddSchedule = jest.fn();

const mockFindAll = jest.fn();
const mockFindById = jest.fn();
const mockUpdateCronAndEnabled = jest.fn();

const mockJobReportFindMany = jest.fn();
const mockJobReportCount = jest.fn();
const mockJobReportFindUnique = jest.fn();

jest.mock('@common/queue', () => ({
  jobDispatcher: {
    getQueueStats: (...args: unknown[]) => mockGetQueueStats(...args),
    getJob: (...args: unknown[]) => mockGetJob(...args),
    retryJob: (...args: unknown[]) => mockRetryJob(...args),
    removeJob: (...args: unknown[]) => mockRemoveJob(...args),
    drainQueue: (...args: unknown[]) => mockDrainQueue(...args),
    enqueue: (...args: unknown[]) => mockEnqueue(...args),
    listJobs: (...args: unknown[]) => mockListJobs(...args),
    removeSchedule: (...args: unknown[]) => mockRemoveSchedule(...args),
    addSchedule: (...args: unknown[]) => mockAddSchedule(...args),
  },
  QUEUES: {
    MAIL: 'mail',
    NOTIFICATION: 'notification',
    LOW: 'low',
    EVENT_CALENDAR: 'event-calendar',
    LIFECYCLE: 'lifecycle',
  },
}));

jest.mock('@modules/queue/queue.repository', () => ({
  queueRepository: {
    findAll: (...args: unknown[]) => mockFindAll(...args),
    findById: (...args: unknown[]) => mockFindById(...args),
    updateCronAndEnabled: (...args: unknown[]) => mockUpdateCronAndEnabled(...args),
  },
}));

jest.mock('@common/db/prisma', () => ({
  prisma: {
    jobReport: {
      findMany: (...args: unknown[]) => mockJobReportFindMany(...args),
      count: (...args: unknown[]) => mockJobReportCount(...args),
      findUnique: (...args: unknown[]) => mockJobReportFindUnique(...args),
    },
  },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import * as service from '../../src/modules/queue/queue.service';
import { NotFoundException } from '../../src/common/exception/not-found.exception';
import { UnprocessableException } from '../../src/common/exception/unprocessable.exception';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const makeStats = (name: string) => ({
  name,
  waiting: 0,
  active: 0,
  completed: 10,
  failed: 2,
  delayed: 0,
  paused: false,
});

const MOCK_JOB_FAILED = {
  id: 'job-001',
  name: 'test.job',
  data: {},
  state: 'failed' as const,
  error: 'Something went wrong',
  stacktrace: null,
  createdAt: new Date(),
  processedAt: new Date(),
  finishedAt: new Date(),
};

const MOCK_JOB_ACTIVE = { ...MOCK_JOB_FAILED, id: 'job-002', state: 'active' as const };

const MOCK_SCHEDULED_JOB = {
  id: 'sched-001',
  name: 'nightly-report',
  displayName: 'Nightly Report',
  cronExpression: '0 2 * * *',
  queueName: 'low',
  jobName: 'report.generate-nightly',
  jobData: {},
  enabled: true,
  description: null,
  lastRunAt: null,
  lastRunSuccess: null,
  lastRunError: null,
  nextRunAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('QueueService', () => {
  // ── getOverview ──────────────────────────────────────────────────────────────

  describe('getOverview', () => {
    it('fetches stats for all 6 queues and aggregates totals', async () => {
      const queueNames = ['mail', 'notification', 'low', 'event-calendar', 'lifecycle', 'webhook'];
      mockGetQueueStats.mockImplementation((name: string) =>
        Promise.resolve(makeStats(name)),
      );

      const result = await service.getOverview();

      expect(mockGetQueueStats).toHaveBeenCalledTimes(6);
      queueNames.forEach((q) => expect(mockGetQueueStats).toHaveBeenCalledWith(q));
      expect(result.queues).toHaveLength(6);
      expect(result.totalFailed).toBe(12); // 6 queues × 2 failed each
      expect(result.totalWaiting).toBe(0);
      expect(result.totalActive).toBe(0);
    });
  });

  // ── getJob ───────────────────────────────────────────────────────────────────

  describe('getJob', () => {
    it('returns job when found', async () => {
      mockGetJob.mockResolvedValue(MOCK_JOB_FAILED);

      const result = await service.getJob('mail', 'job-001');

      expect(result).toEqual(MOCK_JOB_FAILED);
    });

    it('throws NotFoundException when job does not exist', async () => {
      mockGetJob.mockResolvedValue(null);

      await expect(service.getJob('mail', 'missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ── retryJob ─────────────────────────────────────────────────────────────────

  describe('retryJob', () => {
    it('calls jobDispatcher.retryJob when job is in failed state', async () => {
      mockGetJob.mockResolvedValue(MOCK_JOB_FAILED);
      mockRetryJob.mockResolvedValue(undefined);

      await service.retryJob('mail', 'job-001');

      expect(mockRetryJob).toHaveBeenCalledWith('mail', 'job-001');
    });

    it('throws NotFoundException when job does not exist', async () => {
      mockGetJob.mockResolvedValue(null);

      await expect(service.retryJob('mail', 'missing')).rejects.toThrow(NotFoundException);
      expect(mockRetryJob).not.toHaveBeenCalled();
    });

    it('throws UnprocessableException when job is not in failed state', async () => {
      mockGetJob.mockResolvedValue(MOCK_JOB_ACTIVE);

      await expect(service.retryJob('mail', 'job-002')).rejects.toThrow(UnprocessableException);
      expect(mockRetryJob).not.toHaveBeenCalled();
    });
  });

  // ── removeJob ────────────────────────────────────────────────────────────────

  describe('removeJob', () => {
    it('calls jobDispatcher.removeJob when job is found', async () => {
      mockGetJob.mockResolvedValue(MOCK_JOB_FAILED);
      mockRemoveJob.mockResolvedValue(undefined);

      await service.removeJob('mail', 'job-001');

      expect(mockRemoveJob).toHaveBeenCalledWith('mail', 'job-001');
    });

    it('throws NotFoundException when job does not exist', async () => {
      mockGetJob.mockResolvedValue(null);

      await expect(service.removeJob('mail', 'missing')).rejects.toThrow(NotFoundException);
      expect(mockRemoveJob).not.toHaveBeenCalled();
    });
  });

  // ── listScheduledJobs ────────────────────────────────────────────────────────

  describe('listScheduledJobs', () => {
    it('delegates to queueRepository.findAll', async () => {
      mockFindAll.mockResolvedValue([MOCK_SCHEDULED_JOB]);

      const result = await service.listScheduledJobs();

      expect(mockFindAll).toHaveBeenCalled();
      expect(result).toEqual([MOCK_SCHEDULED_JOB]);
    });
  });

  // ── getScheduledJob ──────────────────────────────────────────────────────────

  describe('getScheduledJob', () => {
    it('returns the job when found', async () => {
      mockFindById.mockResolvedValue(MOCK_SCHEDULED_JOB);

      const result = await service.getScheduledJob('sched-001');

      expect(result).toEqual(MOCK_SCHEDULED_JOB);
    });

    it('throws NotFoundException when job does not exist', async () => {
      mockFindById.mockResolvedValue(null);

      await expect(service.getScheduledJob('unknown')).rejects.toThrow(NotFoundException);
    });
  });

  // ── updateScheduledJob ───────────────────────────────────────────────────────

  describe('updateScheduledJob', () => {
    it('updates the job and returns updated record when found', async () => {
      const updated = { ...MOCK_SCHEDULED_JOB, enabled: false };
      mockFindById.mockResolvedValue(MOCK_SCHEDULED_JOB);
      mockUpdateCronAndEnabled.mockResolvedValue(updated);

      const result = await service.updateScheduledJob('sched-001', { enabled: false });

      expect(mockUpdateCronAndEnabled).toHaveBeenCalledWith('sched-001', { enabled: false });
      expect(result.enabled).toBe(false);
    });

    it('throws NotFoundException when job does not exist', async () => {
      mockFindById.mockResolvedValue(null);

      await expect(service.updateScheduledJob('unknown', { enabled: false })).rejects.toThrow(NotFoundException);
      expect(mockUpdateCronAndEnabled).not.toHaveBeenCalled();
    });
  });

  // ── triggerScheduledJob ──────────────────────────────────────────────────────

  describe('triggerScheduledJob', () => {
    it('enqueues the job as high-priority and returns the jobId', async () => {
      mockFindById.mockResolvedValue(MOCK_SCHEDULED_JOB);
      mockEnqueue.mockResolvedValue('job-xyz');

      const result = await service.triggerScheduledJob('sched-001');

      expect(mockEnqueue).toHaveBeenCalledWith(
        MOCK_SCHEDULED_JOB.queueName,
        MOCK_SCHEDULED_JOB.jobName,
        MOCK_SCHEDULED_JOB.jobData,
        { priority: 'high' },
      );
      expect(result).toEqual({ jobId: 'job-xyz' });
    });

    it('throws NotFoundException when scheduled job does not exist', async () => {
      mockFindById.mockResolvedValue(null);

      await expect(service.triggerScheduledJob('unknown')).rejects.toThrow(NotFoundException);
      expect(mockEnqueue).not.toHaveBeenCalled();
    });
  });
});
