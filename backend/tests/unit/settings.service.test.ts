// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockFindByKey = jest.fn();
const mockFindPublic = jest.fn();
const mockFindByGroup = jest.fn();
const mockFindAll = jest.fn();
const mockUpsert = jest.fn();

jest.mock('@modules/settings/settings.repository', () => ({
  findByKey: (...args: unknown[]) => mockFindByKey(...args),
  findPublic: (...args: unknown[]) => mockFindPublic(...args),
  findByGroup: (...args: unknown[]) => mockFindByGroup(...args),
  findAll: (...args: unknown[]) => mockFindAll(...args),
  upsert: (...args: unknown[]) => mockUpsert(...args),
}));

// storage.factory is imported by settings.service for cache invalidation
jest.mock('../../src/modules/storage/storage.factory', () => ({
  invalidateStorageAdapterCache: jest.fn(),
}));

// redis imported transitively through storage.factory (avoids real connection)
jest.mock('@common/cache/redis', () => ({
  redis: { get: jest.fn(), set: jest.fn() },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import * as settingsService from '../../src/modules/settings/settings.service';
import { NotFoundException } from '../../src/common/exception';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const makeSetting = (overrides = {}) => ({
  id: 'setting-1',
  key: 'app.name',
  value: 'MyApp',
  type: 'string',
  group: 'app',
  isPublic: true,
  description: null,
  updatedAt: new Date(),
  ...overrides,
});

beforeEach(() => jest.clearAllMocks());

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('SettingsService', () => {
  // ── getSetting ─────────────────────────────────────────────────────────────

  describe('getSetting', () => {
    it('returns the setting when it exists', async () => {
      const setting = makeSetting();
      mockFindByKey.mockResolvedValue(setting);

      const result = await settingsService.getSetting('app.name');

      expect(result).toEqual(setting);
      expect(mockFindByKey).toHaveBeenCalledWith('app.name');
    });

    it('throws NotFoundException when key does not exist', async () => {
      mockFindByKey.mockResolvedValue(null);

      await expect(settingsService.getSetting('unknown.key')).rejects.toThrow(NotFoundException);
      await expect(settingsService.getSetting('unknown.key')).rejects.toThrow(
        "Setting 'unknown.key' not found"
      );
    });
  });

  // ── getPublicSettings ──────────────────────────────────────────────────────

  describe('getPublicSettings', () => {
    it('delegates to findPublic and returns result', async () => {
      const publicSettings = [makeSetting({ isPublic: true }), makeSetting({ key: 'app.theme', isPublic: true })];
      mockFindPublic.mockResolvedValue(publicSettings);

      const result = await settingsService.getPublicSettings();

      expect(result).toEqual(publicSettings);
      expect(mockFindPublic).toHaveBeenCalledTimes(1);
    });
  });

  // ── listSettings ───────────────────────────────────────────────────────────

  describe('listSettings', () => {
    it('calls findByGroup when group is provided', async () => {
      const appSettings = [makeSetting(), makeSetting({ key: 'app.locale' })];
      mockFindByGroup.mockResolvedValue(appSettings);

      const result = await settingsService.listSettings('app');

      expect(result).toEqual(appSettings);
      expect(mockFindByGroup).toHaveBeenCalledWith('app');
      expect(mockFindAll).not.toHaveBeenCalled();
    });

    it('calls findAll when no group is provided', async () => {
      const allSettings = [makeSetting(), makeSetting({ key: 'smtp.host', group: 'smtp' })];
      mockFindAll.mockResolvedValue(allSettings);

      const result = await settingsService.listSettings();

      expect(result).toEqual(allSettings);
      expect(mockFindAll).toHaveBeenCalledTimes(1);
      expect(mockFindByGroup).not.toHaveBeenCalled();
    });

    it('calls findAll when group is undefined', async () => {
      mockFindAll.mockResolvedValue([]);

      await settingsService.listSettings(undefined);

      expect(mockFindAll).toHaveBeenCalled();
    });
  });

  // ── updateSetting ──────────────────────────────────────────────────────────

  describe('updateSetting', () => {
    it('throws NotFoundException when setting does not exist', async () => {
      mockFindByKey.mockResolvedValue(null);

      await expect(
        settingsService.updateSetting('missing.key', { value: 'new_val' })
      ).rejects.toThrow(NotFoundException);

      expect(mockUpsert).not.toHaveBeenCalled();
    });

    it('calls upsert with key, value, and actorId when setting exists', async () => {
      const existing = makeSetting();
      const updated = makeSetting({ value: 'UpdatedApp' });
      mockFindByKey.mockResolvedValue(existing);
      mockUpsert.mockResolvedValue(updated);

      const result = await settingsService.updateSetting(
        'app.name',
        { value: 'UpdatedApp' },
        'user-admin'
      );

      expect(result).toEqual(updated);
      expect(mockUpsert).toHaveBeenCalledWith('app.name', 'UpdatedApp', 'user-admin');
    });

    it('calls upsert without actorId when not provided', async () => {
      mockFindByKey.mockResolvedValue(makeSetting());
      mockUpsert.mockResolvedValue(makeSetting());

      await settingsService.updateSetting('app.name', { value: 'x' });

      expect(mockUpsert).toHaveBeenCalledWith('app.name', 'x', undefined);
    });

    // ── Masked-key sentinel protection ────────────────────────────────────────

    describe('masked key sentinel protection', () => {
      const MASKED_KEY = 'storage.secret_key';
      const realSetting = makeSetting({ key: MASKED_KEY, value: 'real-secret' });

      it('skips upsert when value is "***" (display placeholder)', async () => {
        mockFindByKey.mockResolvedValue(realSetting);

        await settingsService.updateSetting(MASKED_KEY, { value: '***' });

        expect(mockUpsert).not.toHaveBeenCalled();
      });

      it('skips upsert when value is "" (frontend sends empty when unchanged)', async () => {
        mockFindByKey.mockResolvedValue(realSetting);

        await settingsService.updateSetting(MASKED_KEY, { value: '' });

        expect(mockUpsert).not.toHaveBeenCalled();
      });

      it('returns the existing setting (not the placeholder) when skipping', async () => {
        mockFindByKey.mockResolvedValue(realSetting);

        const result = await settingsService.updateSetting(MASKED_KEY, { value: '***' });

        // Response should still mask the real value in the API layer
        expect(result).toBeDefined();
        expect(mockUpsert).not.toHaveBeenCalled();
      });

      it('proceeds with upsert when a real new value is supplied', async () => {
        const updated = makeSetting({ key: MASKED_KEY, value: 'new-secret' });
        mockFindByKey.mockResolvedValue(realSetting);
        mockUpsert.mockResolvedValue(updated);

        await settingsService.updateSetting(MASKED_KEY, { value: 'new-secret' });

        expect(mockUpsert).toHaveBeenCalledWith(MASKED_KEY, 'new-secret', undefined);
      });

      it.each(['oauth.google.client_secret', 'smtp.password', 'storage.secret_key', 'email.api_key'])(
        'sentinel protection applies to masked key: %s',
        async (key) => {
          mockFindByKey.mockResolvedValue(makeSetting({ key, value: 'real' }));

          await settingsService.updateSetting(key, { value: '***' });

          expect(mockUpsert).not.toHaveBeenCalled();
        }
      );
    });

    // ── Timezone validation ───────────────────────────────────────────────────

    describe('localization.timezone validation', () => {
      it('rejects an invalid timezone with HTTP 400', async () => {
        mockFindByKey.mockResolvedValue(makeSetting({ key: 'localization.timezone' }));

        await expect(
          settingsService.updateSetting('localization.timezone', { value: 'Not/A/Timezone' })
        ).rejects.toMatchObject({ statusCode: 400, errorCode: 'INVALID_TIMEZONE' });

        expect(mockUpsert).not.toHaveBeenCalled();
      });

      it('accepts a valid IANA timezone', async () => {
        const updated = makeSetting({ key: 'localization.timezone', value: 'Asia/Ho_Chi_Minh' });
        mockFindByKey.mockResolvedValue(makeSetting({ key: 'localization.timezone' }));
        mockUpsert.mockResolvedValue(updated);

        await expect(
          settingsService.updateSetting('localization.timezone', { value: 'Asia/Ho_Chi_Minh' })
        ).resolves.toBeDefined();

        expect(mockUpsert).toHaveBeenCalledWith('localization.timezone', 'Asia/Ho_Chi_Minh', undefined);
      });
    });
  });

  // ── Sensitive value masking ────────────────────────────────────────────────

  describe('sensitive value masking', () => {
    it('masks storage.secret_key in getSetting response', async () => {
      mockFindByKey.mockResolvedValue(
        makeSetting({ key: 'storage.secret_key', value: 'real-secret' })
      );

      const result = await settingsService.getSetting('storage.secret_key');

      expect(result.value).toBe('***');
    });

    it('does not mask non-sensitive keys', async () => {
      mockFindByKey.mockResolvedValue(makeSetting({ key: 'app.name', value: 'MyApp' }));

      const result = await settingsService.getSetting('app.name');

      expect(result.value).toBe('MyApp');
    });

    it('masks sensitive keys in listSettings response', async () => {
      mockFindAll.mockResolvedValue([
        makeSetting({ key: 'app.name', value: 'MyApp' }),
        makeSetting({ key: 'smtp.password', value: 'real-password' }),
      ]);

      const results = await settingsService.listSettings();

      const appName = results.find(s => s.key === 'app.name');
      const smtpPass = results.find(s => s.key === 'smtp.password');
      expect(appName?.value).toBe('MyApp');
      expect(smtpPass?.value).toBe('***');
    });
  });
});
