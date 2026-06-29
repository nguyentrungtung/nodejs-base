import { Job } from 'bullmq';
import { buildExcel } from '@common/export';
import { tempFileStore } from '@common/storage/temp-file';
import { createWorker } from '@common/queue/worker';
import { userExportConfig } from './user.export';
import type { ExportFilters } from '@common/export';

export interface UserExportJobData {
  jobId: string;
  actorId: string;
  filters: ExportFilters;
  estimatedRows?: number;
}

async function processUserExport(job: Job): Promise<void> {
  const { jobId, filters } = job.data as UserExportJobData;
  try {
    const { buffer, rowCount, filename } = await buildExcel(userExportConfig, filters);
    tempFileStore.complete(jobId, buffer, rowCount, filename);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Export failed';
    tempFileStore.fail(jobId, msg);
    throw err;
  }
}

export function registerUserExportWorker(): void {
  createWorker('low', processUserExport);
}
