import { Router } from 'express';
import passport from 'passport';
import { authController } from './auth.controller';
import { oauthController } from './auth-oauth.controller';
import { requireOAuthEnabled } from './oauth/oauth-guard.middleware';
import { validate } from '../../common/middleware/validate.middleware';
import { authMiddleware } from '../../common/middleware/auth.middleware';
import { authRateLimit, publicRateLimit } from '../../common/middleware/rate-limit.middleware';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  verify2faSchema,
} from './auth.schema';

export const authRouter = Router();

/**
 * @openapi
 * /api/v1/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user account
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, firstName, lastName]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               firstName: { type: string }
 *               lastName: { type: string }
 *     responses:
 *       201:
 *         description: Registration successful
 *       409:
 *         description: Email already exists
 *       422:
 *         description: Validation error
 */
authRouter.post('/register', authRateLimit, validate(registerSchema), authController.register);

/**
 * @openapi
 * /api/v1/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login and receive token pair
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200:
 *         description: Login successful with token pair
 *       401:
 *         description: Invalid credentials
 */
authRouter.post('/login', authRateLimit, validate(loginSchema), authController.login);

/**
 * @openapi
 * /api/v1/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Refresh access token using refresh token
 *     security: []
 */
authRouter.post('/refresh', authController.refresh);

/**
 * @openapi
 * /api/v1/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Logout from current device
 *     security:
 *       - bearerAuth: []
 */
authRouter.post('/logout', authMiddleware, authController.logout);

/**
 * @openapi
 * /api/v1/auth/logout-all:
 *   post:
 *     tags: [Auth]
 *     summary: Logout from all devices
 *     security:
 *       - bearerAuth: []
 */
authRouter.post('/logout-all', authMiddleware, authController.logoutAll);

/**
 * @openapi
 * /api/v1/auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Request password reset email
 *     security: []
 */
authRouter.post(
  '/forgot-password',
  authRateLimit,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);

/**
 * @openapi
 * /api/v1/auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Reset password using token
 *     security: []
 */
authRouter.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);

/**
 * @openapi
 * /api/v1/auth/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verify email address using token
 *     security: []
 */
authRouter.post('/verify-email', validate(verifyEmailSchema), authController.verifyEmail);

/**
 * @openapi
 * /api/v1/auth/2fa/verify:
 *   post:
 *     tags: [Auth]
 *     summary: Complete login with 2FA TOTP code
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [challengeToken, totpCode]
 *             properties:
 *               challengeToken: { type: string }
 *               totpCode: { type: string, minLength: 6, maxLength: 8 }
 *     responses:
 *       200:
 *         description: Login successful with token pair
 *       401:
 *         description: Invalid or expired challenge token / TOTP code
 */
authRouter.post('/2fa/verify', authRateLimit, validate(verify2faSchema), authController.verify2fa);

/**
 * @openapi
 * /api/v1/auth/google:
 *   get:
 *     tags: [Auth]
 *     summary: Initiate Google OAuth login
 *     description: Redirects the browser to Google's consent screen. Include oauth_state cookie for CSRF protection.
 *     security: []
 *     responses:
 *       302:
 *         description: Redirect to Google consent screen
 */
authRouter.get(
  '/google',
  publicRateLimit,
  requireOAuthEnabled('google'),
  oauthController.initiateGoogle
);

/**
 * @openapi
 * /api/v1/auth/google/callback:
 *   get:
 *     tags: [Auth]
 *     summary: Google OAuth callback
 *     description: Handles the OAuth callback from Google. Verifies state cookie, sets refresh_token cookie, redirects to frontend with access_token.
 *     security: []
 *     parameters:
 *       - in: query
 *         name: code
 *         schema: { type: string }
 *         required: true
 *         description: Authorization code from Google
 *       - in: query
 *         name: state
 *         schema: { type: string }
 *         required: true
 *         description: CSRF state value (must match signed oauth_state cookie)
 *     responses:
 *       302:
 *         description: Redirect to frontend with access_token query parameter
 *       401:
 *         description: State mismatch (CSRF) or OAuth failure
 */
authRouter.get(
  '/google/callback',
  publicRateLimit,
  (req, res, next) => oauthController.verifyOAuthState(req, res, next),
  passport.authenticate('google', { session: false, failureRedirect: '/login?error=oauth_failed' }),
  oauthController.handleOAuthCallback
);

/**
 * @openapi
 * /api/v1/auth/facebook:
 *   get:
 *     tags: [Auth]
 *     summary: Initiate Facebook OAuth login
 *     description: Redirects the browser to Facebook's consent screen.
 *     security: []
 *     responses:
 *       302:
 *         description: Redirect to Facebook consent screen
 */
authRouter.get(
  '/facebook',
  publicRateLimit,
  requireOAuthEnabled('facebook'),
  oauthController.initiateFacebook
);

/**
 * @openapi
 * /api/v1/auth/facebook/callback:
 *   get:
 *     tags: [Auth]
 *     summary: Facebook OAuth callback
 *     description: Handles the OAuth callback from Facebook.
 *     security: []
 *     parameters:
 *       - in: query
 *         name: code
 *         schema: { type: string }
 *         required: true
 *       - in: query
 *         name: state
 *         schema: { type: string }
 *         required: true
 *     responses:
 *       302:
 *         description: Redirect to frontend with access_token query parameter
 *       401:
 *         description: State mismatch or OAuth failure
 */
authRouter.get(
  '/facebook/callback',
  publicRateLimit,
  (req, res, next) => oauthController.verifyOAuthState(req, res, next),
  passport.authenticate('facebook', { session: false, failureRedirect: '/login?error=oauth_failed' }),
  oauthController.handleOAuthCallback
);
