import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { config } from '../../../config/env.config';
import { authService } from '../auth.service';
import type { OAuthProfile } from '../auth.types';

export const googleStrategy = new GoogleStrategy(
  {
    clientID: config.oauth.google.clientId,
    clientSecret: config.oauth.google.clientSecret,
    callbackURL: `${config.oauth.callbackBaseUrl}/api/v1/auth/google/callback`,
    scope: ['profile', 'email'],
    session: false,
  },
  async (_accessToken, _refreshToken, profile, done) => {
    try {
      const email = profile.emails?.[0]?.value;
      if (!email) {
        return done(new Error('No email returned from Google'), false);
      }

      const oauthProfile: OAuthProfile = {
        id: profile.id,
        email,
        firstName: profile.name?.givenName ?? profile.displayName ?? '',
        lastName: profile.name?.familyName ?? '',
        avatarUrl: profile.photos?.[0]?.value,
      };

      const tokenPair = await authService.oauthLogin('google', oauthProfile);
      return done(null, tokenPair);
    } catch (err) {
      return done(err as Error, false);
    }
  }
);
