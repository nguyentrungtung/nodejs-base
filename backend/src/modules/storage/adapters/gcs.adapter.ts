import { FileStorage, UploadMeta, StoredFile } from '../storage.types';

export class GcsFileStorageAdapter implements FileStorage {
  constructor() {
    throw new Error('Configure GCS credentials to use GCS adapter');
  }

  async upload(_buffer: Buffer, _meta: UploadMeta): Promise<StoredFile> {
    throw new Error('GCS adapter not implemented');
  }

  async delete(_storagePath: string): Promise<void> {
    throw new Error('GCS adapter not implemented');
  }

  getUrl(_storagePath: string): string {
    throw new Error('GCS adapter not implemented');
  }
}
