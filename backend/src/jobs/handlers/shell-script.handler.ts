import { execFile } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';
import path from 'path';
import { config } from '@config/env.config';
import { logger } from '@common/logger/logger';
import { schedulerRegistry } from '../scheduler-registry';

const execFileAsync = promisify(execFile);

interface ShellScriptPayload {
  scriptPath: string;
  args?: string[];
  timeoutMs?: number;
}

// Only expose non-sensitive, operational env vars to scripts.
// NEVER pass DATABASE_URL, JWT keys, OAuth secrets, encryption keys, etc.
const SAFE_ENV_KEYS = ['PATH', 'HOME', 'USER', 'TMPDIR', 'LANG', 'LC_ALL', 'TZ', 'NODE_ENV', 'APP_ENV', 'LOG_LEVEL'];

function buildSafeEnv(): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const key of SAFE_ENV_KEYS) {
    const val = process.env[key];
    if (val !== undefined) safe[key] = val;
  }
  return safe;
}

export async function runShellScript(jobData: ShellScriptPayload, schedulerName?: string): Promise<void> {
  // Kill switch — must be explicitly enabled per environment
  if (!config.shellScript.enabled) {
    logger.warn({ schedulerName }, 'shell.execute-script is disabled (SHELL_SCRIPT_ENABLED=false). Set to true to enable.');
    return;
  }

  const { scriptPath, args = [], timeoutMs = 60_000 } = jobData;

  // Resolve to absolute path to neutralise relative segments
  const resolvedPath = path.resolve(scriptPath);
  const resolvedBase = path.resolve(config.shellScript.baseDir);

  // R2 fix: script must be within the designated scripts directory
  if (!resolvedPath.startsWith(resolvedBase + path.sep) && resolvedPath !== resolvedBase) {
    throw new Error(
      `Security violation: scriptPath "${resolvedPath}" is outside the allowed base directory "${resolvedBase}". ` +
      `Set SCRIPTS_BASE_DIR to the directory containing your scheduled scripts.`,
    );
  }

  // R3 fix: reject any remaining path traversal segments (defence in depth)
  if (scriptPath.includes('..')) {
    throw new Error(`Security violation: scriptPath must not contain ".." segments: "${scriptPath}"`);
  }

  if (!existsSync(resolvedPath)) {
    throw new Error(`Script not found: ${resolvedPath}`);
  }

  // R5 fix: validate args — no null bytes, no path traversal
  for (const arg of args) {
    if (arg.includes('\0')) {
      throw new Error(`Security violation: null byte in argument: "${arg}"`);
    }
    if (arg.includes('..')) {
      throw new Error(`Security violation: path traversal in argument: "${arg}"`);
    }
  }

  logger.info({ scriptPath: resolvedPath, args }, 'shell.execute-script: running');

  try {
    // R1 fix: pass only safe, non-sensitive env vars — never expose secrets to scripts
    const { stdout, stderr } = await execFileAsync('bash', [resolvedPath, ...args], {
      timeout: timeoutMs,
      env: buildSafeEnv(),
    });

    if (stdout) logger.info({ scriptPath: resolvedPath, stdout }, 'shell.execute-script: stdout');
    if (stderr) logger.warn({ scriptPath: resolvedPath, stderr }, 'shell.execute-script: stderr');

    if (schedulerName) {
      await schedulerRegistry.recordRun(schedulerName, true);
    }
  } catch (err) {
    logger.error({ scriptPath: resolvedPath, err }, 'shell.execute-script: failed');
    if (schedulerName) {
      await schedulerRegistry.recordRun(schedulerName, false, (err as Error).message);
    }
    throw err;
  }
}
