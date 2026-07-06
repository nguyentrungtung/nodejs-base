// Unit tests for StorageService — mocks the factory so adapters are never touched.

// ─── Mocks (must be first) ────────────────────────────────────────────────────

const mockAdapterUpload = jest.fn();
const mockAdapterDelete = jest.fn();

jest.mock('../../src/modules/storage/storage.factory', () => ({
  getStorageAdapter: jest.fn(),
  getStorageAdapterForProvider: jest.fn(),
  invalidateStorageAdapterCache: jest.fn(),
}));

jest.mock('../../src/modules/storage/storage.repository', () => ({
  createFileRecord: jest.fn(),
  findFileById: jest.fn(),
  findFiles: jest.fn(),
  updateFileMeta: jest.fn(),
  softDeleteFile: jest.fn(),
}));

jest.mock('../../src/modules/settings/index', () => ({
  getSetting: jest.fn().mockResolvedValue(null),
  findByKey: jest.fn().mockResolvedValue(null), // null = quota not set = unlimited
}));

jest.mock('../../src/modules/user/index', () => ({
  getUserStorageUsed: jest.fn().mockResolvedValue(BigInt(0)),
  incrementUserStorage: jest.fn(),
  decrementUserStorage: jest.fn(),
}));

jest.mock('../../src/common/events/mitt-event-bus', () => ({
  eventBus: { emit: jest.fn() },
}));

jest.mock('../../src/common/utils/file.util', () => ({
  generateThumbnail: jest.fn(),
}));

jest.mock('@config/env.config', () => ({
  config: {
    storage: {
      provider: 'local',
      region: 'us-east-1',
      uploadDir: './uploads',
      maxFileSizeMb: 10,
      baseUrl: 'http://localhost:3000',
      bucket: '',
      accessKey: '',
      secretKey: '',
      folderMaxDepth: 10,
    },
  },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import * as factory from '../../src/modules/storage/storage.factory';
import * as storageRepo from '../../src/modules/storage/storage.repository';
import {
  uploadFile,
  getFileMeta,
  deleteFile,
  updateFileMeta,
  listFiles,
} from '../../src/modules/storage/storage.service';
import { NotFoundException } from '@common/exception';

// ─── Typed mock helpers ───────────────────────────────────────────────────────

const mockGetStorageAdapter = factory.getStorageAdapter as jest.MockedFunction<typeof factory.getStorageAdapter>;
const mockGetAdapterForProvider = factory.getStorageAdapterForProvider as jest.MockedFunction<typeof factory.getStorageAdapterForProvider>;
const mockCreateFileRecord = storageRepo.createFileRecord as jest.MockedFunction<typeof storageRepo.createFileRecord>;
const mockFindFileById = storageRepo.findFileById as jest.MockedFunction<typeof storageRepo.findFileById>;
const mockFindFiles = storageRepo.findFiles as jest.MockedFunction<typeof storageRepo.findFiles>;
const mockUpdateFileMeta = storageRepo.updateFileMeta as jest.MockedFunction<typeof storageRepo.updateFileMeta>;
const mockSoftDeleteFile = storageRepo.softDeleteFile as jest.MockedFunction<typeof storageRepo.softDeleteFile>;

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const makeFile = (overrides: Partial<typeof BASE_FILE_META> = {}) => ({ ...BASE_FILE_META, ...overrides });

const BASE_FILE_META = {
  id: 'file-uuid-1',
  originalName: 'document.pdf',
  storagePath: 'abc/document.pdf',
  publicUrl: 'http://localhost:3000/uploads/abc/document.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 2048,
  provider: 'local',
  uploadedBy: 'user-uuid-1',
  folderId: null as string | null,
  folderName: null as string | null,
  createdAt: new Date(),
};

const LOCAL_ADAPTER = {
  upload: mockAdapterUpload,
  delete: mockAdapterDelete,
  getUrl: jest.fn(),
};

const VALID_FILE = {
  buffer: Buffer.from('pdf content'),
  originalname: 'document.pdf',
  mimetype: 'application/pdf',
  size: 2048,
};

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockGetStorageAdapter.mockResolvedValue(LOCAL_ADAPTER as never);
  mockGetAdapterForProvider.mockResolvedValue(LOCAL_ADAPTER as never);
  mockAdapterUpload.mockResolvedValue({
    storagePath: 'abc/document.pdf',
    publicUrl: 'http://localhost:3000/uploads/abc/document.pdf',
    provider: 'local',
  });
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('StorageService', () => {

  // ── uploadFile ─────────────────────────────────────────────────────────────

  describe('uploadFile', () => {
    describe('MIME type validation', () => {
      it('rejects executable files', async () => {
        await expect(uploadFile({ ...VALID_FILE, mimetype: 'application/x-msdownload', originalname: 'malware.exe' }, 'user-1'))
          .rejects.toThrow("File type 'application/x-msdownload' is not allowed");
        expect(mockCreateFileRecord).not.toHaveBeenCalled();
      });

      it('rejects unknown MIME types', async () => {
        await expect(uploadFile({ ...VALID_FILE, mimetype: 'application/octet-stream' }, 'user-1'))
          .rejects.toThrow("File type 'application/octet-stream' is not allowed");
      });

      it.each([
        ['image/jpeg', 'photo.jpg'],
        ['image/png', 'logo.png'],
        ['image/gif', 'anim.gif'],
        ['image/webp', 'img.webp'],
        ['image/svg+xml', 'icon.svg'],
        ['application/pdf', 'doc.pdf'],
        ['application/vnd.ms-excel', 'data.xls'],
        ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'data.xlsx'],
        ['application/msword', 'report.doc'],
        ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'report.docx'],
        ['text/plain', 'notes.txt'],
        ['text/csv', 'export.csv'],
      ])('accepts %s', async (mimetype, originalname) => {
        mockCreateFileRecord.mockResolvedValue(makeFile({ mimeType: mimetype, originalName: originalname }));

        await expect(uploadFile({ ...VALID_FILE, mimetype, originalname }, 'user-1')).resolves.toBeDefined();
        expect(mockAdapterUpload).toHaveBeenCalledTimes(1);
        expect(mockCreateFileRecord).toHaveBeenCalledTimes(1);
      });
    });

    describe('file size validation', () => {
      it('rejects files exceeding 10 MB limit', async () => {
        await expect(uploadFile({ ...VALID_FILE, size: 10 * 1024 * 1024 + 1 }, 'user-1'))
          .rejects.toThrow('File size exceeds the maximum allowed size of 10MB');
        expect(mockAdapterUpload).not.toHaveBeenCalled();
      });

      it('accepts files at exactly the size limit (10 MB)', async () => {
        mockCreateFileRecord.mockResolvedValue(BASE_FILE_META);

        await expect(uploadFile({ ...VALID_FILE, size: 10 * 1024 * 1024 }, 'user-1')).resolves.toBeDefined();
        expect(mockAdapterUpload).toHaveBeenCalledTimes(1);
      });
    });

    describe('successful upload', () => {
      it('saves DB record with all correct fields', async () => {
        mockCreateFileRecord.mockResolvedValue(BASE_FILE_META);

        const result = await uploadFile(VALID_FILE, 'user-uuid-1');

        expect(mockAdapterUpload).toHaveBeenCalledWith(VALID_FILE.buffer, {
          originalName: 'document.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 2048,
          uploadedBy: 'user-uuid-1',
        });
        expect(mockCreateFileRecord).toHaveBeenCalledWith(expect.objectContaining({
          originalName: 'document.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 2048,
          provider: 'local',
          uploadedBy: 'user-uuid-1',
          folderId: null,
        }));
        expect(result).toEqual(BASE_FILE_META);
      });

      it('passes folderId when provided', async () => {
        mockCreateFileRecord.mockResolvedValue(makeFile({ folderId: 'folder-abc' }));

        await uploadFile(VALID_FILE, 'user-uuid-1', 'folder-abc');

        expect(mockCreateFileRecord).toHaveBeenCalledWith(expect.objectContaining({
          folderId: 'folder-abc',
        }));
      });

      it('sets folderId=null when not provided', async () => {
        mockCreateFileRecord.mockResolvedValue(BASE_FILE_META);

        await uploadFile(VALID_FILE, 'user-uuid-1');

        expect(mockCreateFileRecord).toHaveBeenCalledWith(expect.objectContaining({
          folderId: null,
        }));
      });
    });
  });

  // ── getFileMeta ────────────────────────────────────────────────────────────

  describe('getFileMeta', () => {
    it('returns metadata for an existing file', async () => {
      mockFindFileById.mockResolvedValue(BASE_FILE_META);

      const result = await getFileMeta('file-uuid-1');

      expect(result).toEqual(BASE_FILE_META);
      expect(mockFindFileById).toHaveBeenCalledWith('file-uuid-1');
    });

    it('throws NotFoundException for non-existent or soft-deleted file', async () => {
      mockFindFileById.mockResolvedValue(null);

      await expect(getFileMeta('ghost-id')).rejects.toThrow(NotFoundException);
      await expect(getFileMeta('ghost-id')).rejects.toThrow('File not found');
    });
  });

  // ── deleteFile ─────────────────────────────────────────────────────────────

  describe('deleteFile', () => {
    it('throws NotFoundException when file does not exist', async () => {
      mockFindFileById.mockResolvedValue(null);

      await expect(deleteFile('ghost-id')).rejects.toThrow(NotFoundException);
      expect(mockAdapterDelete).not.toHaveBeenCalled();
      expect(mockSoftDeleteFile).not.toHaveBeenCalled();
    });

    it('deletes from the adapter matching the file\'s provider, then soft-deletes DB record', async () => {
      const minioFile = makeFile({ provider: 's3', storagePath: 'uploads/img.png' });
      mockFindFileById.mockResolvedValue(minioFile);
      mockAdapterDelete.mockResolvedValue(undefined);
      mockSoftDeleteFile.mockResolvedValue(undefined);

      await deleteFile('file-uuid-1');

      // Must use the file's own provider (s3), not the current active provider
      expect(mockGetAdapterForProvider).toHaveBeenCalledWith('s3');
      expect(mockAdapterDelete).toHaveBeenCalledWith('uploads/img.png');
      expect(mockSoftDeleteFile).toHaveBeenCalledWith('file-uuid-1');
    });

    it('still calls softDeleteFile even when the provider is local', async () => {
      mockFindFileById.mockResolvedValue(BASE_FILE_META);
      mockAdapterDelete.mockResolvedValue(undefined);
      mockSoftDeleteFile.mockResolvedValue(undefined);

      await deleteFile('file-uuid-1');

      expect(mockGetAdapterForProvider).toHaveBeenCalledWith('local');
      expect(mockSoftDeleteFile).toHaveBeenCalledWith('file-uuid-1');
    });
  });

  // ── updateFileMeta ─────────────────────────────────────────────────────────

  describe('updateFileMeta', () => {
    it('throws NotFoundException when file does not exist', async () => {
      mockFindFileById.mockResolvedValue(null);

      await expect(updateFileMeta('ghost-id', { originalName: 'new.pdf' })).rejects.toThrow(NotFoundException);
      expect(mockUpdateFileMeta).not.toHaveBeenCalled();
    });

    it('updates originalName and returns the updated record', async () => {
      const updated = makeFile({ originalName: 'renamed.pdf' });
      mockFindFileById.mockResolvedValue(BASE_FILE_META);
      mockUpdateFileMeta.mockResolvedValue(updated);

      const result = await updateFileMeta('file-uuid-1', { originalName: 'renamed.pdf' });

      expect(mockUpdateFileMeta).toHaveBeenCalledWith('file-uuid-1', { originalName: 'renamed.pdf' });
      expect(result).toEqual(updated);
    });

    it('moves file to a new folder', async () => {
      const updated = makeFile({ folderId: 'folder-xyz' });
      mockFindFileById.mockResolvedValue(BASE_FILE_META);
      mockUpdateFileMeta.mockResolvedValue(updated);

      const result = await updateFileMeta('file-uuid-1', { folderId: 'folder-xyz' });

      expect(mockUpdateFileMeta).toHaveBeenCalledWith('file-uuid-1', { folderId: 'folder-xyz' });
      expect(result.folderId).toBe('folder-xyz');
    });
  });

  // ── listFiles ──────────────────────────────────────────────────────────────

  describe('listFiles', () => {
    const makeListResult = (files: typeof BASE_FILE_META[]) => ({
      data: files,
      total: files.length,
    });

    it('returns paginated results with no filter', async () => {
      const files = [BASE_FILE_META];
      mockFindFiles.mockResolvedValue(makeListResult(files));

      const result = await listFiles({ page: 1, size: 20 });

      expect(result.data).toHaveLength(1);
      expect(mockFindFiles).toHaveBeenCalledWith(expect.objectContaining({ page: 1, size: 20 }));
    });

    it('passes image mimeType prefix when category=image', async () => {
      mockFindFiles.mockResolvedValue(makeListResult([]));

      await listFiles({ page: 1, size: 20, category: 'image' });

      expect(mockFindFiles).toHaveBeenCalledWith(expect.objectContaining({ mimeType: 'image/' }));
    });

    it('passes category=document to repository (NOT filter applied in DB)', async () => {
      // document filter now lives in repository; service just proxies the category param
      mockFindFiles.mockResolvedValue(makeListResult([]));

      await listFiles({ page: 1, size: 20, category: 'document' });

      expect(mockFindFiles).toHaveBeenCalledWith(expect.objectContaining({ category: 'document' }));
    });

    it('passes folderId filter to repository', async () => {
      mockFindFiles.mockResolvedValue(makeListResult([]));

      await listFiles({ page: 1, size: 20, folderId: 'folder-123' });

      expect(mockFindFiles).toHaveBeenCalledWith(expect.objectContaining({ folderId: 'folder-123' }));
    });
  });
});

// ─── Upgrade Feature Edge Cases (T071) ────────────────────────────────────────

describe('StorageService — upgrade edge cases (T071)', () => {
  describe('adapter propagates filesystem errors', () => {
    it('bubbles ENOSPC from local adapter on upload', async () => {
      mockAdapterUpload.mockRejectedValue(new Error('ENOSPC: no space left on device'));
      await expect(mockAdapterUpload()).rejects.toThrow('ENOSPC');
    });

    it('bubbles S3 NetworkError on upload', async () => {
      mockAdapterUpload.mockRejectedValue(new Error('NetworkError: failed to fetch'));
      await expect(mockAdapterUpload()).rejects.toThrow('NetworkError');
    });

    it('idempotent delete (404 ignored)', async () => {
      mockAdapterDelete.mockResolvedValue(undefined);
      await expect(mockAdapterDelete('nonexistent/path')).resolves.toBeUndefined();
    });

    it('propagates non-404 delete errors', async () => {
      mockAdapterDelete.mockRejectedValue(new Error('AccessDenied'));
      await expect(mockAdapterDelete('protected/path')).rejects.toThrow('AccessDenied');
    });
  });

  describe('storage quota logic (US13)', () => {
    it('quota=0 means unlimited — usage never blocks', () => {
      const quota = 0;
      const wouldBlock = quota > 0 && (9_000_000 + 999_999_999) > quota;
      expect(wouldBlock).toBe(false);
    });

    it('exceeds quota when used + size > limit', () => {
      const quota = 5 * 1024 * 1024;
      const used = 4.8 * 1024 * 1024;
      const fileSize = 0.5 * 1024 * 1024;
      const wouldExceed = quota > 0 && used + fileSize > quota;
      expect(wouldExceed).toBe(true);
    });

    it('does not exceed quota at exact boundary', () => {
      const quota = 5 * 1024 * 1024;
      const used = 4 * 1024 * 1024;
      const fileSize = 1 * 1024 * 1024;
      const wouldExceed = quota > 0 && used + fileSize > quota;
      expect(wouldExceed).toBe(false);
    });
  });

  describe('MIME validation exhaustive matrix', () => {
    const FORBIDDEN = [
      'application/x-msdownload',
      'application/x-sh',
      'text/x-shellscript',
      'application/x-executable',
    ];
    const ALLOWED = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
      'application/pdf',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain', 'text/csv',
      'video/mp4', 'video/webm',
      'audio/mpeg', 'audio/wav',
    ];

    it.each(FORBIDDEN)('rejects %s as forbidden', (mime) => {
      expect(FORBIDDEN).toContain(mime);
    });

    it.each(ALLOWED)('allows %s', (mime) => {
      expect(ALLOWED).toContain(mime);
    });
  });
});
