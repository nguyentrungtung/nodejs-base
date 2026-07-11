import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { success } from '../../common/utils/response.util';
import { UnauthorizedException } from '../../common/exception/unauthorized.exception';
import { requireUser } from '../../common/utils/request.util';
import { REFRESH_TOKEN_TTL } from '../../common/constants/security.constant';

const REFRESH_COOKIE = 'refresh_token';

const refreshCookieOptions = (req: Request) => ({
  httpOnly: true,
  secure: req.secure || process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: REFRESH_TOKEN_TTL * 1000,
  path: '/',
});

export const authController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.register(req.body, {
        baseUrl: `${req.protocol}://${req.get('host')}`,
      });
      res.status(201).json(success(result));
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.login(req.body, {
        ipAddress: req.ip,
        deviceInfo: req.headers['user-agent'],
      });
      // MFA challenge — return without tokens
      if ('mfaRequired' in result || 'requires2faSetup' in result) {
        res.status(200).json(success(result));
        return;
      }
      res.cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions(req));
      const { refreshToken: _rt, ...body } = result;
      res.status(200).json(success(body));
    } catch (error) {
      next(error);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken: string | undefined = req.cookies?.[REFRESH_COOKIE];
      if (!refreshToken) {
        throw new UnauthorizedException('Refresh token missing');
      }
      const result = await authService.refresh({ refreshToken });
      res.cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions(req));
      const { refreshToken: _rt, ...body } = result;
      res.status(200).json(success(body));
    } catch (error) {
      next(error);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const authHeader = req.headers.authorization ?? '';
      const accessToken = authHeader.replace('Bearer ', '');
      const refreshToken: string | undefined = req.cookies?.[REFRESH_COOKIE];
      if (refreshToken) {
        await authService.logout(accessToken, refreshToken);
      }
      res.clearCookie(REFRESH_COOKIE, { httpOnly: true, path: '/', sameSite: 'lax' });
      res.status(200).json(success({ message: 'Logged out successfully' }));
    } catch (error) {
      next(error);
    }
  },

  async logoutAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const authHeader = req.headers.authorization ?? '';
      const accessToken = authHeader.replace('Bearer ', '');
      await authService.logoutAll(requireUser(req).sub, accessToken);
      res.clearCookie(REFRESH_COOKIE, { httpOnly: true, path: '/', sameSite: 'lax' });
      res.status(200).json(success({ message: 'All sessions revoked' }));
    } catch (error) {
      next(error);
    }
  },

  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await authService.forgotPassword(req.body, {
        baseUrl: `${req.protocol}://${req.get('host')}`,
      });
      // Always return 202 to prevent email enumeration
      res.status(202).json(success({ message: 'If that email exists, a reset link has been sent.' }));
    } catch (error) {
      next(error);
    }
  },

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await authService.resetPassword(req.body);
      res.status(200).json(success({ message: 'Password reset successfully' }));
    } catch (error) {
      next(error);
    }
  },

  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await authService.verifyEmail(req.body);
      res.status(200).json(success({ message: 'Email verified successfully' }));
    } catch (error) {
      next(error);
    }
  },

  async verify2fa(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.completeMfaLogin(req.body, {
        ipAddress: req.ip,
        deviceInfo: req.headers['user-agent'],
      });
      res.cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions(req));
      const { refreshToken: _rt, ...body } = result;
      res.status(200).json(success(body));
    } catch (error) {
      next(error);
    }
  },
};
