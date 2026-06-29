import fs from 'fs';
import path from 'path';

const EXPORT_DIR = '/tmp/exports';

interface ExportMeta {
  jobId: string;
  filename: string;
  status: 'pending' | 'completed' | 'failed';
  rowCount?: number;
  error?: string;
  createdAt: number;
}

function metaPath(jobId: string): string {
  return path.join(EXPORT_DIR, `${jobId}.meta.json`);
}

function xlsxPath(jobId: string): string {
  return path.join(EXPORT_DIR, `${jobId}.xlsx`);
}

function ensureDir(): void {
  if (!fs.existsSync(EXPORT_DIR)) {
    fs.mkdirSync(EXPORT_DIR, { recursive: true });
  }
}

export const tempFileStore = {
  init(jobId: string, filename: string): void {
    ensureDir();
    const meta: ExportMeta = { jobId, filename, status: 'pending', createdAt: Date.now() };
    fs.writeFileSync(metaPath(jobId), JSON.stringify(meta));
  },

  complete(jobId: string, buffer: Buffer, rowCount: number, filename: string): void {
    ensureDir();
    const existing = this.getMeta(jobId);
    const date = new Date().toISOString().slice(0, 10);
    const fullFilename = `${filename}-${date}.xlsx`;
    const meta: ExportMeta = {
      jobId,
      filename: fullFilename,
      status: 'completed',
      rowCount,
      createdAt: existing?.createdAt ?? Date.now(),
    };
    fs.writeFileSync(xlsxPath(jobId), buffer);
    fs.writeFileSync(metaPath(jobId), JSON.stringify(meta));
  },

  fail(jobId: string, error: string): void {
    const existing = this.getMeta(jobId);
    const meta: ExportMeta = {
      jobId,
      filename: existing?.filename ?? '',
      status: 'failed',
      error,
      createdAt: existing?.createdAt ?? Date.now(),
    };
    fs.writeFileSync(metaPath(jobId), JSON.stringify(meta));
  },

  getMeta(jobId: string): ExportMeta | null {
    const mp = metaPath(jobId);
    if (!fs.existsSync(mp)) return null;
    try {
      return JSON.parse(fs.readFileSync(mp, 'utf-8')) as ExportMeta;
    } catch {
      return null;
    }
  },

  getBuffer(jobId: string): Buffer | null {
    const fp = xlsxPath(jobId);
    if (!fs.existsSync(fp)) return null;
    return fs.readFileSync(fp);
  },

  delete(jobId: string): void {
    const mp = metaPath(jobId);
    const fp = xlsxPath(jobId);
    if (fs.existsSync(mp)) fs.unlinkSync(mp);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  },

  purgeExpired(ttlSeconds = 3600): void {
    ensureDir();
    const cutoff = Date.now() - ttlSeconds * 1000;
    let files: string[];
    try {
      files = fs.readdirSync(EXPORT_DIR);
    } catch {
      return;
    }
    for (const file of files) {
      if (!file.endsWith('.meta.json')) continue;
      const fullPath = path.join(EXPORT_DIR, file);
      try {
        const meta = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as ExportMeta;
        if (meta.createdAt < cutoff) {
          this.delete(meta.jobId);
        }
      } catch {
        fs.unlinkSync(fullPath);
      }
    }
  },
};
