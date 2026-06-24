export { getFileMeta, uploadFile } from './storage.service';
// used by user module for avatar upload
export const getFileUrl = (storagePath: string) => `/api/v1/files/${storagePath}`;
