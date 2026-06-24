import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import passport from 'passport';
import { config } from '../../config/env.config';
import { UnauthorizedException } from '../../common/exception';
import type { TokenPair } from './auth.types';

const OAUTH_STATE_COOKIE = 'oauth_state';
const OAUTH_STATE_TTL_MS = 30_000;

export const oauthController = {
  initiateGoogle(req: Request, res: Response): void {
    const state = crypto.randomBytes(16).toString('hex');
    res.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: 'lax',
      maxAge: OAUTH_STATE_TTL_MS,
      signed: true,
    });
    passport.authenticate('google', { session: false, state })(req, res);
  },

  initiateFacebook(req: Request, res: Response): void {
    const state = crypto.randomBytes(16).toString('hex');
    res.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: 'lax',
      maxAge: OAUTH_STATE_TTL_MS,
      signed: true,
    });
    passport.authenticate('facebook', { session: false, state })(req, res);
  },

  verifyOAuthState(req: Request, _res: Response, next: NextFunction): void {
    const stateCookie = req.signedCookies[OAUTH_STATE_COOKIE] as string | undefined;
    const stateQuery = req.query['state'] as string | undefined;

    if (!stateCookie || !stateQuery || stateCookie !== stateQuery) {
      next(new UnauthorizedException('OAuth state mismatch — possible CSRF attack'));
      return;
    }
    next();
  },

  handleOAuthCallback(req: Request, res: Response): void {
    const tokenPair = req.user as TokenPair;

    res.clearCookie(OAUTH_STATE_COOKIE);

    res.cookie('refresh_token', tokenPair.refreshToken, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    const redirectUrl = `${config.oauth.frontendUrl}/auth/callback?access_token=${encodeURIComponent(tokenPair.accessToken)}`;
    res.redirect(302, redirectUrl);
  },
};
