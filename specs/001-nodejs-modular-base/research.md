# Research: Node.js Modular Base Codebase

**Feature**: `001-nodejs-modular-base` | **Date**: 2026-06-16

All NEEDS CLARIFICATION items from Technical Context are resolved here. Every decision is documented with rationale and rejected alternatives.

---

## Decision Log

### D-001 — JWT Algorithm

**Decision**: RS256 (RSA + SHA-256) asymmetric signing.

**Rationale**: Constitution P18 explicitly bans HS256. RS256 allows any service to verify tokens using the public key without possessing signing authority. This is the correct choice for any system that may eventually split into microservices — the Auth module holds the private key exclusively, all other modules only need the public key.

**Alternatives considered**:
- HS256 (symmetric HMAC) — **REJECTED** by constitution (P18). Every service that verifies tokens must hold the secret, which leaks signing authority and makes key rotation catastrophic.
- ES256 (ECDSA) — valid alternative, smaller key size. Rejected in favour of RS256 for wider library support and tooling familiarity.

**Implementation**: Generate `private.pem` + `public.pem` via `openssl genrsa -out private.pem 2048 && openssl rsa -in private.pem -pubout -out public.pem`. Store in `backend/config/certs/` (git-ignored). Load from env as Base64 in CI/production (`JWT_PRIVATE_KEY_BASE64`, `JWT_PUBLIC_KEY_BASE64`).

---

### D-002 — In-Process Event Bus

**Decision**: `mitt` (tiny, typed, zero-dependency event emitter).

**Rationale**: For a monolith, an in-process event bus avoids network overhead while providing the same publisher/subscriber decoupling. `mitt` has TypeScript generics support, making the `DomainEvents` typed map enforceable at compile time. The `DomainEventBus` interface abstracts the implementation — swapping to Kafka later requires only a new adapter, not touching any business code.

**Alternatives considered**:
- Node.js `EventEmitter` — no TypeScript generics, cannot enforce typed event maps.
- `EventEmitter2` — more features (namespaces, wildcards) than needed for monolith phase.
- Kafka (immediate) — massively over-engineered for monolith; add when extracting microservices.

**Transaction safety rule**: `eventBus.emit()` is called **after** the `await` on the DB operation completes. Never emit inside a `$transaction` block.

---

### D-003 — Background Job Queue

**Decision**: BullMQ 5.x backed by Redis 7.

**Rationale**: BullMQ is the production successor to Bull. It supports priority queues, delayed jobs, repeatable jobs (cron), DLQ (failed jobs kept for inspection), job progress tracking, and a `Bull Board` UI. Redis connection is shared with the token blacklist and cache singletons. BullMQ's job scheduler (`upsertJobScheduler`) replaces a separate cron daemon.

**Alternatives considered**:
- `agenda` (MongoDB-backed) — requires separate MongoDB instance; no Redis sharing.
- `node-cron` — in-process only, no persistence, no retry, no DLQ.
- RabbitMQ — valid for multi-service, overkill for monolith. `DomainEventBus` interface means we can swap later.
- Kafka — event streaming platform, not a job queue. Different use case.

**Queue priority levels**: `critical` (password reset, payment), `high` (order confirmation), `default` (welcome email), `low` (reports, cleanup).

---

### D-004 — File Storage Strategy

**Decision**: Strategy + Adapter pattern. `LocalFileStorageAdapter` for development, `S3FileStorageAdapter` for production, `GcsFileStorageAdapter` as stub.

**Rationale**: The `FileStorage` interface makes the storage backend invisible to the service layer. `STORAGE_PROVIDER=local|s3|gcs` env var selects the adapter at boot. Local adapter stores to `backend/uploads/` (mounted as Docker volume in dev). S3 adapter uses `@aws-sdk/client-s3` with pre-signed URLs for direct download.

**Alternatives considered**:
- Always S3 — requires AWS credentials in dev, slows onboarding. Local adapter solves this.
- MinIO (S3-compatible local) — provided in `docker-compose.yml` as optional service, but local filesystem is simpler for the base codebase.
- Cloudinary — vendor lock-in, not self-hostable.

**File validation**: Zod schema checks MIME type against `ALLOWED_IMAGE_TYPES` and `ALLOWED_DOC_TYPES` constants. Multer `limits.fileSize` = 10MB enforced at middleware level before the file reaches the service.

---

### D-005 — i18n Library

**Decision**: `i18next` + `i18next-http-middleware` (backend) + `i18next` + `react-i18next` (frontend).

**Rationale**: `i18next` is the most widely adopted i18n library in the Node.js ecosystem. `i18next-http-middleware` adds Express integration: language detection from `Accept-Language` header, URL parameter, or cookie. Backend locale files in `src/locales/{lang}.json`. Frontend loads translations via `GET /api/v1/i18n/:lang` (served from backend) or bundled for offline support.

**Language resolution order (backend)**:
1. Authenticated user's saved `locale` in `tbl_users.locale`
2. `Accept-Language` HTTP header
3. Default locale from `tbl_settings` (`app.locale.default`)
4. Fallback: `en`

**Initial locales**: `en` (English) and `vi` (Vietnamese). Adding a new locale = add `{lang}.json` file, no code changes.

**Alternatives considered**:
- `intl-messageformat` (ICU) — powerful but verbose. `i18next` is simpler for REST API error messages.
- Custom solution — not needed given i18next's maturity.

---

### D-006 — Rate Limiting

**Decision**: `express-rate-limit` with `rate-limit-redis` store.

**Rationale**: Redis-backed store ensures rate limits are shared across all application instances (horizontal scaling). Auth endpoints (login, register, forgot-password) are rate-limited most aggressively (10 req/min per IP). General API endpoints get 100 req/min per IP. Redis key format: `rl:{endpoint}:{ip}`.

**Config**:
- Auth endpoints: `windowMs: 60_000`, `max: 10`
- Public API: `windowMs: 60_000`, `max: 100`
- Authenticated API: `windowMs: 60_000`, `max: 500`

**Alternatives considered**:
- In-memory store (default) — does not work with multiple app instances.
- Nginx-level rate limiting — valid, but requires infra changes; app-level is more portable.

---

### D-007 — Circuit Breaker for External Services

**Decision**: `cockatiel` library.

**Rationale**: Lightweight, TypeScript-native, composable policy API. Policies (timeout, retry, circuit breaker) are composed via `wrap()` and live entirely in the adapter layer — services never see resilience logic. Config: timeout 5s, exponential backoff retry (3 attempts: 1s→2s→4s), circuit opens after 5 consecutive failures, half-opens after 60s.

**Scope**: Applied to SMTP (mail adapter), S3/GCS (storage adapters), SMS providers (notification stubs). NOT applied to Redis or PostgreSQL — these are managed via connection pool health checks and Prisma error handling.

**Alternatives considered**:
- `opossum` — more features (Hystrix-compatible metrics) but heavier API.
- Manual try/catch + retry — no circuit breaking; hammers dead services.

---

### D-008 — Password Hashing

**Decision**: `bcrypt`, cost factor 12.

**Rationale**: Constitution P18 requirement. Cost 12 provides ~250ms hash time on modern hardware, making brute-force attacks computationally expensive. `pino-redact` configured to strip `password`, `passwordHash`, `token`, `secret` fields from all log output.

**Never log**: password fields, token values, private keys, secrets.

---

### D-009 — Logger

**Decision**: `pino` + `pino-http` + `pino-redact`.

**Rationale**: Pino is the fastest Node.js structured logger. `pino-http` auto-logs every request/response with correlation ID, method, path, status, duration. `pino-redact` strips sensitive fields before they hit log output. Log level controlled by `LOG_LEVEL` env var. In development, `pino-pretty` formats output for readability.

**Log format** (production — JSON):
```json
{
  "level": "info",
  "time": 1718500000000,
  "correlationId": "req-abc123",
  "method": "POST",
  "url": "/api/v1/auth/login",
  "statusCode": 200,
  "responseTime": 145,
  "userId": "uuid-..."
}
```

---

### D-010 — Frontend State Management

**Decision**: TanStack Query v5 (server state) + Zustand 4 (client state).

**Rationale**: Constitution P16 requirement. TanStack Query handles all server data: fetching, caching, background refetching, optimistic updates. Zustand manages purely client-side state: auth token, user permissions, UI preferences. This eliminates Redux boilerplate while keeping concerns separated.

**Auth token storage**: Access token in memory (Zustand store); refresh token in `HttpOnly` cookie (prevents XSS theft). On page reload, call `/auth/refresh` to re-issue access token from cookie.

---

### D-011 — Frontend Component Library

**Decision**: `shadcn/ui` + Tailwind CSS 3.

**Rationale**: Constitution P16 requirement. shadcn/ui provides copy-paste components (no vendor lock-in, full customisation control). Components are added via CLI (`npx shadcn@latest add button`), live in `shared/ui/`, and are styled with Tailwind. `cn()` helper (`clsx` + `tailwind-merge`) handles conditional class composition.

---

### D-012 — Monorepo Tool

**Decision**: npm workspaces (root `package.json`).

**Rationale**: Constitution specifies "npm workspaces (or Turborepo if > 3 packages)". This project has 2 packages (`backend`, `frontend`), so npm workspaces is sufficient. Turborepo adds build caching value when packages exceed 3 or build times become significant.

**Workspace structure**:
```json
// root package.json
{
  "workspaces": ["backend", "frontend"],
  "scripts": {
    "dev": "concurrently \"npm run dev -w backend\" \"npm run dev -w frontend\"",
    "test": "npm run test -w backend && npm run test -w frontend"
  }
}
```

---

### D-013 — Test Database Strategy

**Decision**: Separate `db-test` PostgreSQL service in Docker Compose on port 5433 + transaction rollback per test.

**Rationale**: Constitution P25 requirement. Integration tests connect to `db-test` (never the dev DB). Each test wraps operations in a transaction and rolls back in `afterEach` — no data leakage between tests. Test fixtures live in `tests/fixtures/`, not in `prisma/seeds/`.

**Test env override** (`tests/setup.ts`):
```ts
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.QUEUE_DRIVER = 'memory'; // BullMQ memory adapter
```

---

### D-014 — Mail Transport (Development)

**Decision**: Mailpit (SMTP trap) — Docker Compose service on port 1025 (SMTP) + port 8025 (web UI).

**Rationale**: Mailpit catches all outgoing emails in development, displaying them at `http://localhost:8025`. No emails leak to real recipients. Production SMTP configured via `tbl_settings` (host, port, user, password).

**Alternatives considered**:
- MailHog — older, less maintained. Mailpit is its modern replacement.
- Ethereal Email (nodemailer test account) — requires internet; Mailpit works offline.

---

### D-015 — OpenAPI Documentation

**Decision**: `swagger-jsdoc` (annotations on routes) + `swagger-ui-express` (serves UI at `/api/docs`).

**Rationale**: JSDoc annotations on route files keep docs co-located with the code they describe. `swagger-jsdoc` compiles annotations into a single OpenAPI 3.0 JSON spec. `swagger-ui-express` serves an interactive UI. Only enabled in non-production environments.

**Alternatives considered**:
- `zod-to-openapi` — generates schema from Zod directly. Valid but requires additional wiring. `swagger-jsdoc` is more flexible for documenting request/response shapes that may not map 1:1 to a single Zod schema.
- Manual OpenAPI YAML — maintenance burden; gets out of sync with code.
