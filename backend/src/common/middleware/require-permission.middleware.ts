import { Request, Response, NextFunction } from 'express';
import { ForbiddenException } from '../exception/forbidden.exception';
import { UnauthorizedException } from '../exception/unauthorized.exception';

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedException('Authentication required'));
    }

    if (!req.user.permissions.includes(permission)) {
      return next(
        new ForbiddenException(
          `Permission '${permission}' required`,
          { required: permission, provided: req.user.permissions }
        )
      );
    }

    next();
  };
}
