import passport from 'passport';
import { Strategy as GoogleStrategy, Profile as GoogleProfile } from 'passport-google-oauth20';
import { Strategy as FacebookStrategy, Profile as FacebookProfile } from 'passport-facebook';
import type { VerifyCallback } from 'passport-oauth2';
import { findByKey } from '../../settings/settings.repository';
import { config } from '../../../config/env.config';
import { authService } from '../auth.service';
import type { OAuthProfile } from '../auth.types';

export async function registerOAuthStrategies(): Promise<void> {
  const googleId = String(
    (await findByKey('oauth.google.client_id'))?.value || config.oauth.google.clientId || ''
  );
  const googleSecret = String(
    (await findByKey('oauth.google.client_secret'))?.value || config.oauth.google.clientSecret || ''
  );
  const fbId = String(
    (await findByKey('oauth.facebook.app_id'))?.value || config.oauth.facebook.appId || ''
  );
  const fbSecret = String(
    (await findByKey('oauth.facebook.app_secret'))?.value || config.oauth.facebook.appSecret || ''
  );

  if (googleId && googleSecret) {
    passport.use(
      'google',
      new GoogleStrategy(
        {
          clientID: googleId,
          clientSecret: googleSecret,
          callbackURL: `${config.oauth.callbackBaseUrl}/api/v1/auth/google/callback`,
          scope: ['profile', 'email'],
        },
        async (_accessToken: string, _refreshToken: string, profile: GoogleProfile, done: VerifyCallback) => {
          try {
            const email = profile.emails?.[0]?.value;
            if (!email) return done(new Error('No email returned from Google'), false);
            const oauthProfile: OAuthProfile = {
              id: profile.id,
              email,
              firstName: profile.name?.givenName ?? profile.displayName ?? '',
              lastName: profile.name?.familyName ?? '',
              avatarUrl: profile.photos?.[0]?.value,
            };
            done(null, await authService.oauthLogin('google', oauthProfile));
          } catch (err) {
            done(err as Error, false);
          }
        }
      )
    );
  }

  if (fbId && fbSecret) {
    passport.use(
      'facebook',
      new FacebookStrategy(
        {
          clientID: fbId,
          clientSecret: fbSecret,
          callbackURL: `${config.oauth.callbackBaseUrl}/api/v1/auth/facebook/callback`,
          profileFields: ['id', 'emails', 'name', 'picture'],
        },
        async (_accessToken: string, _refreshToken: string, profile: FacebookProfile, done: VerifyCallback) => {
          try {
            const email = profile.emails?.[0]?.value;
            if (!email) {
              return done(
                new Error(
                  'No email returned from Facebook. Ensure your Facebook app requests email permission.'
                ),
                false
              );
            }
            const oauthProfile: OAuthProfile = {
              id: profile.id,
              email,
              firstName: profile.name?.givenName ?? profile.displayName ?? '',
              lastName: profile.name?.familyName ?? '',
              avatarUrl: profile.photos?.[0]?.value,
            };
            done(null, await authService.oauthLogin('facebook', oauthProfile));
          } catch (err) {
            done(err as Error, false);
          }
        }
      )
    );
  }
}
