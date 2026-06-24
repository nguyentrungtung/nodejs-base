import { Strategy as FacebookStrategy } from 'passport-facebook';
import { config } from '../../../config/env.config';
import { authService } from '../auth.service';
import type { OAuthProfile } from '../auth.types';

export const facebookStrategy = new FacebookStrategy(
  {
    clientID: config.oauth.facebook.appId,
    clientSecret: config.oauth.facebook.appSecret,
    callbackURL: `${config.oauth.callbackBaseUrl}/api/v1/auth/facebook/callback`,
    profileFields: ['id', 'emails', 'name', 'picture'],
    session: false,
  },
  async (_accessToken, _refreshToken, profile, done) => {
    try {
      const email = profile.emails?.[0]?.value;
      if (!email) {
        return done(new Error('No email returned from Facebook. Ensure your Facebook app requests email permission.'), false);
      }

      const oauthProfile: OAuthProfile = {
        id: profile.id,
        email,
        firstName: profile.name?.givenName ?? profile.displayName ?? '',
        lastName: profile.name?.familyName ?? '',
        avatarUrl: profile.photos?.[0]?.value,
      };

      const tokenPair = await authService.oauthLogin('facebook', oauthProfile);
      return done(null, tokenPair);
    } catch (err) {
      return done(err as Error, false);
    }
  }
);
