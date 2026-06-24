# Frontend Dev Quickstart: Enterprise SaaS UI

**Branch**: `002-frontend-ui-design`

## Prerequisites

Spec 001 backend đã chạy (Docker Compose up, migrations done, seed done).

```bash
# 1. Clone repo và checkout branch
git checkout 002-frontend-ui-design

# 2. Backend phải đang chạy
docker compose up -d
# Verify: GET http://localhost:4000/api/v1/health → {"status":"ok"}

# 3. Install deps (nếu chưa có)
npm install

# 4. Copy env
cp frontend/.env.example frontend/.env
# VITE_API_URL=http://localhost:4000

# 5. Start frontend dev server
npm run dev -w frontend
# → http://localhost:3000
```

## Dev Accounts (từ seed spec 001)

| Role | Email | Password |
|---|---|---|
| SUPER_ADMIN | admin@example.com | Admin@123 |
| ADMIN | admin2@example.com | Demo@123 |
| USER | user1@example.com | Demo@123 |

## Key Files

| Mục đích | File |
|---|---|
| Routes | `frontend/src/app/router.tsx` |
| Theme logic | `frontend/src/shared/hooks/useTheme.ts` |
| API client | `frontend/src/shared/api/client.ts` |
| Auth store (Zustand) | `frontend/src/shared/hooks/useAuth.ts` |
| CSS tokens light/dark | `frontend/src/app/globals.css` |
| Design mockups | `design-frontend/stitch_enterprise_saas_foundation_shell/` |

## Test OAuth locally

Google/Facebook OAuth cần credentials thật. Để test local:
1. Tạo Google OAuth app tại console.cloud.google.com → OAuth 2.0 credentials
2. Add `http://localhost:4000/api/v1/auth/google/callback` vào Authorized redirect URIs
3. Set `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `backend/.env`

## Chạy tests

```bash
# Unit tests frontend
npm run test -w frontend

# E2E (cần backend + frontend đang chạy)
npm run test:e2e -w frontend
```
