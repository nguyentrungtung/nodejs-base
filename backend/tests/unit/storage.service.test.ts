// Mock dependencies before any imports
jest.mock('../../src/modules/storage/storage.repository', () => ({
  createFileRecord: jest.fn(),
  findFileById: jest.fn(),
  softDeleteFile: jest.fn(),
}));

jest.mock('../../src/modules/storage/adapters/local.adapter', () => ({
  LocalFileStorageAdapter: jest.fn().mockImplementation(() => ({
    upload: jest.fn().mockResolvedValue({
      storagePath: 'abc/test_file.pdf',
      publicUrl: 'http://localhost:3000/uploads/abc/test_file.pdf',
      provider: 'local',
    }),
    delete: jest.fn().mockResolvedValue(undefined),
    getUrl: jest.fn().mockReturnValue('http://localhost:3000/uploads/abc/test_file.pdf'),
  })),
}));

jest.mock('@config/env.config', () => ({
  config: {
    storage: {
      provider: 'local',
      uploadDir: './uploads',
      maxFileSizeMb: 10,
      baseUrl: 'http://localhost:3000',
    },
  },
}));

import * as storageRepo from '../../src/modules/storage/storage.repository';
import { uploadFile, getFileMeta } from '../../src/modules/storage/storage.service';
import { NotFoundException } from '@common/exception';

const mockCreateFileRecord = storageRepo.createFileRecord as jest.MockedFunction<typeof storageRepo.createFileRecord>;
const mockFindFileById = storageRepo.findFileById as jest.MockedFunction<typeof storageRepo.findFileById>;
const mockSoftDeleteFile = storageRepo.softDeleteFile as jest.MockedFunction<typeof storageRepo.softDeleteFile>;

const mockFileMeta = {
  id: 'file-uuid-1',
  originalName: 'test.pdf',
  storagePath: 'abc/test.pdf',
  publicUrl: 'http://localhost:3000/uploads/abc/test.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1024,
  provider: 'local',
  uploadedBy: 'user-uuid-1',
  createdAt: new Date(),
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('StorageService', () => {
  describe('uploadFile', () => {
    it('validates MIME type and rejects disallowed types', async () => {
      const file = {
        buffer: Buffer.from('data'),
        originalname: 'malicious.exe',
        mimetype: 'application/x-msdownload',
        size: 1024,
      };

      await expect(uploadFile(file, 'user-uuid-1')).rejects.toThrow(
        "File type 'application/x-msdownload' is not allowed"
      );
      expect(mockCreateFileRecord).not.toHaveBeenCalled();
    });

    it('rejects oversized files', async () => {
      const file = {
        buffer: Buffer.from('data'),
        originalname: 'large.pdf',
        mimetype: 'application/pdf',
        size: 11 * 1024 * 1024, // 11MB > 10MB limit
      };

      await expect(uploadFile(file, 'user-uuid-1')).rejects.toThrow(
        'File size exceeds the maximum allowed size of 10MB'
      );
      expect(mockCreateFileRecord).not.toHaveBeenCalled();
    });

    it('stores file and saves DB record for valid upload', async () => {
      const file = {
        buffer: Buffer.from('pdf content'),
        originalname: 'document.pdf',
        mimetype: 'application/pdf',
        size: 2048,
      };
      mockCreateFileRecord.mockResolvedValue(mockFileMeta);

      const result = await uploadFile(file, 'user-uuid-1');

      expect(mockCreateFileRecord).toHaveBeenCalledWith(
        expect.objectContaining({
          originalName: 'document.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 2048,
          uploadedBy: 'user-uuid-1',
          provider: 'local',
        })
      );
      expect(result).toEqual(mockFileMeta);
    });
  });

  describe('getFileMeta', () => {
    it('returns file metadata for existing file', async () => {
      mockFindFileById.mockResolvedValue(mockFileMeta);

      const result = await getFileMeta('file-uuid-1');

      expect(result).toEqual(mockFileMeta);
      expect(mockFindFileById).toHaveBeenCalledWith('file-uuid-1');
    });

    it('throws NotFoundException for soft-deleted or non-existent file', async () => {
      mockFindFileById.mockResolvedValue(null);

      await expect(getFileMeta('non-existent-id')).rejects.toThrow(NotFoundException);
      await expect(getFileMeta('non-existent-id')).rejects.toThrow('File not found');
    });
  });
});
