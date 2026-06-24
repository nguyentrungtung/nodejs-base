# nodejs-base

A production-ready Node.js modular monolith — Express + TypeScript + Prisma + PostgreSQL + Redis + React SPA.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Local Development (with Docker)](#local-development-with-docker)
- [Production: Single VPS](#production-single-vps)
- [Production: Two VPS (Backend + Frontend separated)](#production-two-vps-backend--frontend-separated)
- [Environment Variables Reference](#environment-variables-reference)
- [Architecture](#architecture)
- [Common Commands](#common-commands)
- [Default Credentials](#default-credentials)
- [Service URLs](#service-urls)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Docker | 24+ | `docker --version` |
| Docker Compose | v2 (plugin) | `docker compose version` |
| Node.js | 20 LTS | `node --version` *(dev only)* |
| npm | 10+ | `npm --version` *(dev only)* |
| openssl | any | `openssl version` |
| Git | any | `git --version` |

> **Production only**: Docker + Docker Compose are sufficient on the backend VPS. Node.js is not required on the server.

---

## Local Development (with Docker)

Run infrastructure in Docker, code on your local machine for fast hot-reload.

### Step 1 — Clone & install

```bash
git clone <repo-url> myapp
cd myapp
npm install        # chạy ở ROOT — cài cả backend lẫn frontend nhờ npm workspaces
```

### Step 2 — Environment files

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### Step 3 — Generate RS256 key pair

```bash
mkdir -p backend/config/certs

# Generate private key
openssl genrsa -out backend/config/certs/private.pem 2048

# Derive public key
openssl rsa -in backend/config/certs/private.pem -pubout -out backend/config/certs/public.pem
```

Encode to Base64 và ghi vào `.env`:

**macOS:**
```bash
echo "JWT_PRIVATE_KEY_BASE64=$(base64 -i backend/config/certs/private.pem | tr -d '\n')" >> backend/.env
echo "JWT_PUBLIC_KEY_BASE64=$(base64 -i backend/config/certs/public.pem | tr -d '\n')"   >> backend/.env
```

**Linux:**
```bash
echo "JWT_PRIVATE_KEY_BASE64=$(base64 -w 0 backend/config/certs/private.pem)" >> backend/.env
echo "JWT_PUBLIC_KEY_BASE64=$(base64 -w 0 backend/config/certs/public.pem)"   >> backend/.env
```

> `tr -d '\n'` bắt buộc trên macOS vì `base64` mặc định xuống dòng sau 76 ký tự, sẽ làm hỏng giá trị trong `.env`.

### Step 4 — Start infrastructure services

```bash
docker compose up -d db redis mailpit
```

Wait for healthy status:

```bash
docker compose ps
# NAME      STATUS
# db        running (healthy)
# redis     running (healthy)
# mailpit   running
```

### Step 5 — Run migrations & seed

```bash
cd backend
npx prisma migrate deploy
npx prisma db seed
cd ..
```

Expected seed output:
```
✔ 01_permissions — 17 permissions seeded
✔ 02_roles — 3 roles seeded
✔ 03_role-permissions — permissions assigned
✔ 04_admin-user — admin@example.com created
✔ 05_settings — 9 default settings seeded
✔ 06_sample-data — demo users, audit logs, notifications seeded
Database seeded successfully.
```

### Step 6 — Start the app

```bash
# Backend + Frontend đồng thời (chạy từ root)
npm run dev

# Hoặc riêng từng cái:
npm run dev -w backend    # Express trên :3000
npm run dev -w frontend   # Vite trên :5173
```

### Step 7 — Verify

```bash
curl http://localhost:3000/api/v1/health
```

Open:
- Frontend: http://localhost:5173
- API Docs: http://localhost:3000/api/docs
- Mail catcher: http://localhost:8025

---

## Production: Single VPS

Toàn bộ backend + database + redis chạy trên một máy chủ. Frontend build thành static files và serve cùng server qua Nginx.

### Step 1 — Chuẩn bị server

```bash
# Install Docker (Ubuntu/Debian)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
```

### Step 2 — Clone repo lên server

```bash
git clone <repo-url> /opt/myapp
cd /opt/myapp
```

### Step 3 — Sinh RS256 keys

```bash
mkdir -p backend/config/certs
openssl genrsa -out backend/config/certs/private.pem 2048
openssl rsa -in backend/config/certs/private.pem -pubout -out backend/config/certs/public.pem
```

Lấy giá trị base64 (Linux):

```bash
base64 -w 0 backend/config/certs/private.pem
base64 -w 0 backend/config/certs/public.pem
```

### Step 4 — Tạo file môi trường production

```bash
cp backend/.env.example backend/.env.production
```

Chỉnh sửa `backend/.env.production`:

```env
APP_PORT=3000
APP_ENV=production
LOG_LEVEL=info
NODE_ENV=production

# Dùng tên service "db" và "redis" làm hostname trong Docker Compose
DATABASE_URL=postgresql://postgres:CHANGE_DB_PASSWORD@db:5432/myapp
REDIS_URL=redis://:CHANGE_REDIS_PASSWORD@redis:6379

JWT_PRIVATE_KEY_BASE64=<output từ lệnh base64 ở trên>
JWT_PUBLIC_KEY_BASE64=<output từ lệnh base64 ở trên>
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d

STORAGE_PROVIDER=local
UPLOAD_DIR=/app/uploads
MAX_FILE_SIZE_MB=10
BASE_URL=https://yourdomain.com

# Cho phép frontend origin
CORS_ORIGINS=https://yourdomain.com

QUEUE_DRIVER=bullmq

SMTP_HOST=smtp.yourprovider.com
SMTP_PORT=587
SMTP_USER=noreply@yourdomain.com
SMTP_PASS=your-smtp-password
SMTP_FROM=noreply@yourdomain.com
```

### Step 5 — Tạo docker-compose.prod.yml

```yaml
version: '3.9'

services:
  db:
    image: postgres:15-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: CHANGE_DB_PASSWORD
      POSTGRES_DB: myapp
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U postgres']
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --appendonly yes --requirepass CHANGE_REDIS_PASSWORD
    volumes:
      - redis_data:/data
    healthcheck:
      test: ['CMD', 'redis-cli', '-a', 'CHANGE_REDIS_PASSWORD', 'ping']
      interval: 10s
      timeout: 5s
      retries: 5

  app:
    build:
      context: .
      dockerfile: backend/Dockerfile
    restart: unless-stopped
    env_file:
      - backend/.env.production
    ports:
      - '3000:3000'
    volumes:
      - uploads_data:/app/uploads
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy

  migrate:
    build:
      context: .
      dockerfile: backend/Dockerfile
    env_file:
      - backend/.env.production
    command: >
      sh -c "cd /app/backend && npx prisma migrate deploy && npx prisma db seed"
    depends_on:
      db:
        condition: service_healthy
    profiles:
      - migrate

volumes:
  postgres_data:
  redis_data:
  uploads_data:
```

### Step 6 — Build & Deploy

```bash
# Build Docker image
docker compose -f docker-compose.prod.yml build app

# Chạy migration + seed (chỉ lần đầu)
docker compose -f docker-compose.prod.yml run --rm migrate

# Khởi động
docker compose -f docker-compose.prod.yml up -d

# Verify
curl http://localhost:3000/api/v1/health
```

### Step 7 — Build frontend và serve qua Nginx

Trên máy local (hoặc CI), build frontend với URL trỏ đến server:

```bash
VITE_API_URL=https://yourdomain.com npm run build -w frontend
```

Copy thư mục `frontend/dist/` lên server:

```bash
scp -r frontend/dist/ user@your-server-ip:/opt/myapp/frontend/dist/
```

Cài Nginx trên server và cấu hình `/etc/nginx/sites-available/myapp`:

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Backend API
    location /api/ {
        proxy_pass         http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
    }

    # Frontend static files
    location / {
        root  /opt/myapp/frontend/dist;
        try_files $uri $uri/ /index.html;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/myapp /etc/nginx/sites-enabled/
sudo certbot --nginx -d yourdomain.com
sudo systemctl reload nginx
```

### Deploying updates

```bash
cd /opt/myapp
git pull
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml up -d --no-deps app
```

---

## Production: Two VPS (Backend + Frontend separated)

Dùng khi muốn scale riêng, hoặc host frontend trên CDN/hosting tĩnh.

```
VPS 1 (Backend)                     VPS 2 (Frontend)
┌──────────────────────────┐        ┌──────────────────────────┐
│  Docker Compose          │        │  Nginx (static files)    │
│  ├── app (Express :3000) │◄───────│  /frontend/dist/         │
│  ├── db (PostgreSQL)     │  API   │  https://app.domain.com  │
│  └── redis               │  calls │                          │
│  https://api.domain.com  │        │                          │
└──────────────────────────┘        └──────────────────────────┘
```

---

### VPS 1 — Backend

#### 1. Clone & chuẩn bị

```bash
git clone <repo-url> /opt/myapp
cd /opt/myapp
```

#### 2. Sinh RS256 keys (Linux)

```bash
mkdir -p backend/config/certs
openssl genrsa -out backend/config/certs/private.pem 2048
openssl rsa -in backend/config/certs/private.pem -pubout -out backend/config/certs/public.pem

# Lấy giá trị để điền vào .env
base64 -w 0 backend/config/certs/private.pem
base64 -w 0 backend/config/certs/public.pem
```

#### 3. Tạo `backend/.env.production`

```env
APP_PORT=3000
APP_ENV=production
NODE_ENV=production
LOG_LEVEL=info

DATABASE_URL=postgresql://postgres:CHANGE_DB_PASSWORD@db:5432/myapp
REDIS_URL=redis://:CHANGE_REDIS_PASSWORD@redis:6379

JWT_PRIVATE_KEY_BASE64=<base64 của private.pem>
JWT_PUBLIC_KEY_BASE64=<base64 của public.pem>
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d

STORAGE_PROVIDER=local
UPLOAD_DIR=/app/uploads
MAX_FILE_SIZE_MB=10
BASE_URL=https://api.yourdomain.com

# QUAN TRỌNG: trỏ đến domain của frontend VPS
CORS_ORIGINS=https://app.yourdomain.com

QUEUE_DRIVER=bullmq

SMTP_HOST=smtp.yourprovider.com
SMTP_PORT=587
SMTP_USER=noreply@yourdomain.com
SMTP_PASS=your-smtp-password
SMTP_FROM=noreply@yourdomain.com
```

#### 4. Tạo `docker-compose.prod.yml` (chỉ backend, không có frontend)

```yaml
version: '3.9'

services:
  db:
    image: postgres:15-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: CHANGE_DB_PASSWORD
      POSTGRES_DB: myapp
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U postgres']
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --appendonly yes --requirepass CHANGE_REDIS_PASSWORD
    volumes:
      - redis_data:/data
    healthcheck:
      test: ['CMD', 'redis-cli', '-a', 'CHANGE_REDIS_PASSWORD', 'ping']
      interval: 10s
      timeout: 5s
      retries: 5

  app:
    build:
      context: .
      dockerfile: backend/Dockerfile
    restart: unless-stopped
    env_file:
      - backend/.env.production
    ports:
      - '3000:3000'
    volumes:
      - uploads_data:/app/uploads
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy

  migrate:
    build:
      context: .
      dockerfile: backend/Dockerfile
    env_file:
      - backend/.env.production
    command: >
      sh -c "cd /app/backend && npx prisma migrate deploy && npx prisma db seed"
    depends_on:
      db:
        condition: service_healthy
    profiles:
      - migrate

volumes:
  postgres_data:
  redis_data:
  uploads_data:
```

#### 5. Build & Deploy backend

```bash
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml up -d
```

#### 6. Cấu hình Nginx trên VPS 1 (expose API qua HTTPS)

Cài Nginx trên VPS 1, tạo `/etc/nginx/sites-available/api`:

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name api.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    location / {
        proxy_pass         http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/api /etc/nginx/sites-enabled/
sudo certbot --nginx -d api.yourdomain.com
sudo systemctl reload nginx
```

Verify: `curl https://api.yourdomain.com/api/v1/health`

---

### VPS 2 — Frontend

Frontend là static files (HTML/CSS/JS), **không cần Docker, không cần Node.js** trên server — chỉ cần Nginx.

#### 1. Build frontend trên máy local (hoặc CI)

```bash
# macOS / Linux — chạy từ root repo
VITE_API_URL=https://api.yourdomain.com npm run build -w frontend
```

Hoặc tạo file `frontend/.env.production`:

```env
VITE_API_URL=https://api.yourdomain.com
VITE_APP_NAME=MyApp
```

Rồi build:

```bash
npm run build -w frontend   # tạo ra frontend/dist/
```

#### 2. Upload dist lên VPS 2

```bash
# Copy thư mục dist lên server
scp -r frontend/dist/ user@vps2-ip:/var/www/myapp/

# Hoặc dùng rsync (nhanh hơn khi update)
rsync -avz --delete frontend/dist/ user@vps2-ip:/var/www/myapp/
```

#### 3. Cài Nginx trên VPS 2

```bash
sudo apt install nginx -y
sudo certbot --nginx -d app.yourdomain.com
```

Cấu hình `/etc/nginx/sites-available/frontend`:

```nginx
server {
    listen 80;
    server_name app.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name app.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/app.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.yourdomain.com/privkey.pem;

    root /var/www/myapp;
    index index.html;

    # React Router — tất cả route trả về index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/frontend /etc/nginx/sites-enabled/
sudo systemctl reload nginx
```

#### 4. Verify

Mở trình duyệt: `https://app.yourdomain.com`  
Login → frontend gọi API đến `https://api.yourdomain.com` ✓

#### Deploying frontend updates

```bash
# Trên máy local: build lại
npm run build -w frontend

# Upload lên VPS 2
rsync -avz --delete frontend/dist/ user@vps2-ip:/var/www/myapp/
# Nginx không cần restart — file tĩnh tự động được serve mới
```

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `APP_PORT` | No | `3000` | HTTP server port |
| `APP_ENV` | No | `development` | `development` / `production` |
| `LOG_LEVEL` | No | `info` | `debug` / `info` / `warn` / `error` |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `REDIS_URL` | **Yes** | — | Redis connection string |
| `JWT_PRIVATE_KEY_BASE64` | **Yes** | — | RS256 private key (base64, no newlines) |
| `JWT_PUBLIC_KEY_BASE64` | **Yes** | — | RS256 public key (base64, no newlines) |
| `JWT_ACCESS_TOKEN_EXPIRY` | No | `15m` | Access token TTL |
| `JWT_REFRESH_TOKEN_EXPIRY` | No | `7d` | Refresh token TTL |
| `CORS_ORIGINS` | No | `http://localhost:5173` | Comma-separated allowed origins |
| `STORAGE_PROVIDER` | No | `local` | `local` / `s3` / `gcs` |
| `UPLOAD_DIR` | No | `./uploads` | Upload directory (local storage) |
| `MAX_FILE_SIZE_MB` | No | `10` | Max upload size in MB |
| `BASE_URL` | No | `http://localhost:3000` | Public URL (for file links) |
| `QUEUE_DRIVER` | No | `bullmq` | `bullmq` / `memory` (tests) |

**Frontend env** (prefix `VITE_` — baked vào lúc build, không phải runtime):

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_URL` | `http://localhost:3000` | Backend API base URL |
| `VITE_APP_NAME` | `MyApp` | App display name |

---

## Architecture

```
nodejs-base/
├── backend/                    # Express API (port 3000)
│   ├── src/
│   │   ├── modules/            # 9 business modules
│   │   │   ├── auth/           # JWT, token rotation, email verification
│   │   │   ├── user/           # Profile, sessions, status management
│   │   │   ├── rbac/           # Roles, permissions, user-role assignment
│   │   │   ├── settings/       # Redis-cached dynamic configuration
│   │   │   ├── storage/        # File upload (local / S3 / GCS)
│   │   │   ├── i18n/           # Language detection, locale files
│   │   │   ├── audit/          # Immutable operation log
│   │   │   ├── notification/   # In-app + email + push + SMS channels
│   │   │   ├── mail/           # SMTP via nodemailer + cockatiel
│   │   │   └── health/         # Liveness probe
│   │   └── common/             # Shared: DB, Redis, queue, events, middleware
│   ├── prisma/
│   │   ├── schema.prisma       # 13 entities, tbl_ prefix
│   │   ├── migrations/         # SQL migration files
│   │   └── seeds/              # 01_permissions → 06_sample-data
│   ├── Dockerfile              # Multi-stage build (builder + runtime)
│   └── scripts/scaffold/       # module.sh, migration.sh, seeder.sh
├── frontend/                   # React 18 + Vite SPA (port 5173)
│   ├── src/
│   │   ├── app/                # Providers, router, global CSS
│   │   ├── pages/              # Login, Dashboard, Profile, Roles, Settings, Audit
│   │   ├── features/           # Auth forms, profile form, role management
│   │   ├── widgets/            # AppShell (sidebar + header)
│   │   └── shared/             # Axios client, Zustand auth store, UI primitives
│   └── tests/e2e/              # Playwright E2E tests
├── docs/
│   ├── CHANGELOG.md
│   └── work-log/2026-06.md
├── docker-compose.yml          # Dev infra (db, db-test, redis, mailpit, minio)
└── README.md
```

Each backend module follows a strict 7-file layout:
```
<module>/
  <module>.types.ts      — TypeScript domain types
  <module>.schema.ts     — Zod validation schemas
  <module>.repository.ts — Prisma queries (data layer)
  <module>.service.ts    — Business logic
  <module>.controller.ts — HTTP request/response handlers
  <module>.routes.ts     — Express Router + OpenAPI @swagger docs
  index.ts               — Public API exports (no internals leaked)
```

---

## Common Commands

```bash
# ── Development ───────────────────────────────────────────────────────────────
npm run dev                        # Backend + frontend cùng lúc (từ root)
npm run dev -w backend             # Backend only (port 3000)
npm run dev -w frontend            # Frontend only (port 5173)

# ── Database ──────────────────────────────────────────────────────────────────
cd backend
npx prisma migrate dev --name <verb_noun>   # Tạo migration mới (dev)
npx prisma migrate deploy                    # Apply migrations (prod/CI)
npx prisma db seed                           # Chạy tất cả seeds (idempotent)
npx prisma studio                            # Mở DB GUI trên port 5555
npx prisma migrate reset                     # Wipe + re-migrate + re-seed (dev)

# ── Scaffold ──────────────────────────────────────────────────────────────────
./scripts/scaffold/module.sh <name>          # Tạo module mới (7 files)
./scripts/scaffold/migration.sh <verb_noun>  # Tạo migration stub
./scripts/scaffold/seeder.sh 07_my-seeder    # Tạo seeder stub

# ── Tests ─────────────────────────────────────────────────────────────────────
npm run test -w backend            # Unit + integration tests
docker compose up -d db-test       # Bắt buộc cho integration tests

# ── Docker (production) ───────────────────────────────────────────────────────
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml logs -f app
docker compose -f docker-compose.prod.yml down

# ── Frontend build ────────────────────────────────────────────────────────────
VITE_API_URL=https://api.yourdomain.com npm run build -w frontend
rsync -avz --delete frontend/dist/ user@vps2:/var/www/myapp/
```

---

## Default Credentials

| Account | Email | Password | Role |
|---------|-------|----------|------|
| Super Admin | admin@example.com | Admin@123 | SUPER_ADMIN |
| Demo Admin 1 | demo-admin-1@example.com | Demo@123 | ADMIN |
| Demo Admin 2 | demo-admin-2@example.com | Demo@123 | ADMIN |
| Demo User 1–8 | demo-user-{1-8}@example.com | Demo@123 | USER |

> **Security**: Đổi toàn bộ mật khẩu mặc định trước khi deploy lên môi trường thực tế.

---

## Service URLs

| Service | URL | Auth |
|---------|-----|------|
| Backend API | http://localhost:3000/api/v1 | — |
| API Docs (Swagger) | http://localhost:3000/api/docs | dev only |
| Health Check | http://localhost:3000/api/v1/health | public |
| Frontend SPA | http://localhost:5173 | — |
| Mailpit (email catcher) | http://localhost:8025 | dev only |
| Mailpit SMTP | localhost:1025 | dev only |
| MinIO Console (S3-compat) | http://localhost:9001 | minioadmin / minioadmin |
| MinIO API | http://localhost:9000 | dev only |
| Prisma Studio | http://localhost:5555 | `npx prisma studio` |
| PostgreSQL | localhost:5432 | postgres / postgres |
| Redis | localhost:6379 | — |

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `ECONNREFUSED` port 5432 | `docker compose up -d db` |
| `ECONNREFUSED` port 6379 | `docker compose up -d redis` |
| `base64: invalid argument` trên macOS | Dùng `base64 -i file \| tr -d '\n'` thay vì `base64 -w 0 file` |
| `JWT_PRIVATE_KEY_BASE64` missing | Re-run Step 3 (Generate RS256 keys) |
| JWT verify error (invalid key) | Kiểm tra không có ký tự newline `\n` trong giá trị base64 |
| `prisma migrate deploy` fails | Kiểm tra `DATABASE_URL` — dùng `db` làm hostname khi chạy trong Docker |
| Seed fails với "relation does not exist" | Chạy `npx prisma migrate deploy` trước |
| `Cannot find module` | Chạy `npm install` từ root repo |
| Port 3000 đang bị dùng | Đổi `APP_PORT` trong `backend/.env` |
| Emails không xuất hiện | Kiểm tra Mailpit tại http://localhost:8025 |
| CORS error từ frontend | Kiểm tra `CORS_ORIGINS` trong `backend/.env` — phải khớp đúng origin frontend |
| Frontend gọi sai API URL | Kiểm tra `VITE_API_URL` trong `frontend/.env` — rebuild nếu đã sửa |
| App container crash khi start | `docker compose -f docker-compose.prod.yml logs app` |
| Database chưa được seed ở prod | `docker compose -f docker-compose.prod.yml run --rm migrate` |
