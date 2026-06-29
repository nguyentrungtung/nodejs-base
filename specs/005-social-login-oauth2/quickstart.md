# Developer Quickstart: Social Login OAuth2

**Feature**: `005-social-login-oauth2`

---

## Prerequisites

1. Google Cloud Console app with OAuth2 credentials (client ID + secret)
2. Facebook Developer App with Facebook Login enabled (app ID + secret)
3. PostgreSQL + Redis running (`docker compose up -d db redis`)
4. Backend + frontend env configured

---

## Setup Sequence

### 1. Apply migration

```bash
cd backend
npx prisma migrate dev --name add_avatar_url_to_users
```

### 2. Re-seed settings

```bash
npx tsx prisma/seed.ts
# Adds: oauth.google.enabled, oauth.google.client_id, oauth.google.client_secret,
#        oauth.facebook.enabled, oauth.facebook.app_id, oauth.facebook.app_secret
```

### 3. Configure credentials via Admin UI

Visit `http://localhost:5173` → Login as admin → Settings → Social Auth

Or via API:
```bash
TOKEN="<admin_jwt>"
curl -X PATCH http://localhost:3000/api/v1/settings/oauth.google.client_id \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"value": "YOUR_GOOGLE_CLIENT_ID"}'

curl -X PATCH http://localhost:3000/api/v1/settings/oauth.google.client_secret \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"value": "YOUR_GOOGLE_CLIENT_SECRET"}'

curl -X PATCH http://localhost:3000/api/v1/settings/oauth.google.enabled \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"value": true}'
```

After enabling, the Google button will appear on the login page within 5 minutes (public settings cache TTL). For immediate effect: refresh the page.

---

## Integration Scenarios

### Scenario A — New user signs in with Google

1. User clicks "Tiếp tục với Google" on login page
2. Browser → `GET /api/v1/auth/google` → middleware checks `oauth.google.enabled=true` → Passport redirects to Google
3. User consents → Google redirects to `GET /api/v1/auth/google/callback?code=...&state=...`
4. Backend verifies CSRF state → Passport strategy callback fires → `authService.oauthLogin('google', profile)`
5. New user created: `{ email, firstName, lastName, avatarUrl, passwordHash: null, emailVerified: true }`
6. `user.oauth_registered` event emitted → notification module may send welcome email
7. Tokens issued → redirect to `http://localhost:5173/auth/callback?access_token=<jwt>`
8. `OAuthCallbackPage` stores token → redirect to `/` (dashboard)

**Expected result**: User sees dashboard. Profile shows name/avatar from Google, no "Change Password" section.

### Scenario B — Existing email user links Google

1. User with `email=user@example.com` (has password) clicks "Tiếp tục với Google"
2. Google returns same email → `authService.oauthLogin` finds existing user → links OAuthProvider record
3. No new user created. Tokens issued for existing account.

**Expected result**: User logged in as their existing account. Profile shows `linkedProviders: ['google']` AND `hasPassword: true` → both sections visible.

### Scenario C — Admin disables Google OAuth

1. Admin PATCH `oauth.google.enabled` → `false`
2. Redis cache invalidated immediately
3. Next `GET /api/v1/auth/google` → `requireOAuthEnabled('google')` middleware returns 503
4. Public settings cache expires within 5 min → Google button disappears from login page

### Scenario D — Admin updates Google credentials

1. Admin PATCH `oauth.google.client_id` and `oauth.google.client_secret`
2. `setting.updated` event emitted → `registerOAuthStrategies()` re-runs with new credentials
3. Next Google OAuth flow uses new credentials (no restart)

---

## Test Endpoints

```bash
# Check which providers are enabled (public, no auth)
curl http://localhost:3000/api/v1/settings/public | jq '.data[] | select(.key | startswith("oauth."))'

# Initiate Google OAuth (will redirect)
curl -v http://localhost:3000/api/v1/auth/google

# Initiate when disabled (expect 503)
curl http://localhost:3000/api/v1/auth/google  # if oauth.google.enabled=false
```

---

## Google App Setup (for local dev)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials
2. Create OAuth 2.0 Client ID → Web application
3. Authorized redirect URI: `http://localhost:3000/api/v1/auth/google/callback`
4. Copy Client ID and Client Secret → paste into Admin Settings UI

## Facebook App Setup (for local dev)

1. Go to [Facebook Developers](https://developers.facebook.com/) → My Apps → Create App
2. Add Facebook Login product → Settings → Valid OAuth Redirect URIs:
   `http://localhost:3000/api/v1/auth/facebook/callback`
3. Copy App ID and App Secret → paste into Admin Settings UI
