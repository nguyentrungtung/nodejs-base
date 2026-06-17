# Skill: Docker Compose — Node.js Express + React

> **Location**: `.specify/skills/docker-compose.md`
> **Trigger**: Khi setup project mới, hoặc khi cần thêm service vào Docker Compose.
> **Output**: `docker-compose.yml`, `Dockerfile`, `.dockerignore`, `.env.example`

---

## File 1 — `docker-compose.yml`

```yaml
version: "3.9"

services:
  # ─── Application ──────────────────────────────────────────
  app:
    build:
      context: ./backend
      dockerfile: Dockerfile
      target: development
    container_name: ${APP_NAME:-myapp}-api
    restart: unless-stopped
    ports:
      - "${APP_PORT:-3000}:3000"
    env_file: .env
    volumes:
      - ./backend/src:/app/src            # Hot-reload source
      - ./backend/prisma:/app/prisma      # Prisma schema + migrations
      - app_node_modules:/app/node_modules # Persist node_modules in volume
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - app-network

  # ─── Frontend (dev server) ────────────────────────────────
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      target: development
    container_name: ${APP_NAME:-myapp}-web
    restart: unless-stopped
    ports:
      - "${FRONTEND_PORT:-5173}:5173"
    volumes:
      - ./frontend/src:/app/src
      - frontend_node_modules:/app/node_modules
    environment:
      - VITE_API_URL=http://localhost:${APP_PORT:-3000}/api/v1
    networks:
      - app-network

  # ─── PostgreSQL (primary) ─────────────────────────────────
  db:
    image: postgres:15-alpine
    container_name: ${APP_NAME:-myapp}-db
    restart: unless-stopped
    ports:
      - "${DB_PORT:-5432}:5432"
    environment:
      POSTGRES_DB: ${DB_NAME:-myapp}
      POSTGRES_USER: ${DB_USER:-postgres}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-postgres}
    volumes:
      - db_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-postgres}"]
      interval: 5s
      timeout: 5s
      retries: 5
    networks:
      - app-network

  # ─── PostgreSQL (test — isolated, tmpfs for speed) ────────
  db-test:
    image: postgres:15-alpine
    container_name: ${APP_NAME:-myapp}-db-test
    ports:
      - "${DB_TEST_PORT:-5433}:5432"
    environment:
      POSTGRES_DB: ${DB_NAME:-myapp}_test
      POSTGRES_USER: ${DB_USER:-postgres}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-postgres}
    tmpfs:
      - /var/lib/postgresql/data    # RAM disk — fast, auto-clean
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-postgres}"]
      interval: 3s
      timeout: 3s
      retries: 3
    networks:
      - app-network

  # ─── Redis (cache + queue + session + token blacklist) ────
  redis:
    image: redis:7-alpine
    container_name: ${APP_NAME:-myapp}-redis
    restart: unless-stopped
    ports:
      - "${REDIS_PORT:-6379}:6379"
    command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 3
    networks:
      - app-network

  # ─── Mailpit (dev email catcher — replaces Mailhog) ──────
  mailpit:
    image: axllent/mailpit:latest
    container_name: ${APP_NAME:-myapp}-mail
    restart: unless-stopped
    ports:
      - "8025:8025"    # Web UI: http://localhost:8025
      - "1025:1025"    # SMTP
    networks:
      - app-network

  # ─── MinIO (S3-compatible local storage) ──────────────────
  minio:
    image: minio/minio:latest
    container_name: ${APP_NAME:-myapp}-minio
    restart: unless-stopped
    ports:
      - "9000:9000"    # API
      - "9001:9001"    # Console UI: http://localhost:9001
    environment:
      MINIO_ROOT_USER: ${S3_ACCESS_KEY:-minioadmin}
      MINIO_ROOT_PASSWORD: ${S3_SECRET_KEY:-minioadmin}
    command: server /data --console-address ":9001"
    volumes:
      - minio_data:/data
    networks:
      - app-network

  # ─── Adminer (DB management UI) ──────────────────────────
  adminer:
    image: adminer:latest
    container_name: ${APP_NAME:-myapp}-adminer
    restart: unless-stopped
    ports:
      - "8080:8080"    # http://localhost:8080
    networks:
      - app-network

volumes:
  db_data:
  redis_data:
  minio_data:
  app_node_modules:
  frontend_node_modules:

networks:
  app-network:
    driver: bridge
```

---

## File 2 — `backend/Dockerfile`

```dockerfile
# ─── Stage 1: Dependencies ──────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ─── Stage 2: Development (with hot-reload) ─────────────────
FROM node:20-alpine AS development
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
# Source mounted via volume in docker-compose
CMD ["npm", "run", "dev"]

# ─── Stage 3: Build ─────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# ─── Stage 4: Production ────────────────────────────────────
FROM node:20-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/prisma ./prisma

USER appuser
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

---

## File 3 — `frontend/Dockerfile`

```dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-alpine AS development
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json vite.config.ts tsconfig.json tailwind.config.ts postcss.config.js ./
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM nginx:alpine AS production
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

---

## File 4 — `.dockerignore`

```
node_modules/
dist/
build/
coverage/
.git/
.env
.env.local
*.log
.vscode/
.idea/
```

---

## File 5 — `.env.example`

```bash
# ─── App ────────────────────────────────────────────────────
APP_NAME=myapp
APP_PORT=3000
APP_ENV=development
LOG_LEVEL=info
FRONTEND_PORT=5173

# ─── Database ───────────────────────────────────────────────
DB_HOST=db
DB_PORT=5432
DB_NAME=myapp
DB_USER=postgres
DB_PASSWORD=postgres
DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}

# ─── Test Database ──────────────────────────────────────────
DB_TEST_HOST=db-test
DB_TEST_PORT=5433
DATABASE_TEST_URL=postgresql://${DB_USER}:${DB_PASSWORD}@${DB_TEST_HOST}:5432/${DB_NAME}_test

# ─── Redis ──────────────────────────────────────────────────
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_URL=redis://${REDIS_HOST}:${REDIS_PORT}

# ─── JWT (RS256) ────────────────────────────────────────────
# Generate: openssl genrsa -out private.pem 2048 && openssl rsa -in private.pem -pubout -out public.pem
# Then base64 encode: cat private.pem | base64 -w 0
JWT_PRIVATE_KEY_BASE64=
JWT_PUBLIC_KEY_BASE64=
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# ─── Mail (Mailpit in dev) ──────────────────────────────────
SMTP_HOST=mailpit
SMTP_PORT=1025
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=noreply@myapp.local

# ─── Storage (MinIO in dev) ─────────────────────────────────
STORAGE_PROVIDER=s3
S3_ENDPOINT=http://minio:9000
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET=myapp-uploads
S3_REGION=us-east-1
```

---

## Quick start commands (paste vào README)

```bash
# 1. Clone & setup
git clone <repo-url> && cd <project>
cp .env.example .env

# 2. Start all services
docker compose up -d

# 3. Run migrations
docker compose exec app npx prisma migrate dev

# 4. Seed data
docker compose exec app npx prisma db seed

# 5. Open in browser
#    App:      http://localhost:3000
#    Frontend: http://localhost:5173
#    Mail UI:  http://localhost:8025
#    MinIO:    http://localhost:9001
#    Adminer:  http://localhost:8080

# 6. Run tests
docker compose exec app npm test

# 7. View logs
docker compose logs -f app

# 8. Stop
docker compose down

# 9. Nuclear reset (delete all data)
docker compose down -v && docker compose up -d
```
