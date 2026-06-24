import { extname, basename } from 'path';

export function getExtension(filename: string): string {
  return extname(filename).toLowerCase();
}

export function sanitizeFilename(filename: string): string {
  return basename(filename).replace(/[^a-z0-9.\-_]/gi, '_').toLowerCase();
}

export function getMegabytes(bytes: number): number {
  return bytes / (1024 * 1024);
}

export function isFileSizeAllowed(bytes: number, maxMb: number): boolean {
  return getMegabytes(bytes) <= maxMb;
}
