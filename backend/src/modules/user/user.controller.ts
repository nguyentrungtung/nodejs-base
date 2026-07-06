import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import * as userService from './user.service';
import { success } from '@common/utils/response.util';
import { parsePaginationQuery } from '@common/utils/pagination.util';
import { requireUser } from '@common/utils/request.util';
import { buildExcel } from '@common/export';
import { tempFileStore } from '@common/storage/temp-file';
import { jobDispatcher } from '@common/queue';
import { userExportConfig } from './user.export';
import {
  countUsersForExport,
  EXPORT_MAX_ROWS,
  EXPORT_SYNC_THRESHOLD,
} from './user.repository';
import { totpService } from '../auth/totp/totp.service';

export async function getMyProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const profile = await userService.getMyProfile(requireUser(req).sub);
    res.json(success(profile));
  } catch (e) {
    next(e);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const profile = await userService.updateProfile(requireUser(req).sub, req.body);
    res.json(success(profile));
  } catch (e) {
    next(e);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.changePassword(requireUser(req).sub, req.body);
    res.json(success({ message: 'Password changed successfully' }));
  } catch (e) {
    next(e);
  }
}

export async function getMySessions(req: Request, res: Response, next: NextFunction) {
  try {
    const sessions = await userService.getMySessions(requireUser(req).sub);
    res.json(success(sessions));
  } catch (e) {
    next(e);
  }
}

export async function revokeSession(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.revokeSession(requireUser(req).sub, req.params.id);
    res.json(success({ message: 'Session revoked' }));
  } catch (e) {
    next(e);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const query = parsePaginationQuery(req);
    const result = await userService.listUsers({ ...query, search: req.query['search'] as string | undefined });
    res.json(success({ items: result.items, meta: { page: result.page, size: result.size, total: result.total, totalPages: result.totalPages } }));
  } catch (e) {
    next(e);
  }
}

export async function getUserById(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.getUserById(req.params.id);
    res.json(success(user));
  } catch (e) {
    next(e);
  }
}

export async function updateUserStatus(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.updateUserStatus(req.params.id, req.body.status, requireUser(req).sub);
    res.json(success({ message: 'User status updated' }));
  } catch (e) {
    next(e);
  }
}

export async function adminCreateUser(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.adminCreateUser(req.body, requireUser(req).sub);
    res.status(201).json(success(user));
  } catch (e) {
    next(e);
  }
}

export async function adminUpdateUser(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userService.adminUpdateUser(req.params.id, req.body, requireUser(req).sub);
    res.json(success(user));
  } catch (e) {
    next(e);
  }
}

export async function adminDeleteUser(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.adminDeleteUser(req.params.id, requireUser(req).sub);
    res.status(204).send();
  } catch (e) {
    next(e);
  }
}

export async function exportUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const filters = {
      search: req.query['search'] as string | undefined,
      status: req.query['status'] as string | undefined,
    };

    const total = await countUsersForExport(filters);

    if (total > EXPORT_MAX_ROWS) {
      return res.status(422).json({
        success: false,
        error: {
          code: 'EXPORT_TOO_LARGE',
          message: `Export exceeds maximum of ${EXPORT_MAX_ROWS} rows. Found ${total} records.`,
        },
      });
    }

    if (total <= EXPORT_SYNC_THRESHOLD) {
      const { buffer, rowCount, filename } = await buildExcel(userExportConfig, filters);
      const date = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}-${date}.xlsx"`);
      res.setHeader('X-Export-Count', rowCount);
      res.setHeader('X-Export-Mode', 'sync');
      return res.send(buffer);
    }

    const jobId = randomUUID();
    tempFileStore.init(jobId, 'users-export');
    await jobDispatcher.enqueue('low', 'user.export', {
      jobId,
      actorId: requireUser(req).sub,
      filters,
      estimatedRows: total,
    }, { jobId });

    const baseUrl = `/api/v1/users/export/${jobId}`;
    return res.status(202).json({
      success: true,
      data: {
        jobId,
        statusUrl: `${baseUrl}/status`,
        downloadUrl: `${baseUrl}/download`,
        estimatedRows: total,
        estimatedSeconds: Math.ceil(total / 500),
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function getExportStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { jobId } = req.params;
    const meta = tempFileStore.getMeta(jobId);
    if (!meta) {
      return res.status(404).json({
        success: false,
        error: { code: 'JOB_NOT_FOUND', message: 'Export job not found' },
      });
    }
    return res.json({
      success: true,
      data: {
        jobId,
        status: meta.status,
        rowCount: meta.rowCount,
        error: meta.error,
        downloadUrl:
          meta.status === 'completed'
            ? `/api/v1/users/export/${jobId}/download`
            : undefined,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function downloadExport(req: Request, res: Response, next: NextFunction) {
  try {
    const { jobId } = req.params;
    const meta = tempFileStore.getMeta(jobId);
    if (!meta || meta.status !== 'completed') {
      return res.status(404).json({
        success: false,
        error: { code: 'EXPORT_NOT_READY', message: 'Export not ready or not found' },
      });
    }
    const buffer = tempFileStore.getBuffer(jobId);
    if (!buffer) {
      return res.status(404).json({
        success: false,
        error: { code: 'FILE_NOT_FOUND', message: 'Export file not found on disk' },
      });
    }
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${meta.filename}"`);
    res.setHeader('X-Export-Count', meta.rowCount ?? 0);
    return res.send(buffer);
  } catch (e) {
    next(e);
  }
}

// ─── 2FA Self-service ─────────────────────────────────────────────────────────

export async function get2faStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const status = await totpService.getStatus(requireUser(req).sub);
    res.json(success(status));
  } catch (e) {
    next(e);
  }
}

export async function setup2fa(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req);
    const result = await totpService.initSetup(user.sub, user.email);
    res.status(201).json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function confirm2fa(req: Request, res: Response, next: NextFunction) {
  try {
    const { setupToken, totpCode } = req.body as { setupToken: string; totpCode: string };
    const result = await totpService.confirmSetup(setupToken, totpCode);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function disable2fa(req: Request, res: Response, next: NextFunction) {
  try {
    const { totpCode } = req.body as { totpCode: string };
    const userId = requireUser(req).sub;
    // Verify current TOTP before disabling
    const { totpRepository } = require('../auth/totp/totp.repository') as typeof import('../auth/totp/totp.repository');
    const { decryptSecret } = require('../../common/utils/totp-encrypt.util') as typeof import('../../common/utils/totp-encrypt.util');
    const record = await totpRepository.findSecretByUserId(userId);
    if (!record?.enabled) {
      return res.status(404).json({ success: false, error: { message: '2FA is not enabled' } });
    }
    const secret = decryptSecret(record.secret);
    if (!totpService.checkTotp(totpCode, secret)) {
      return res.status(401).json({ success: false, error: { message: 'Invalid TOTP code' } });
    }
    await totpService.disable(userId);
    res.json(success({ message: '2FA disabled successfully' }));
  } catch (e) {
    next(e);
  }
}

export async function regenerateBackupCodes(req: Request, res: Response, next: NextFunction) {
  try {
    const { totpCode } = req.body as { totpCode: string };
    const result = await totpService.regenerateBackupCodes(requireUser(req).sub, totpCode);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

// ─── Admin 2FA & unlock ───────────────────────────────────────────────────────

export async function adminDisable2fa(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.forceDisable2FA(requireUser(req).sub, req.params['id'] as string);
    res.json(success({ message: '2FA disabled for user' }));
  } catch (e) {
    next(e);
  }
}

export async function adminUnlockUser(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.unlockUser(req.params['id'] as string, requireUser(req).sub);
    res.json(success({ message: 'Account unlocked successfully' }));
  } catch (e) {
    next(e);
  }
}
