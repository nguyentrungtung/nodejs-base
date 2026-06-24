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
  });
});
