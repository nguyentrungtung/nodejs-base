import { execFile } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';
import { logger } from '@common/logger/logger';
import { schedulerRegistry } from '../scheduler-registry';

const execFileAsync = promisify(execFile);

interface ShellScriptPayload {
  scriptPath: string;
  args?: string[];
  timeoutMs?: number;
}

export async function runShellScript(jobData: ShellScriptPayload, schedulerName?: string): Promise<void> {
  const { scriptPath, args = [], timeoutMs = 60_000 } = jobData;

  if (!existsSync(scriptPath)) {
    throw new Error(`Script not found: ${scriptPath}`);
  }

  logger.info({ scriptPath, args }, 'Running shell script');

  try {
    const { stdout, stderr } = await execFileAsync('bash', [scriptPath, ...args], {
      timeout: timeoutMs,
      env: { ...process.env },
    });

    if (stdout) logger.info({ scriptPath, stdout }, 'Script stdout');
    if (stderr) logger.warn({ scriptPath, stderr }, 'Script stderr');

    if (schedulerName) {
      await schedulerRegistry.recordRun(schedulerName, true);
    }
  } catch (err) {
    logger.error({ scriptPath, err }, 'Shell script failed');
    if (schedulerName) {
      await schedulerRegistry.recordRun(schedulerName, false, (err as Error).message);
    }
    throw err;
  }
}
