import { Request, Response, NextFunction } from 'express';
import { findByKey } from '../../settings/settings.repository';
import { fail } from '../../../common/utils/response.util';
import { ErrorCode } from '../../../common/constants/error-code.constant';

export function requireOAuthEnabled(provider: 'google' | 'facebook') {
  const settingKey = `oauth.${provider}.enabled`;
  return async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    const setting = await findByKey(settingKey);
    if (!setting || setting.value !== true) {
      res.status(503).json(
        fail(ErrorCode.SERVICE_UNAVAILABLE, `${provider} OAuth is disabled by administrator`)
      );
      return;
    }
    next();
  };
}
