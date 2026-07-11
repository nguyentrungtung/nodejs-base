import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env.config';

export interface JwtPayload {
  sub: string;          // user ID
  email: string;
  permissions: string[];
  jti: string;          // unique token ID for blacklisting
  iat?: number;
  exp?: number;
}

function getPrivateKey(): Buffer {
  if (!config.jwt.privateKeyBase64) {
    throw new Error('JWT_PRIVATE_KEY_BASE64 is not configured');
  }
  return Buffer.from(config.jwt.privateKeyBase64, 'base64');
}

function getPublicKey(): Buffer {
  if (!config.jwt.publicKeyBase64) {
    throw new Error('JWT_PUBLIC_KEY_BASE64 is not configured');
  }
  return Buffer.from(config.jwt.publicKeyBase64, 'base64');
}

export function signAccessToken(payload: Omit<JwtPayload, 'jti'>): string {
  const jti = crypto.randomBytes(16).toString('hex');
  return jwt.sign({ ...payload, jti }, getPrivateKey(), {
    algorithm: 'RS256',
    expiresIn: config.jwt.accessTokenExpiry as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: Omit<JwtPayload, 'jti'>): { token: string; jti: string } {
  const jti = crypto.randomBytes(16).toString('hex');
  const token = jwt.sign({ ...payload, jti }, getPrivateKey(), {
    algorithm: 'RS256',
    expiresIn: config.jwt.refreshTokenExpiry as jwt.SignOptions['expiresIn'],
  });
  return { token, jti };
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, getPublicKey(), { algorithms: ['RS256'] }) as JwtPayload;
}

export function decodeToken(token: string): JwtPayload | null {
  try {
    return jwt.decode(token) as JwtPayload;
  } catch {
    return null;
  }
}

export function getTokenRemainingSeconds(token: string): number {
  const decoded = decodeToken(token);
  if (!decoded?.exp) return 0;
  return Math.max(0, decoded.exp - Math.floor(Date.now() / 1000));
}
