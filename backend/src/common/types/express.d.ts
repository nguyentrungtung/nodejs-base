import { JwtPayload } from '../utils/jwt.util';

declare global {
  namespace Express {
    interface User extends Partial<JwtPayload> {
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: number;
      user?: any;
      sub?: string;
      email?: string;
      jti?: string;
      permissions?: string[];
    }
    interface Request {
      user?: User;
      correlationId: string;
    }
  }
}

export {};
