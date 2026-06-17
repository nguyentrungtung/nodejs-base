# Quickstart Guide: Node.js Modular Base Codebase

**Target**: Developer with no prior project knowledge running from scratch.
**Goal**: Full stack running locally in under 10 minutes.

---

## Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 20 LTS | `node --version` |
| npm | 10+ | `npm --version` |
| Docker + Docker Compose | 24+ | `docker compose version` |
| Git | any | `git --version` |
| openssl | any | `openssl version` |

---

## Step 1 — Clone & Install

```bash
git clone <repo-url> myapp
cd myapp

# Install all workspace dependencies (backend + frontend)
npm install
```

---

## Step 2 — Environment Setup

```bash
# Copy env files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**Required env vars in `backend/.env`** (already set for local dev in `.env.example`):

```env
# App
APP_PORT=3000
APP_ENV=development
LOG_LEVEL=info

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/myapp
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5433/myapp_test

# Redis
REDIS_URL=redis://localhost:6379

# JWT (RS256) — generated in Step 3
JWT_PRIVATE_KEY_BASE64=
JWT_PUBLIC_KEY_BASE64=

# Storage
STORAGE_PROVIDER=local
UPLOAD_DIR=./uploads

# CORS
CORS_ORIGINS=http://localhost:5173
```

---

## Step 3 — Generate RS256 Keys

```bash
cd backend

# Generate private + public key pair
openssl genrsa -out config/certs/private.pem 2048
openssl rsa -in config/certs/private.pem -pubout -out config/certs/public.pem

# Encode to Base64 for .env
echo "JWT_PRIVATE_KEY_BASE64=$(base64 -w 0 config/certs/private.pem)" >> .env
echo "JWT_PUBLIC_KEY_BASE64=$(base64 -w 0 config/certs/public.pem)" >> .env

cd ..
```

---

## Step 4 — Start Infrastructure

```bash
# Start PostgreSQL, Redis, Mailpit (mail UI), MinIO (optional S3)
docker compose up -d db redis mailpit

# Verify all services are healthy
docker compose ps
```

Expected output — all services show `healthy` or `running`:
```
NAME       STATUS
db         running (healthy)
redis      running (healthy)
mailpit    running
```

**Service URLs** (local dev):
| Service | URL |
|---------|-----|
| Backend API | http://localhost:3000 |
| Frontend | http://localhost:5173 |
| Mail UI (Mailpit) | http://localhost:8025 |
| MinIO Console | http://localhost:9001 |
| pgAdmin (optional) | http://localhost:5050 |

---

## Step 5 — Database Migration

```bash
cd backend

# Run all Prisma migrations
npx prisma migrate deploy

# (Development only) If starting fresh:
npx prisma migrate dev --name create_base_schema
```

---

## Step 6 — Seed the Database

```bash
# Run all seeds (permissions → roles → admin user → settings → sample data)
npx prisma db seed
```

Expected console output:
```
✔ 01_permissions — 35 permissions seeded
✔ 02_roles — 3 roles seeded (SUPER_ADMIN, ADMIN, USER)
✔ 03_role-permissions — permissions assigned to roles
✔ 04_admin-user — admin@example.com created
✔ 05_settings — 9 default settings seeded
✔ 06_sample-data — 10 demo users, sample data seeded (dev only)
Database seeded successfully.
```

---

## Step 7 — Start the Application

```bash
# From repo root — starts backend + frontend concurrently
npm run dev
```

Or start separately:
```bash
# Terminal 1 — Backend (Express on :3000)
npm run dev -w backend

# Terminal 2 — Frontend (Vite on :5173)
npm run dev -w frontend
```

---

## Step 8 — Verify Everything Works

### Health check
```bash
curl http://localhost:3000/api/v1/health
```
Expected:
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "ok",
    "cache": "ok",
    "uptime": 12.4
  }
}
```

### Login as admin
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin@123"}'
```
Expected:
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ...",
    "expiresIn": 900
  }
}
```

### Open API docs (development only)
Navigate to: http://localhost:3000/api/docs

---

## Step 9 — Run Tests

```bash
# Backend — unit + integration (requires db-test service)
docker compose up -d db-test
npm run test -w backend

# Backend — with coverage
npm run test:coverage -w backend

# Frontend — unit + component
npm run test -w frontend

# E2E (requires full stack running)
npm run test:e2e
```

---

## Common Commands

```bash
# Create a new database migration
cd backend && npx prisma migrate dev --name <verb_target>

# Re-run seeds (idempotent — safe to run multiple times)
cd backend && npx prisma db seed

# Open Prisma Studio (DB GUI)
cd backend && npx prisma studio

# Generate a new module via scaffold
cd backend && bash scripts/scaffold/module.sh <module-name>

# Reset everything (WARNING: destroys all data)
docker compose down -v && docker compose up -d db redis mailpit
cd backend && npx prisma migrate dev && npx prisma db seed

# View backend logs
docker compose logs -f app

# View mail sent in development
open http://localhost:8025
```

---

## Default Credentials

| Account | Email | Password | Role |
|---------|-------|----------|------|
| Super Admin | admin@example.com | Admin@123 | SUPER_ADMIN |
| Demo Admin | demo-admin@example.com | Demo@123 | ADMIN |
| Demo User | demo-user1@example.com | Demo@123 | USER |

> **Security**: Change all default passwords before deploying to any shared environment.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `ECONNREFUSED` on port 5432 | Run `docker compose up -d db` |
| `JWT_PRIVATE_KEY_BASE64` missing | Re-run Step 3 |
| `prisma migrate` fails | Check `DATABASE_URL` in `backend/.env` |
| Emails not received | Check Mailpit at http://localhost:8025 |
| Port 3000 in use | Change `APP_PORT` in `backend/.env` |
| `Cannot find module` error | Run `npm install` from repo root |
