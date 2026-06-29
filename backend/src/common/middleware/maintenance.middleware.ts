import { Request, Response, NextFunction } from 'express';
import { HttpException } from '../exception/http.exception';
import * as settingsRepo from '../../modules/settings/settings.repository';
import { ErrorCode, type ErrorCodeType } from '../constants/error-code.constant';
import { verifyToken } from '../utils/jwt.util';
import { BEARER_PREFIX } from '../constants/security.constant';

export async function maintenanceMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Skip public and auth endpoints
    const path = req.path;
    if (
      path.startsWith('/api/v1/auth') || 
      path.startsWith('/api/v1/settings/public') || 
      path.startsWith('/api/v1/health') ||
      path.startsWith('/api/docs') ||
      path.startsWith('/uploads') ||
      path.startsWith('/api/v1/i18n')
    ) {
      return next();
    }

    const setting = await settingsRepo.findByKey('system.maintenance_mode');
    const isMaintenance = setting?.value === true;

    if (!isMaintenance) {
      return next();
    }

    // If maintenance is ON, check if user has bypass permission
    let hasBypass = false;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith(BEARER_PREFIX)) {
      try {
        const token = authHeader.slice(BEARER_PREFIX.length);
        const payload = verifyToken(token);
        if (payload.permissions && payload.permissions.includes('maintenance.bypass')) {
          hasBypass = true;
        }
      } catch (e) {
        // ignore
      }
    }

    if (hasBypass) {
      return next();
    }

    // Otherwise, block the request
    return next(new HttpException(503, 'MAINTENANCE_MODE' as ErrorCodeType, 'System is under maintenance'));
  } catch (err) {
    next(err);
  }
}
