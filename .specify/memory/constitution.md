# Project Constitution — Node.js Express + React (Tailwind)

> **Location**: `.specify/memory/constitution.md`
> **Spec-Kit command**: `/speckit.constitution`
> **Stack**: Node.js 20+ with Express backend (TypeScript), React 18+ with Tailwind CSS frontend
> **Read order for AI agent**: this file → spec.md → plan.md → tasks.md
> **Last updated**: <!-- AUTO -->

---

## 1. Project Identity

| Field                  | Value                                                |
|------------------------|------------------------------------------------------|
| **Project name**       | `[PROJECT_NAME]`                                     |
| **Domain**             | `[e.g. E-commerce / SaaS / Internal Tool]`           |
| **Backend**            | Node.js 20+, Express 4.x, TypeScript (strict)        |
| **Frontend**           | React 18+, Vite, TypeScript, Tailwind CSS, shadcn/ui |
| **Database**           | PostgreSQL 15+ (primary) + Redis (cache/session)     |
| **ORM**                | Prisma                                               |
| **Migration tool**     | Prisma Migrate                                       |
| **Auth**               | JWT (access + refresh) via `jsonwebtoken` + `bcrypt` |
| **Queue / Event bus**  | BullMQ (Redis) + Kafka (when scaling out)            |
| **Test framework**     | Jest + Supertest (BE); Vitest + RTL (FE); Playwright (E2E) |
| **API doc**            | OpenAPI 3.x via `swagger-jsdoc` or `zod-to-openapi`  |
| **Validation**         | Zod (single source of truth for schemas)             |
| **Target env**         | Docker + Kubernetes / Docker Compose                 |
| **Monorepo tool**      | npm workspaces (or Turborepo if > 3 packages)        |

---

## 2. Core Principles

### P1 — Spec/Plan Separation
- `spec.md` contains only WHAT and WHY. No mention of Express, Prisma, React, or Tailwind.
- `plan.md` contains all HOW: which middleware, which Prisma model, which React component library.
- Technical detail in `spec.md` = **blocker**. Business logic in `constitution.md` = **wrong file**.

### P2 — Modular Monolith (Backend)
Backend is organized as a **modular monolith** by business domain. Each module is self-contained and extractable into a microservice.

```
src/
├── modules/
│   ├── user/             # Domain module
│   │   ├── user.controller.ts    # HTTP layer
│   │   ├── user.service.ts       # Business logic
│   │   ├── user.repository.ts    # Data access
│   │   ├── user.routes.ts        # Express router
│   │   ├── user.schema.ts        # Zod schemas (validation + types)
│   │   ├── user.events.ts        # Event publishers/listeners
│   │   └── user.types.ts         # Domain types
│   ├── order/
│   └── product/
├── common/               # Shared across modules
└── config/               # Express + DB + cache config
```

- **Cross-module rule**: Module A talks to module B through exactly 2 cơ chế:
  1. **`index.ts` public export** — khi cần kết quả đồng bộ (query data). Module B chỉ export function/type cần thiết ra `index.ts`; module A import từ đó. Không bao giờ import sâu vào nội bộ (`../user/user.repository`).
  2. **Domain Event** — khi không cần kết quả (side effects). Module A emit event qua `DomainEventBus`; module B đăng ký listener.
  - Không có cách thứ 3. Không import `*Repository`, `prisma`, hay internal helper của module khác.

- **Module barrel** (`index.ts`) — quy tắc export:
  ```ts
  // modules/user/index.ts ✅ ĐÚNG
  export type { UserSummary } from './user.types';
  export { getUserById, checkEmailExists } from './user.service';
  // KHÔNG export: UserRepository, internal helpers, Prisma types

  // modules/settings/index.ts ✅ ĐÚNG
  export { getSetting, getPublicSettings } from './settings.service';
  // KHÔNG export: findByKey từ repository — đó là internal detail
  ```

  **Quy tắc vàng cho index.ts**: chỉ expose **service-layer functions**. KHÔNG bao giờ re-export function từ `.repository.ts` ra barrel — làm vậy cho phép module khác bypass service layer.

- **Forbidden import patterns — blocker trong code review** (AI PHẢI từ chối những pattern này):

  ```ts
  // ❌ BANNED: import thẳng vào repository của module khác
  import { findByKey } from '../settings/settings.repository';
  import { findById } from '../user/user.repository';

  // ❌ BANNED: import thẳng vào service file của module khác (bỏ qua barrel)
  import { mailService } from '../mail/mail.service';
  import { authService } from '../auth/auth.service';

  // ❌ BANNED: import Prisma client trong service (chỉ repository mới được)
  import { prisma } from '@common/db/prisma'; // chỉ hợp lệ trong *.repository.ts

  // ✅ ĐÚNG: import qua barrel của module
  import { getUserById } from '../user';           // đọc user/index.ts
  import { getSetting } from '../settings';        // đọc settings/index.ts
  import { MAIL_QUEUE } from '../mail';            // constant từ mail/index.ts

  // ✅ ĐÚNG: lazy require để tránh circular dependency (acceptable exception)
  const { auditLog } = require('../audit/index'); // vẫn qua index.ts, chỉ lazy
  ```

- **Circular dependency** — khi 2 module cần nhau (ví dụ auth → user, user → auth):
  - Dùng **lazy require** (`require()` bên trong function, không ở top-level import).
  - Hoặc tách phần dùng chung vào `common/` để cả 2 module import từ đó.
  - KHÔNG dùng barrel re-export chéo để giải quyết circular.
- **Types location rule**: Domain-specific types (`Order`, `LeaveRequest`, `OrderStatus`) MUST stay inside their module's `[module].types.ts`. Only infrastructure/cross-cutting types (`PaginationQuery`, `ApiResponse`, Express `Request` extensions) belong in `src/common/types/`. If AI is unsure, default to module-level — it can always be moved later.

### P3 — Layered Architecture inside each module
```
Routes  →  Controller  →  Service  →  Repository
                              ↓
                         Domain types
```
- **Controller** is thin — only HTTP concerns: parse req, validate via Zod, call service, format response.
- **Service** holds business logic. Pure TypeScript — no Express, no Prisma imports.
- **Repository** owns all DB access. The only file that imports Prisma client.
- **Routes** wires Express middleware + controller methods.

### P4 — Frontend Architecture (Feature-Sliced)
```
src/
├── app/              # App entry, providers, routing
├── pages/            # Route-level components
├── features/         # Business features (order-create, user-login...)
├── entities/         # Business entities (User, Order...)
├── shared/           # ui/, lib/, api/, config/, hooks/
└── widgets/          # Composed UI blocks (Header, Sidebar...)
```
Imports flow upward only: `shared → entities → features → widgets → pages → app`.

**Shared UI Component Registry** — trước khi tạo component mới trong `shared/ui/`, kiểm tra danh sách này:

| Component | File | Khi nào dùng |
|-----------|------|--------------|
| `Button` | `shared/ui/button.tsx` | Mọi nút bấm |
| `Input` | `shared/ui/input.tsx` | Text input |
| `Dialog` / `DialogContent` | `shared/ui/dialog.tsx` | Modal/dialog cơ bản |
| `Tabs` / `TabsList` / `TabsTrigger` | `shared/ui/tabs.tsx` | Tab navigation |
| `ConfirmDialog` | `shared/ui/ConfirmDialog.tsx` | Confirm trước khi xoá/hành động không hồi phục |
| `DataTable` | `shared/ui/data-table.tsx` | Bảng dữ liệu có sort/filter |
| `Can` | `shared/ui/Can.tsx` | Ẩn/hiện UI theo permission |
| `ExportButton` | `shared/ui/ExportButton.tsx` | Nút export Excel/CSV |
| `MediaPickerDialog` | `shared/ui/MediaPickerDialog.tsx` | Chọn hoặc upload ảnh từ media library; dùng khi bất kỳ feature nào cần nhúng ảnh vào nội dung. Props: `open`, `onClose`, `onSelect(url: string)`. Phụ thuộc: `entities/file/file.api` (useFiles, useUploadFile). |
| `StatusBadge` | `shared/ui/StatusBadge.tsx` | Badge trạng thái |
| `BreadcrumbNav` | `shared/ui/BreadcrumbNav.tsx` | Breadcrumb navigation |
| `ChartCard` | `shared/ui/charts/ChartCard.tsx` | Wrapper card cho chart: loading skeleton, empty state, title/description |
| `TrendLineChart` | `shared/ui/charts/TrendLineChart.tsx` | Area chart cho time-series data (ngày → số lượng) |
| `CategoryBarChart` | `shared/ui/charts/CategoryBarChart.tsx` | Bar chart dọc/ngang cho categorical data; hỗ trợ unit `bytes` |
| `ProportionDonutChart` | `shared/ui/charts/ProportionDonutChart.tsx` | Donut/Pie chart cho tỷ lệ phần; hỗ trợ unit `bytes` |

> **Quy tắc**: Component vào `shared/ui/` khi (a) ≥2 feature dùng chung hoặc (b) là primitive UI không mang business logic. Component mang business logic của 1 feature → đặt trong `features/<name>/ui/`. Mọi component trong `shared/ui/` PHẢI được export qua `shared/ui/index.ts`.

### P5 — Repository Pattern
- Every data access goes through a Repository class.
- Repository methods return domain types, never raw Prisma types — keeps service layer DB-agnostic.
- Repository interface declared in `user.types.ts`; implementation in `user.repository.ts`.
- Service depends on the interface, not the concrete repository. This enables mock in unit tests.

### P6 — Singleton Pattern (Critical for Node.js)
Express does NOT have a built-in DI container, so explicit singleton management is **mandatory** to avoid creating multiple connection pools, clients, or stateful objects.

Singletons to centralize:
```ts
// src/common/db/prisma.ts
export const prisma = new PrismaClient();        // ONE instance, exported

// src/common/cache/redis.ts
export const redis = new Redis(process.env.REDIS_URL);

// src/common/queue/queue.ts
export const queue = new Queue('default', { connection: redis });

// src/common/logger/logger.ts
export const logger = pino({ level: process.env.LOG_LEVEL });
```

**Rule**: Never instantiate `new PrismaClient()`, `new Redis()`, or HTTP clients (`axios.create()`) inside a service or controller. Always import the singleton. AI agent must flag any duplicated client creation in code review.

### P7 — Cross-Module Communication (2 cơ chế duy nhất)

#### Cơ chế 1 — `index.ts` Public Export (sync, cần kết quả)

Dùng khi module A cần **query data** từ module B để tiếp tục xử lý.

```ts
// modules/order/order.service.ts
import { getUserById } from '../user'; // import từ index.ts của module user

export async function createOrder(userId: string, ...) {
  const user = await getUserById(userId); // gọi thẳng, có return value
  if (!user) throw new NotFoundException('User not found');
  // ...
}
```

> **Mở rộng về sau**: khi tách microservice, chỉ cần thay `getUserById` bằng HTTP client với cùng signature — code gọi không đổi.

---

#### Cơ chế 2 — Domain Event (async, fire-and-forget)

Dùng khi module A kích hoạt side effect ở module B mà **không cần kết quả**.

**`DomainEventBus` interface** — abstraction để sau swap sang Kafka/RabbitMQ không đụng business code:

```ts
// common/events/domain-events.ts — typed event map, định nghĩa tập trung
export interface DomainEvents {
  OrderCreated:     { orderId: string; userId: string };
  UserRegistered:   { userId: string; email: string };
  PaymentCompleted: { orderId: string; amount: number };
}

// common/events/domain-event-bus.ts — interface
export interface DomainEventBus {
  emit<K extends keyof DomainEvents>(event: K, payload: DomainEvents[K]): void;
  on<K extends keyof DomainEvents>(event: K, handler: (payload: DomainEvents[K]) => void): void;
}

// common/events/mitt-event-bus.ts — implementation (monolith)
import mitt from 'mitt';
import type { DomainEventBus } from './domain-event-bus';
import type { DomainEvents } from './domain-events';

export const eventBus: DomainEventBus = mitt<DomainEvents>();
```

**Transaction safety** — `mitt` emit là **synchronous**, không biết gì về Prisma transaction. Rule bắt buộc: emit **sau khi** DB operation hoàn thành, không bao giờ emit bên trong `$transaction` block:

```ts
// modules/order/order.service.ts
export async function createOrder(data: CreateOrderDto) {
  // ✅ DB operation hoàn thành trước
  const order = await prisma.order.create({ data });

  // ✅ Emit SAU khi await xong — transaction đã commit
  eventBus.emit('OrderCreated', { orderId: order.id, userId: order.userId });
  return order;
}

// ❌ KHÔNG làm thế này — emit bên trong $transaction, nếu transaction fail → event đã chạy mất
await prisma.$transaction(async (tx) => {
  const order = await tx.order.create({ data });
  eventBus.emit('OrderCreated', { orderId: order.id }); // NGUY HIỂM
  await tx.inventory.update(...);
});
```

**Listener đặt trong module nhận:**

```ts
// modules/notification/notification.listeners.ts
import { eventBus } from '../../common/events/mitt-event-bus';

eventBus.on('OrderCreated', async ({ orderId, userId }) => {
  await notificationService.notifyOrderCreated(orderId, userId);
});

// Đăng ký listener khi module khởi động
// modules/notification/index.ts
import './notification.listeners'; // side-effect import để register listeners
```

- Event naming: past tense, `[Entity][Action]`. Ví dụ: `OrderCreated`, `UserRegistered`.
- Typed event map (`DomainEvents`) là nguồn duy nhất cho tất cả event names + payloads.

---

#### Cơ chế 3 — Job Queue (async, retry-able)

Dùng khi side effect có thể **fail và cần retry**, hoặc tốn thời gian (email, file processing, export). Xem P29 để biết toàn bộ quy tắc queue.

```ts
// auth.listeners.ts
eventBus.on('email.verified', async ({ email }) => {
  // Gửi email qua queue — nếu SMTP down sẽ retry tự động
  await jobDispatcher.enqueue(MAIL_QUEUE, 'send-welcome-email', { to: email });
});
```

---

#### Decision Tree — Chọn cơ chế đúng

```
Module A cần giao tiếp với Module B
          │
          ▼
A cần KẾT QUẢ từ B để tiếp tục xử lý?
          │
    ┌─────┴─────┐
   CÓ          KHÔNG
    │              │
    ▼              ▼
index.ts       B có thể FAIL / cần RETRY?
import         (email, HTTP call, file processing)
                   │
             ┌─────┴─────┐
            CÓ          KHÔNG
             │              │
             ▼              ▼
           Queue         Event Bus
         (BullMQ)          (mitt)
```

**Bảng quyết định nhanh**:

| Tình huống | Cơ chế | Lý do |
|---|---|---|
| Auth cần kiểm tra email user tồn tại | `index.ts` import | Cần kết quả (true/false) để tiếp tục login |
| Auth cần đọc OAuth credentials từ Settings | `index.ts` import | Cần giá trị ngay để cấu hình passport |
| Order tạo xong → ghi audit log | Event Bus (`emit`) | Fire-and-forget, fail cũng không sao |
| User đăng ký → gửi email xác nhận | Queue (BullMQ) | Phải đến tay user, retry nếu SMTP lỗi |
| 1 action kích hoạt nhiều module khác | Event Bus | Tránh import nhiều module, loose coupling |
| Notification → gửi email thật | Queue | External call, có thể timeout/fail |
| Login thành công → cập nhật last_login_at | `index.ts` import | Cùng transaction context, cần đồng bộ |

---

#### Anti-patterns — AI phải từ chối

```ts
// ❌ Event Bus cho work cần retry
eventBus.on('user.registered', async ({ email }) => {
  await sendEmail(email); // nếu SMTP down → event mất, không retry
});
// ✅ Đúng: dùng queue
await jobDispatcher.enqueue(MAIL_QUEUE, 'send-welcome-email', { to: email });

// ❌ Queue cho lookup đơn giản
await jobDispatcher.enqueue('user-queue', 'get-user', { userId }); // overkill
// ✅ Đúng: direct import
const user = await getUserById(userId);

// ❌ Emit event BÊN TRONG Prisma $transaction
await prisma.$transaction(async (tx) => {
  const order = await tx.order.create({ data });
  eventBus.emit('OrderCreated', { orderId: order.id }); // NGUY HIỂM — emit trước khi commit
});
// ✅ Đúng: emit SAU khi transaction hoàn thành
const order = await prisma.order.create({ data });
eventBus.emit('OrderCreated', { orderId: order.id }); // transaction đã commit
```

---

#### Settings module — trường hợp đặc biệt

Nhiều module cần đọc dynamic config (SMTP, OAuth credentials, feature flags). Quy tắc:

```ts
// ✅ ĐÚNG — import qua barrel của settings module
import { getSetting } from '../settings'; // settings/index.ts → settings.service.ts

// ❌ SAI — bypass service, vào thẳng repository
import { findByKey } from '../settings/settings.repository';

// ❌ SAI — settings/index.ts tự export findByKey từ repo (anti-pattern nếu làm vậy)
// settings/index.ts KHÔNG ĐƯỢC: export { findByKey } from './settings.repository';
```

Settings service đọc từ Redis cache trước, fallback về DB — logic này phải nằm trong service, không để mỗi module tự implement.

---

#### Thêm event mới vào hệ thống

1. Khai báo trong `common/events/domain-events.ts`:
   ```ts
   export interface DomainEvents {
     // ... existing events
     'order.created': { orderId: string; userId: string; amount: number };
   }
   ```
2. Emit trong service sau khi DB operation hoàn thành.
3. Đăng ký listener trong `[module].listeners.ts` của module nhận.
4. Register listener khi app boot (trong `app.ts` hoặc module index.ts).

> **Mở rộng về sau**: thay `mitt-event-bus.ts` bằng `kafka-event-bus.ts` implements cùng `DomainEventBus` interface — business code không đổi gì. Queue adapter tương tự: `QUEUE_DRIVER=bullmq|memory|rabbitmq`.

### P8 — Design Patterns Catalog
| Pattern         | Where applied                                                       |
|-----------------|---------------------------------------------------------------------|
| Repository      | Mandatory for all data access                                       |
| Singleton       | Prisma client, Redis, Kafka, queues, logger, config                 |
| Factory         | Building entities for seed/tests; multi-provider client selection   |
| Strategy        | Payment gateway selection, notification channel selection           |
| Adapter         | Wrapping external SDKs — interface in `types.ts`, adapter in module |
| Observer/Event  | Cross-module communication via in-process event bus or Kafka        |
| Middleware chain| Express-native pattern: auth → validate → controller → errorHandler |
| Decorator       | Method-level (TS decorators) for caching, logging — use sparingly   |
| DTO + Schema    | Zod schemas as single source: validate input + infer TS types       |

### P9 — Database Standards
- **Table prefix**: `tbl_` for all tables (e.g., `tbl_users`, `tbl_orders`). In Prisma schema:
  ```prisma
  model User { ... @@map("tbl_users") }
  ```
- **Column naming**: `snake_case` in DB (`@map("created_at")`), `camelCase` in TS code.
- **Mandatory columns**: `id` (UUID v4 default), `created_at`, `updated_at`, `created_by`, `updated_by`.
- **Soft delete**: `deleted_at TIMESTAMP NULL`. Use a global Prisma middleware to filter `deleted_at IS NULL` by default.
- **Foreign keys**: **KHÔNG dùng physical FK constraints** trong database. Relations khai báo trong Prisma schema để ORM biết cách join/query — KHÔNG sinh SQL `REFERENCES ... ON DELETE`. Set `relationMode = "prisma"` trong datasource block. Delete cascades thực thi bằng step-by-step pipeline ở service layer (xem P34).
- **Indexes**: every FK column indexed manually (Prisma `@@index` — bắt buộc khi `relationMode="prisma"`); columns used in WHERE/ORDER BY indexed.
- **Audit log**: table `tbl_audit_logs` for sensitive mutations.

### P10 — Migration — Mandatory
- Use Prisma Migrate (or TypeORM migrations).
- Migration files in `prisma/migrations/[timestamp]_[name]/migration.sql`.
- Never edit a committed migration — create a new one via `npx prisma migrate dev --name [name]`.
- Naming the migration: `add_status_to_orders`, `create_tbl_payments` (snake_case verb_target).
- CI runs `prisma migrate deploy` before deploying app.
- For breaking changes (column rename, type change): multi-step migration (add new → backfill → switch reads → drop old).

### P11 — Seeding — Mandatory
- Located in `prisma/seed.ts`. Run via `npx prisma db seed`.
- Internal structure: ordered functions for dependency:
  ```ts
  await seedRoles();           // 01 — reference data
  await seedAdminUsers();      // 02 — depends on roles
  await seedCategories();      // 03
  await seedProducts();        // 04 — depends on categories
  ```
- Seeders must be **idempotent** — use `upsert` or `findFirst` checks.
- Production: only seed reference data (roles, currencies). Dev/test: seed all (demo data).
- Configure in `package.json`:
  ```json
  "prisma": { "seed": "tsx prisma/seed.ts" }
  ```

### P12 — REST API Standard
- Base URL: `/api/v1/{resource}`. Versioning mandatory.
- HTTP verbs follow REST: `GET` list/detail, `POST` create, `PUT` replace, `PATCH` partial, `DELETE` soft delete.
- Pagination: `?page=1&size=20&sort=createdAt:desc`. Max page size: 100.
- Response shape (enforced by a `responseHelper`):
```json
{ "success": true, "data": {...}, "meta": { "page": 1, "size": 20, "total": 137 } }
{ "success": false, "error": { "code": "USER_NOT_FOUND", "message": "...", "details": [] } }
```
### HTTP Status Codes (Exhaustive — AI must use exactly these)

| Code | Name                 | When to use                                                          |
|------|----------------------|----------------------------------------------------------------------|
| 200  | OK                   | GET (list/detail), PATCH success                                     |
| 201  | Created              | POST success — always return the created entity in `data`            |
| 204  | No Content           | DELETE success — empty body, no JSON                                 |
| 400  | Bad Request          | Malformed JSON, missing required headers, unparseable input          |
| 401  | Unauthorized         | Missing token, expired token, invalid signature, revoked token       |
| 403  | Forbidden            | Valid token but user lacks the required permission                   |
| 404  | Not Found            | Entity ID does not exist or has been soft-deleted                    |
| 409  | Conflict             | Unique constraint violation (duplicate email, slug, code)            |
| 422  | Unprocessable Entity | Input is valid JSON but violates business rules (insufficient balance, invalid state transition) |
| 429  | Too Many Requests    | Rate limit exceeded — include `Retry-After` header                   |
| 500  | Internal Server Error| Unexpected error — log FULL stack trace to server logger, return generic message to client |

**500 error handling rule** (critical for debugging):
- Server MUST log the complete error with stack trace, request context (method, path, user_id, body), and correlation ID via the structured logger (pino / logback / structlog).
- Client response MUST NOT contain stack trace, internal paths, or SQL. Only: `{ "success": false, "error": { "code": "INTERNAL_ERROR", "message": "An unexpected error occurred", "correlationId": "req-xxx" } }`.
- AI agent: when a test returns 500, read the server log FIRST before trying to fix the code.
- Validation: every request body/query/params parsed by Zod schema in middleware. Invalid request → 400 with field-level details.
- Errors thrown as typed exceptions (`NotFoundException`, `ValidationException`...) caught by central `errorHandler` middleware.

### P13 — Coding Convention
| Element              | Convention         | Example                                  |
|----------------------|--------------------|------------------------------------------|
| Class / Interface    | `PascalCase`       | `OrderService`, `IUserRepository`        |
| Function / variable  | `camelCase`        | `createOrder()`, `userEmail`             |
| Constant             | `UPPER_SNAKE`      | `MAX_RETRY_COUNT`                        |
| File name            | `kebab-case`       | `user-service.ts`, `auth-middleware.ts`  |
| DB table / column    | `snake_case`       | `tbl_orders`, `order_status`             |
| REST path            | `kebab-case`       | `/api/v1/order-items`                    |
| ENV var              | `UPPER_SNAKE`      | `DB_HOST`, `JWT_SECRET`                  |
| React component file | `PascalCase.tsx`   | `OrderCard.tsx`                          |
| React hook           | `useXxx`           | `useOrderList`, `useAuth`                |
| Type / Interface     | `PascalCase`, **no** `I` prefix | `User`, `OrderStatus`, `UserRepository` |
| Tailwind class order | layout → spacing → color → state | `flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600` |

- Function names: verb + noun. `getUserById`, `findActiveOrders`, `createInvoice`.
- Boolean variables prefixed `is/has/can/should`: `isActive`, `hasPermission`.
- Async functions always return `Promise<T>` — never `Promise<any>`.
- No default exports for modules (only for React components if convention requires).
- TypeScript `strict: true`. `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess` all on.

### P14 — Common Utilities (Mandatory — Backend)
Located in `src/common/utils/`:

| File                       | Functions                                                  |
|----------------------------|------------------------------------------------------------|
| `slug.util.ts`             | `toSlug(text)`, `toUniqueSlug(text, isTakenFn)`            |
| `code-generator.util.ts`   | `generateCode(prefix, length)` → `"ORD-X7K2M9PQ"`         |
| `date.util.ts`             | `formatDate`, `parseDate`, `isExpired`, `daysBetween`     |
| `pagination.util.ts`       | `parsePagination(query)` → `{ skip, take, orderBy }`      |
| `hash.util.ts`             | `hashPassword`, `verifyPassword`, `sha256`                 |
| `jwt.util.ts`              | `signAccess`, `signRefresh`, `verify`, `decode`            |
| `response.util.ts`         | `success(data, meta)`, `fail(code, message, details)`     |
| `file.util.ts`             | `getExtension`, `sanitizeFilename`, `getMimeType`         |
| `validation.util.ts`       | Reusable Zod refinements (e.g., `phoneVN`, `vietnamID`)   |

### P15 — Common Constants
Located in `src/common/constants/`:
- `app.constant.ts` — app-wide (max page size, default locale).
- `error-code.constant.ts` — enum-like object of all error codes.
- `message.constant.ts` — i18n keys.
- `security.constant.ts` — JWT header names, role names, token TTL.

No magic strings/numbers in business logic. Any literal used in 2+ places → constant.

### P16 — Frontend Standards (React + Tailwind)
- TypeScript `strict: true`. No `any` without justifying comment.
- All API calls go through a typed Axios client in `shared/api/`. Never `fetch` from a component.
- State management: TanStack Query for server state, Zustand for client state.
- Forms: React Hook Form + Zod.
- **Shared validation schemas**: If using monorepo with npm workspaces, create a `packages/shared-schemas/` package containing Zod schemas shared between FE and BE (auth, user profile, common enums). If NOT using monorepo, frontend must replicate the exact constraints of backend Zod schemas — any drift is a bug. Agent must verify FE validation matches BE schema whenever a schema changes.
- Tailwind: use `cn()` helper for conditional classes. Design tokens in `tailwind.config.ts`.

#### P16.1 — i18n (Mandatory — Frontend)
Every user-facing string rendered in the frontend **MUST** be externalized as an i18n key. Hardcoded display text in components is a **blocker**.

**Rules:**
- Every component that renders user-visible text MUST call `const { t } = useTranslation()` and use `t('key.path')`.
- Translation keys live in backend locale files: `backend/src/locales/{en,vi,fr}.json`. The backend serves them at `GET /api/v1/i18n/:lang.json`; the frontend loads them on bootstrap.
- New keys MUST be added to **all** supported locale files at once (currently `en.json`, `vi.json`, `fr.json`). Missing even one locale file = **blocker**.
- Key naming convention: `ui.[module].[context].[element]` — e.g., `ui.emailTemplates.form.nameLabel`, `ui.sidebar.dashboard`.
- **Forbidden**: `<Button>Save</Button>`, `<h1>Users</h1>`. **Required**: `<Button>{t('ui.common.save')}</Button>`.
- Pluralization and interpolation use `react-i18next` built-ins: `t('ui.pagination.pageOf', { page, total })`.
- Sidebar labels, breadcrumb labels, page titles, table headers, button text, error messages, dialog titles — ALL must use translation keys.

- Component structure:
```
features/order-create/
├── ui/                 # OrderCreateForm.tsx
├── model/              # hooks, store, types
├── api/                # API calls for this feature
└── index.ts            # public re-exports
```

### P17 — Testing
**Backend:**
- Unit tests: `*.test.ts` next to source. Mock external deps with `jest.mock()` or vitest equivalents.
- Integration tests: `tests/integration/`. Use Testcontainers or a dedicated test DB via Docker Compose.
- API tests: Supertest against the Express app.
- Coverage threshold: **80% lines** on `modules/`. Excluded: schemas, types.

**Frontend:**
- Unit tests: Vitest + React Testing Library. `*.test.tsx` next to source.
- E2E tests: Playwright in `tests/e2e/`. At least one per critical user flow.
- Coverage threshold: **70% lines** on `features/` and `entities/`.

**Quality gate**: Task is NOT done until tests are written, run, and pass. AI agent must run the test command and paste output before claiming completion.

### P18 — Security Baseline
- All endpoints require auth by default. Public endpoints marked explicitly via `isPublic: true` route metadata.

**JWT Authentication — RS256 (Asymmetric):**
- **Algorithm**: RS256 (RSA + SHA-256) mandatory. HS256 (symmetric secret) is **BANNED** — it cannot scale to microservices and leaks signing authority to every service that verifies.
- **Key management**:
  - Private key (`private.pem`) — used ONLY in Auth module to sign tokens.
  - Public key (`public.pem`) — used everywhere else to verify tokens.
  - Keys stored in `config/certs/` (git-ignored) OR loaded from env as Base64: `JWT_PRIVATE_KEY_BASE64`, `JWT_PUBLIC_KEY_BASE64`.
  - Generate locally: `openssl genrsa -out private.pem 2048 && openssl rsa -in private.pem -pubout -out public.pem`.
- **Token lifecycle**:
  - Access token: 15 min TTL. Stateless. Contains `sub` (userId), `roles`, `permissions[]`. Verified by `publicKey` in `auth.middleware.ts`.
  - Refresh token: 7 days TTL. Stored **hashed** (SHA-256) in `tbl_refresh_tokens` with columns: `id`, `user_id`, `token_hash`, `device_info`, `ip`, `expires_at`, `revoked_at`.
  - On login: issue both access + refresh. Store refresh hash in DB.
  - On refresh: verify old refresh token hash in DB → issue new pair → delete old hash → insert new hash (rotation).
  - On logout: mark refresh token as revoked (`revoked_at = NOW()`), add access token `jti` to blacklist.
- **Token revocation & blacklist**:
  - Redis SET `token:blacklist` stores revoked access token `jti` values with TTL = remaining access token lifetime.
  - `auth.middleware.ts` checks: (1) verify signature with public key, (2) check `jti` NOT in blacklist, (3) check token not expired.
  - On password change or security event: revoke ALL user's refresh tokens + blacklist ALL active access token `jti`s.
- **Code pattern** (enforced — AI must use exactly this):
  ```ts
  // Auth module ONLY — signing
  import { readFileSync } from 'fs';
  const privateKey = readFileSync('config/certs/private.pem');
  jwt.sign(payload, privateKey, { algorithm: 'RS256', expiresIn: '15m', jwtid: nanoid() });

  // auth.middleware.ts — verification
  const publicKey = readFileSync('config/certs/public.pem');
  const decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] });
  if (await redis.sismember('token:blacklist', decoded.jti)) throw new UnauthorizedException('Token revoked');
  ```

**Other security rules:**
- Passwords: BCrypt cost 12 via `bcrypt`. Never log password fields (use `pino-redact`).
- CORS: explicit allowlist via `cors` middleware — never `*` in production.
- Rate limiting: `express-rate-limit` (Redis-backed) — at least 100 req/min per IP for public endpoints.
- Helmet: `helmet()` middleware for security headers.
- Input validation: every request validated via Zod schema. Never trust client-supplied IDs.
- SQL injection: only Prisma / parameterized queries. Never `$queryRaw` with string concat.
- Secrets: `.env` git-ignored; commit only `.env.example`. Use Vault / AWS Secrets Manager in production.

### P19 — Built-in Platform Modules (Mandatory)

Every project must ship these built-in modules from day one — they are needed in 99% of business software. They are scaffolded by the CLI generator (see P21), not hand-written or AI-generated, to avoid drift.

#### 19.1 — Auth module (`modules/auth/`)
- **Endpoints**:
  - `POST /api/v1/auth/register` — create account + send verification email.
  - `POST /api/v1/auth/login` — validate credentials → issue access + refresh tokens.
  - `POST /api/v1/auth/refresh` — validate refresh token → rotate → issue new pair.
  - `POST /api/v1/auth/logout` — revoke refresh token + blacklist access `jti` in Redis.
  - `POST /api/v1/auth/logout-all` — revoke ALL user's sessions (all refresh tokens + blacklist all `jti`s).
  - `POST /api/v1/auth/forgot-password` — send reset link (token in URL, hashed in DB).
  - `POST /api/v1/auth/reset-password` — validate reset token + set new password + revoke all sessions.
  - `POST /api/v1/auth/verify-email` — validate email verification token.
- **Tables**:
  - `tbl_refresh_tokens (id UUID, user_id UUID FK, token_hash VARCHAR, device_info VARCHAR, ip_address VARCHAR, expires_at TIMESTAMPTZ, revoked_at TIMESTAMPTZ, created_at TIMESTAMPTZ)`.
  - `tbl_password_resets (id UUID, user_id UUID FK, token_hash VARCHAR, expires_at TIMESTAMPTZ, used_at TIMESTAMPTZ, created_at TIMESTAMPTZ)`.
  - `tbl_email_verifications (id UUID, user_id UUID FK, token_hash VARCHAR, expires_at TIMESTAMPTZ, verified_at TIMESTAMPTZ, created_at TIMESTAMPTZ)`.
- **Token blacklist**: Redis SET `token:blacklist` — stores `jti` of revoked access tokens with TTL matching remaining token lifetime. Checked on every authenticated request.
- **Refresh token rotation**: on every `/auth/refresh`, old token is deleted and new token is issued. If a previously-used (deleted) refresh token is presented, this indicates token theft — revoke ALL user sessions immediately (security breach detection).
- **Multi-device support**: each login creates a separate refresh token entry with `device_info` and `ip_address`. Users can view active sessions via `GET /api/v1/users/me/sessions` and revoke individual devices.

#### 19.2 — User Profile module (`modules/user/`)
- Endpoints: `GET/PATCH /api/v1/users/me`, `POST /api/v1/users/me/change-password`, `POST /api/v1/users/me/avatar`, `GET /api/v1/users/me/sessions`, `DELETE /api/v1/users/me/sessions/:id`.
- Self-service: change password (verify old), update profile, manage active sessions.
- Avatar upload routed through `FileStorage` adapter (P19.7).

#### 19.3 — Permission / RBAC module (`modules/rbac/`)

**Core Design**: The system is **Permission-based**, not Role-based. A Permission is an atomic right to do one thing. A Role is just a named collection of Permissions — a convenience for admins, never checked in code.

**Golden Rule**: Code checks `requirePermission('employee.create')`, NEVER `req.user.role === 'ADMIN'`. Hardcoding role names in business logic is a **blocker** in code review.

**Permission Naming Convention**: `[module].[action]` or `[module].[action].[scope]`

| Permission code           | Meaning                                     |
|---------------------------|---------------------------------------------|
| `employee.create`         | Can create any employee                     |
| `employee.view.me`        | Can view own profile only                   |
| `employee.view.all`       | Can view all employees                      |
| `employee.update.me`      | Can update own profile only                 |
| `employee.update.all`     | Can update any employee                     |
| `employee.delete`         | Can soft-delete any employee                |
| `payroll.calculate`       | Can trigger payroll calculation              |
| `report.view.financial`   | Can access financial reports                |
| `settings.manage`         | Can change dynamic settings (admin)         |

Scope `.me` vs `.all` is resolved at the service layer: if user has `employee.view.all`, return all; if only `employee.view.me`, filter by `userId = currentUser.id`.

**Database Schema**:
```sql
-- Roles are DATA, not CODE. New roles created via admin UI, not migrations.
CREATE TABLE tbl_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,     -- e.g. ADMIN, HR_MANAGER, EMPLOYEE
    name VARCHAR(100) NOT NULL,           -- e.g. "Administrator", "HR Manager"
    description TEXT,
    is_system BOOLEAN DEFAULT FALSE,      -- system roles cannot be deleted
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Permissions are CODE. New permissions added via migration/seeder when a new module is created.
CREATE TABLE tbl_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(100) UNIQUE NOT NULL,    -- e.g. employee.view.all
    module VARCHAR(50) NOT NULL,          -- e.g. employee (for grouping in admin UI)
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Many-to-many: which permissions belong to which role
CREATE TABLE tbl_role_permissions (
    role_id UUID NOT NULL,         -- NO physical FK (P34)
    permission_id UUID NOT NULL,   -- NO physical FK (P34)
    PRIMARY KEY (role_id, permission_id)
);
CREATE INDEX idx_role_permissions_role_id ON tbl_role_permissions(role_id);
CREATE INDEX idx_role_permissions_permission_id ON tbl_role_permissions(permission_id);

-- Many-to-many: which roles are assigned to which user
CREATE TABLE tbl_user_roles (
    user_id UUID NOT NULL,         -- NO physical FK (P34)
    role_id UUID NOT NULL,         -- NO physical FK (P34)
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    assigned_by UUID,              -- NO physical FK (P34)
    PRIMARY KEY (user_id, role_id)
);
CREATE INDEX idx_user_roles_user_id ON tbl_user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON tbl_user_roles(role_id);
```

**How permissions flow into the JWT**:
1. On login, Auth service queries: user → user_roles → role_permissions → permissions.
2. Flatten to unique permission codes: `["employee.view.all", "employee.create", ...]`.
3. Embed in access token claims: `{ sub: userId, permissions: [...], roles: [...] }`.
4. Middleware reads permissions from decoded token — no DB query on every request.
5. If a role is updated (permissions added/removed), existing tokens keep old permissions until they expire (max 15 min). For immediate effect, admin can "force logout all" for that role.

**Seeding** (via migration, runs on every deploy):
```sql
-- Seed permissions when a new module is scaffolded
INSERT INTO tbl_permissions (code, module, description) VALUES
    ('order.create', 'order', 'Create orders'),
    ('order.view.me', 'order', 'View own orders'),
    ('order.view.all', 'order', 'View all orders'),
    ('order.update', 'order', 'Update orders'),
    ('order.delete', 'order', 'Delete orders')
ON CONFLICT (code) DO NOTHING;

-- Seed default roles (first deploy only)
INSERT INTO tbl_roles (code, name, is_system) VALUES
    ('SUPER_ADMIN', 'Super Administrator', TRUE),
    ('ADMIN', 'Administrator', TRUE),
    ('USER', 'Regular User', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Assign all permissions to SUPER_ADMIN
INSERT INTO tbl_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM tbl_roles r CROSS JOIN tbl_permissions p
WHERE r.code = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;
```

**Backend Enforcement (Node.js)**:
```ts
// In routes.ts — ONLY place where permissions are checked
router.get('/', requireAuth, requirePermission('order.view.all'), controller.list);
router.get('/me', requireAuth, requirePermission('order.view.me'), controller.listMine);

// requirePermission middleware reads from req.user.permissions (decoded JWT)
// Implementation in common/middleware/require-permission.middleware.ts
export const requirePermission = (...codes: string[]) => (req, res, next) => {
  const has = codes.every(c => req.user.permissions.includes(c));
  if (!has) throw new ForbiddenException('Insufficient permissions');
  next();
};
```

**Frontend Enforcement (React)**:
```tsx
// Shared hook — reads permissions from JWT stored in auth state
const { hasPermission } = useAuth();

// Guard component
<Can permission="order.create">
  <CreateOrderButton />
</Can>

// Imperative check
if (hasPermission('order.delete')) { showDeleteButton(); }
```

- Frontend permission checks are **UX only** (hide/show buttons). Backend middleware is the real enforcement.
- Frontend fetches permissions from decoded access token on login, stores in Zustand/context.

#### 19.4 — Dynamic Settings module (`modules/settings/`)
- Table: `tbl_settings (key VARCHAR, value JSONB, type VARCHAR, group VARCHAR, is_public BOOLEAN, updated_by, updated_at)`.
- Stores config that may change at runtime: SMTP host, feature flags, business rules, theme.
- Service API: `settingsService.get('smtp.host')`, `settingsService.getGroup('payment')`, `settingsService.set('feature.new_checkout', true)`.
- Cached in Redis with 5-min TTL; cache invalidated on write.
- Public settings (`is_public = true`) exposed via `GET /api/v1/settings/public` for frontend bootstrap.
- **Rule**: anything an admin might tweak without redeploy lives here. Schema- and security-critical config stays in `.env`.

#### 19.5 — Notification module (`modules/notification/`)
- Tables: `tbl_notifications` (per user, read/unread, type, payload), `tbl_notification_preferences` (per user, per channel).
- Channels: in-app, email, push (FCM), SMS. Each implemented as a `NotificationChannel` strategy class.
- Listens to domain events (e.g., `OrderCreated`) and dispatches to user's preferred channels via BullMQ jobs.
- Endpoints: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`.
- Real-time delivery: Socket.IO room per user.

#### 19.6 — Mail module (`modules/mail/`)
- Template-based via React Email or Handlebars templates in `src/modules/mail/templates/`.
- Templates: `welcome.tsx`, `password-reset.tsx`, `email-verification.tsx`, `order-confirmation.tsx`.
- All emails dispatched to BullMQ queue — never block the request thread.
- `mailService.send({ to, template: 'welcome', variables })`.
- SMTP config pulled from Dynamic Settings (P19.4).

#### 19.7 — File Storage module (`modules/storage/`)
- `FileStorage` interface with adapters: `LocalFileStorage`, `S3FileStorage`, `GcsFileStorage` (Strategy + Adapter).
- Selected via `STORAGE_PROVIDER=s3` env.
- Endpoints: `POST /api/v1/files/upload` (multer/busboy → adapter → returns file ID + signed URL), `GET /api/v1/files/:id`.
- File metadata in `tbl_files`; physical bytes in chosen storage.

#### 19.8 — i18n module (`modules/i18n/` + `src/locales/`)
- Locales: `src/locales/en.json`, `vi.json`, ...
- Language resolved from header `Accept-Language` then user preference (`tbl_users.locale`).
- Backend uses `i18next` with `i18next-http-middleware`. Errors thrown with message keys.
- Endpoint: `GET /api/v1/i18n/:lang.json` for frontend bootstrap.

#### 19.9 — Audit Log module (`modules/audit/`)
- Already required by P9 — this is the implementation.
- Decorator/wrapper `withAudit(action, entity)` around service methods records (user, action, entity, entity_id, before, after, ip, user_agent, timestamp).

### P20 — Cross-cutting Utilities (Mandatory)

In addition to P14, these utilities address gaps that Node.js/TypeScript do not handle well out of the box. Located in `src/common/utils/`.

| File / Class             | Purpose                                                                  |
|--------------------------|--------------------------------------------------------------------------|
| `money.util.ts` / `Money`| Value object wrapping `BigNumber.js` or `Dinero.js` + currency. NEVER use `number` for money. Methods: `add`, `subtract`, `multiply`, `convert(rate)`, `format(locale)`. |
| `currency-converter.util.ts` | Fetches rates (cached via Redis), converts. Adapter for provider (ECB, OpenExchangeRates). |
| `date-range.util.ts`     | Inclusive/exclusive ranges, overlap detection, iteration. Use date-fns or luxon (pick one — never both). |
| `timezone.util.ts`       | Convert between user TZ (`tbl_users.timezone`) and UTC. DB stores UTC; UI shows user-local. |
| `phone.util.ts`          | Wraps `libphonenumber-js`: parse, format E.164, validate by country.    |
| `address-formatter.util.ts` | Locale-aware address formatting (VN, US, JP have different orderings). |
| `pluralize.util.ts`      | "1 item" / "2 items" — locale-aware via ICU MessageFormat (`messageformat` package). |
| `current-user.util.ts`   | `getCurrentUser()` reads from AsyncLocalStorage — works across services without prop drilling. |
| `excel.util.ts`          | Wrap `exceljs`: typed read/write with column mapping.                    |
| `csv.util.ts`            | Wrap `papaparse` / `csv-parse`: handles BOM, encoding, quoting.          |
| `qr.util.ts`             | `qrcode` package wrapper for tickets, invoices, sharing.                 |
| `sanitizer.util.ts`      | DOMPurify (server-side via `isomorphic-dompurify`) for any user HTML.   |

These utilities are referenced from `plan.md` — no service writes its own date math, money math, or phone parsing.

### P21 — Scaffolding (No-AI Code Generation)

To prevent AI drift on boilerplate, all new modules, entities, and CRUDs are created by following a **deterministic AI skill recipe** (`.specify/skills/scaffold-*.md`), not by free-form AI improvisation. The AI agent reads the skill, follows the template step-by-step, then adds business logic on top of the generated stubs.

**Script location**: `scripts/scaffold/` in the project root.

**Available generators** (Bash/Node scripts that template files from `scripts/scaffold/templates/`):

```bash
# Create a new module with all layers
./scripts/scaffold/module.sh <module-name>
# Result: controller, service, repository, routes, schema, events, types, tests, index — all wired

# Add a CRUD set to an existing module
./scripts/scaffold/crud.sh <module-name> <entity-name>
# Result: endpoints + service methods + repository methods + Zod schemas + tests

# New Prisma migration
./scripts/scaffold/migration.sh <verb_target>
# Runs `prisma migrate dev --name <verb_target>` + adds header comment

# New seeder function
./scripts/scaffold/seeder.sh <NN>_<name>
# Result: prisma/seeds/<NN>_<name>.ts with idempotent template + registers it in seed.ts
```

**Rule for AI agent**:
> Before writing any new module/entity/CRUD/migration by hand, the AI agent must check `scripts/scaffold/` and run the matching generator. Only the business-specific logic inside generated stubs is written by the agent. If the generator is missing for a use case, the agent proposes a new generator template — never bypasses scaffolding for "speed".

This is enforced in the workflow (P22 Phase 2 — Plan): the plan must list generator commands to run *before* listing custom code to write.

### P22 — Updated AI Agent Workflow (replaces previous Phase 2)

Phase 2 — Plan now explicitly includes:

1. List files to create/modify.
2. **Identify scaffold commands to run.** Match each new artifact to a generator script. If no matching generator exists, flag it.
3. List patterns to apply.
4. List test cases to write.
5. Run generators FIRST (they are idempotent and safe).
6. Then customize generated stubs with business logic.
7. Then write tests.

This guarantees naming convention, folder structure, and boilerplate consistency across all modules.

---

## 3. Folder Skeleton

### Backend
```
backend/
├── src/
│   ├── server.ts                    # Express bootstrap
│   ├── app.ts                       # Express app + middleware chain
│   ├── modules/
│   │   ├── auth/                    # P19.1 — Auth
│   │   ├── user/                    # P19.2 — Profile + password
│   │   ├── rbac/                    # P19.3 — Roles + permissions
│   │   ├── settings/                # P19.4 — Dynamic key/value
│   │   ├── notification/            # P19.5 — In-app/email/push/SMS
│   │   ├── mail/                    # P19.6 — Templated emails
│   │   │   └── templates/           # welcome.tsx, password-reset.tsx
│   │   ├── storage/                 # P19.7 — File upload (local/S3/GCS)
│   │   ├── i18n/                    # P19.8 — Multi-language
│   │   ├── audit/                   # P19.9 — Audit log
│   │   └── [business-modules]/      # order, product, invoice, ...
│   │       ├── [module].controller.ts
│   │       ├── [module].service.ts
│   │       ├── [module].repository.ts
│   │       ├── [module].routes.ts
│   │       ├── [module].schema.ts
│   │       ├── [module].listeners.ts  # event listeners module này lắng nghe
│   │       ├── [module].types.ts
│   │       └── index.ts               # PUBLIC: chỉ export function/type cho module khác dùng
│   ├── common/
│   │   ├── db/prisma.ts             # Singleton Prisma client
│   │   ├── cache/redis.ts           # Singleton Redis client
│   │   ├── queue/queue.ts           # Singleton BullMQ queue
│   │   ├── events/
│   │   │   ├── domain-events.ts     # Typed event map (DomainEvents interface)
│   │   │   ├── domain-event-bus.ts  # DomainEventBus interface
│   │   │   └── mitt-event-bus.ts    # mitt implementation (swap sang Kafka khi cần)
│   │   ├── logger/logger.ts         # Singleton pino logger
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts
│   │   │   ├── require-permission.middleware.ts
│   │   │   ├── validate.middleware.ts
│   │   │   ├── error-handler.middleware.ts
│   │   │   └── rate-limit.middleware.ts
│   │   ├── exception/
│   │   ├── utils/                   # P14 + P20: money, currency, phone, timezone, ...
│   │   ├── constants/
│   │   └── types/
│   └── config/
│       ├── env.config.ts            # Validated via Zod at boot
│       └── app.config.ts
├── src/locales/                     # en.json, vi.json
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   ├── seed.ts                      # Calls seeds/01_..., seeds/02_...
│   └── seeds/                       # 01_roles.ts, 02_admin_user.ts, ...
├── scripts/scaffold/                # P21 — Deterministic generators
│   ├── module.sh
│   ├── crud.sh
│   ├── migration.sh
│   ├── seeder.sh
│   └── templates/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── .env.example
├── docker-compose.yml
├── tsconfig.json
├── package.json
└── Dockerfile
```

### Frontend
```
frontend/
├── src/
│   ├── app/
│   │   ├── providers/        # QueryClientProvider, ThemeProvider...
│   │   ├── router.tsx
│   │   └── main.tsx
│   ├── pages/
│   ├── widgets/
│   ├── features/
│   ├── entities/
│   ├── shared/
│   │   ├── api/              # Axios singleton + typed endpoints
│   │   ├── ui/               # shadcn/ui + custom primitives
│   │   ├── lib/              # cn(), formatters, validators
│   │   ├── hooks/
│   │   ├── config/
│   │   └── types/
│   └── styles/
│       └── globals.css
├── tests/e2e/
├── public/
├── tailwind.config.ts
├── vite.config.ts
├── tsconfig.json
├── .env.example
└── package.json
```

---

## 4. AI Agent Workflow (Mandatory)

Same 6-phase workflow as in the Java Spring constitution — applies identically here. Summary:

### Phase 1 — Understand
1. Read constitution + spec + plan + tasks.
2. **If ambiguous, ASK**. Never assume.
3. Restate task back to user with explicit assumptions.

### Phase 2 — Plan
1. List files to create/modify.
2. List patterns applied.
3. List test cases planned.
4. Confirm with user if task > 30 min.

### Phase 3 — Implement (TDD)
1. Write failing test (`*.test.ts`).
2. Run test, confirm RED.
3. Write minimal code to GREEN.
4. Refactor; tests stay GREEN.
5. Commit per behavior.

### Phase 4 — Verify (Done = Tested)
A task is NOT done until:
- [ ] Unit tests written.
- [ ] Integration test for API endpoint (if applicable).
- [ ] `npm test` passes (paste output).
- [ ] `npm run test:coverage` meets threshold.
- [ ] `npm run lint` and `npm run typecheck` pass.
- [ ] No new TODO/FIXME without an issue link.

### Phase 5 — Document (Before claiming done)
1. **`docs/CHANGELOG.md`** — one line under "Unreleased":
   ```
   - [feat/fix/chore] (module) Brief description (#issue-or-task-id)
   ```
2. **`docs/decisions/ADR-NNN-title.md`** — for non-obvious choices.
3. **`docs/openapi.yaml`** — regenerated and committed.
4. **`tasks.md`** — mark `[x] DONE — <commit-sha>` + note if implementation differed from plan.
5. **`README.md`** — update if setup/env changed.

### Phase 6 — Handoff
Add an entry to `docs/work-log/YYYY-MM.md`:
```
## YYYY-MM-DD — [Module] [Task title]
- What was built: <paragraph>
- Files touched: <list>
- Decisions: <link to ADR>
- Open questions / follow-ups: <list>
```

This is the project's persistent memory. Future agents (and humans) re-trace work from this log.

---

---

### P27 — Validation Layer (Where validation lives)

Three layers of validation, each with a different responsibility:

| Layer | What it validates | Tool | Example |
|-------|-------------------|------|---------|
| **Schema (Zod)** in `[module].schema.ts` | Input shape: types, formats, required fields, min/max lengths | Zod schemas + `validate` middleware | `email: z.string().email()`, `age: z.number().min(18)` |
| **Service** in `[module].service.ts` | Business rules: uniqueness, state transitions, cross-entity checks | Custom logic + throw typed exceptions | "Email already exists" (409), "Cannot cancel a shipped order" (422) |
| **Database** in Prisma schema | Data integrity: unique constraints, FK, check constraints | Prisma `@unique`, DB constraints | `@@unique([email])` — last line of defense |

**Rules**:
- Zod schema validation happens at the **route/middleware level** BEFORE the request reaches the controller. If validation fails → 400 Bad Request with field-level errors.
- Service-level validation happens inside the service method. If business rule fails → 422 Unprocessable Entity or 409 Conflict.
- The controller NEVER validates. It receives already-validated data from the middleware and passes it to the service.
- DB constraints are the safety net, not the primary validation. Never rely solely on `UNIQUE` constraint to check for duplicates — check in service first and throw a readable error.

```
Request → Zod middleware (shape) → Controller (thin) → Service (business rules) → Repository → DB (constraints)
             ↓ fail: 400                                    ↓ fail: 409/422                      ↓ fail: 500 (should not happen)
```

---

### P28 — Resilience Patterns (External Service Calls)

**Scope**: These patterns apply to ALL external network calls — payment gateways, SMTP, SMS, file storage (S3/GCS), third-party APIs, webhook dispatches. They do NOT apply to in-process module-to-module calls (those are function calls, not network I/O).

**Where in code**: Resilience logic lives in the **Adapter layer** (`infrastructure/external/`). The service layer calls `paymentAdapter.charge(order)` — it does not know or care about retries, circuit breakers, or timeouts. The adapter wraps the external SDK and applies all resilience patterns internally.

**4 patterns, always applied together:**

| Pattern | Purpose | Default config |
|---------|---------|----------------|
| **Timeout** | Don't wait forever for a response | 5 seconds (payment: 10s, file upload: 30s) |
| **Retry + exponential backoff** | Transient failures (network blip, 503) recover on retry | Max 3 attempts, delays: 1s → 2s → 4s. Only retry on 5xx or network error, NEVER on 4xx |
| **Circuit Breaker** | Stop hammering a dead service — fail fast | Open after 5 failures in 30s. Half-open after 60s. Close after 1 success in half-open |
| **Fallback** | Graceful degradation when all else fails | Return cached data, queue for later, or return a safe default |

**Circuit Breaker states:**
```
CLOSED (normal) → failures exceed threshold → OPEN (reject immediately, no network call)
    ↑                                             ↓ (wait 60s)
    └── success ← HALF-OPEN (allow 1 test request)
```

**Bulkhead (isolation)**: Each external provider gets its own circuit breaker instance. Stripe dying does NOT open the S3 circuit. Failures are isolated per-adapter.

**Logging**: Every retry, circuit state change, and fallback activation MUST be logged with structured metadata (provider, attempt, error, latency). This is critical for debugging production issues.

**Health check endpoint**: `GET /api/v1/health/dependencies` returns status of each external dependency (UP / DEGRADED / DOWN based on circuit state). Used by monitoring/alerting.

**Implementation (Node.js)**: Use `cockatiel` (recommended) or `opossum` for circuit breaker. Wrap in adapter.

```ts
// infrastructure/external/stripe.adapter.ts
import { CircuitBreakerPolicy, ConsecutiveBreaker, ExponentialBackoff, retry, timeout, wrap } from 'cockatiel';

const circuitBreaker = new CircuitBreakerPolicy(new ConsecutiveBreaker(5), 60_000);
const retryPolicy = retry({ maxAttempts: 3, backoff: new ExponentialBackoff() });
const timeoutPolicy = timeout(5_000);

const resilientPolicy = wrap(timeoutPolicy, retryPolicy, circuitBreaker);

export class StripeAdapter implements PaymentGateway {
  async charge(amount: Money, card: CardToken): Promise<ChargeResult> {
    try {
      return await resilientPolicy.execute(() => stripe.charges.create({ ... }));
    } catch (err) {
      // Fallback: queue for retry via BullMQ
      await paymentRetryQueue.add('charge', { amount, card });
      logger.warn({ provider: 'stripe', error: err.message }, 'Payment queued for retry');
      return { status: 'pending', queued: true };
    }
  }
}
```

**Rule**: Never import `cockatiel` or `opossum` in a service file. Resilience logic is invisible to the service layer.

---

### P29 — Queue & Background Jobs

#### Khi nào PHẢI dùng queue (không được chạy trong request cycle)

| Use case | Lý do | Ví dụ |
|----------|-------|-------|
| **Email / SMS / Push** | SMTP có thể mất 2-5s, user không cần chờ | Gửi email xác nhận, OTP |
| **File processing** | Upload + resize/convert nặng (> 500ms) | Upload ảnh → tạo thumbnail, Import Excel → parse rows |
| **PDF / Excel export** | Generate file lớn tốn RAM + CPU | Xuất báo cáo 10K rows, Generate invoice PDF |
| **Webhook dispatch** | Gọi external API có thể timeout | Notify partner, sync data |
| **Scheduled tasks** | Cron jobs: cleanup, remind, aggregate | Xóa token hết hạn, gửi reminder, tổng hợp doanh thu ngày |
| **Data sync** | Đồng bộ giữa hệ thống, có thể fail cần retry | Sync inventory, update search index |
| **Audit / Analytics** | Ghi log nặng không nên block response | Track user activity, aggregate metrics |
| **Notification fanout** | 1 event → gửi cho 1000 users | OrderCreated → notify admin + warehouse + customer |

#### Khi nào KHÔNG dùng queue (anti-pattern nếu queue)

| Use case | Lý do |
|----------|-------|
| Simple CRUD (< 100ms) | Overhead queue > thời gian xử lý |
| User cần kết quả ngay lập tức | "Tạo đơn hàng" → user cần thấy order ID ngay, không phải "đang xử lý" |
| Validation / lookup đơn giản | Kiểm tra email trùng, lấy user profile |
| Đọc data từ cache | Redis get → < 1ms, queue vô nghĩa |

**Nguyên tắc**: nếu tác vụ < 200ms VÀ user cần kết quả ngay → chạy sync. Nếu > 200ms HOẶC user không cần chờ → queue.

#### Job Design Rules (bắt buộc cho mọi stack)

**Rule 1 — Idempotent**: Job phải an toàn khi chạy lại nhiều lần. Nếu gửi email 2 lần = spam → phải check `tbl_email_logs` trước khi gửi. Nếu import Excel 2 lần = duplicate → phải upsert, không insert blind.

**Rule 2 — Serializable payload**: Job payload chỉ chứa IDs và primitive values, KHÔNG chứa full objects. Lý do: payload được serialize thành JSON và lưu trong Redis/DB — nếu object schema thay đổi giữa lúc enqueue và dequeue, job sẽ crash.
```
// ĐÚNG: chỉ pass IDs
queue.add('send-welcome-email', { userId: 'uuid-123' });
// Job handler: query fresh user data từ DB

// SAI: pass full object
queue.add('send-welcome-email', { user: { name: 'John', email: '...' } });
// Nếu user đổi email trước khi job chạy → gửi email cũ
```

**Rule 3 — Retry strategy**: Mỗi job phải khai báo retry config:
- `maxRetries`: 3 (default), email: 5, payment: 1 (không retry payment tự động)
- `backoff`: exponential (1s → 2s → 4s)
- Chỉ retry khi lỗi transient (network, 503). KHÔNG retry khi lỗi logic (validation fail, 404).

**Rule 4 — Dead Letter Queue (DLQ)**: Job fail hết max retries → chuyển vào DLQ, KHÔNG xóa. Admin dashboard hiển thị DLQ để manual review + retry.

**Rule 5 — Timeout**: Mỗi job có timeout. Default 30s, heavy processing: 5 min, max: 15 min. Job chạy quá timeout → kill + retry.

**Rule 6 — Priority levels**:
| Priority | Ví dụ | Processing |
|----------|-------|------------|
| `critical` | Payment callback, password reset email | Xử lý ngay, dedicated worker |
| `high` | Order confirmation, OTP | < 30s delay |
| `default` | Welcome email, notification | < 5 min delay |
| `low` | Report generation, data sync, cleanup | Khi nào rảnh |

**Rule 7 — Job naming convention**: `[module].[action]` — giống permission naming:
```
auth.send-verification-email
order.generate-invoice-pdf
notification.fanout-to-users
report.export-monthly-revenue
cleanup.purge-expired-tokens
```

**Rule 8 — Scheduled jobs (Cron)**:
- Khai báo trong 1 file duy nhất: `src/jobs/scheduler.ts` (hoặc `scheduler.py`).
- Mỗi cron job = 1 handler function, KHÔNG inline logic.
- Must be idempotent (nếu cron fire 2 lần do clock drift → không lỗi).
- Log mỗi lần chạy: start time, duration, result, errors.

#### Queue Architecture (Adapter Pattern)

```
Service → JobDispatcher (interface) → Adapter → Queue Backend
                                        ↓
                                   RedisAdapter (BullMQ / default)
                                   RabbitMQAdapter (scaling)
                                   KafkaAdapter (event streaming)
                                   InMemoryAdapter (testing)
```

- `JobDispatcher` interface defined in `common/queue/`.
- Adapter selected via config: `QUEUE_DRIVER=redis` (giống Storage adapter ở P19.7).
- Service layer calls `dispatcher.enqueue('auth.send-email', { userId })` — không biết backend là gì.
- Testing: dùng `InMemoryAdapter` — job chạy sync, không cần Redis.

#### Monitoring & Observability

- **Dashboard**: Admin endpoint `GET /api/v1/admin/queues` returns queue stats (pending, active, completed, failed, delayed per queue).
- **Alerts**: nếu DLQ size > threshold → notify admin.
- **Logging**: mỗi job log structured: `{ jobId, jobName, status, duration, attempt, error }`.
- **Health check**: `GET /api/v1/health` includes queue connection status.

#### Implementation — Node.js (BullMQ + Redis)

**Library**: `bullmq` (successor of `bull`, production-ready, Redis-backed).

**Folder structure**:
```
src/
├── common/
│   └── queue/
│       ├── dispatcher.ts          # JobDispatcher interface + BullMQ adapter
│       ├── worker.ts              # Worker bootstrap (imports all processors)
│       └── adapters/
│           ├── bullmq.adapter.ts  # Production (Redis)
│           └── memory.adapter.ts  # Testing (sync, no Redis)
├── modules/
│   └── [module]/
│       └── [module].jobs.ts       # Job handlers for this module
└── jobs/
    └── scheduler.ts               # All cron/recurring jobs
```

**Dispatcher pattern**:
```ts
// common/queue/dispatcher.ts
import { Queue } from 'bullmq';
import { redis } from '../cache/redis';

const queues = new Map<string, Queue>();

function getQueue(priority: string = 'default'): Queue {
  if (!queues.has(priority)) {
    queues.set(priority, new Queue(priority, { connection: redis }));
  }
  return queues.get(priority)!;
}

export const dispatcher = {
  async enqueue(name: string, data: Record<string, unknown>, opts?: {
    priority?: 'critical' | 'high' | 'default' | 'low';
    delay?: number;       // ms
    attempts?: number;    // default 3
  }) {
    const queue = getQueue(opts?.priority ?? 'default');
    await queue.add(name, data, {
      attempts: opts?.attempts ?? 3,
      backoff: { type: 'exponential', delay: 1000 },
      delay: opts?.delay,
      removeOnComplete: { age: 86400 },  // keep 24h
      removeOnFail: false,                // keep in DLQ
    });
  },

  async schedule(name: string, cron: string, data?: Record<string, unknown>) {
    const queue = getQueue('default');
    await queue.upsertJobScheduler(name, { pattern: cron }, { data });
  },
};
```

**Worker registration** (one file per module):
```ts
// modules/auth/auth.jobs.ts
import { Job } from 'bullmq';
import { mailService } from '../mail';

export const authJobs = {
  'auth.send-verification-email': async (job: Job) => {
    const { userId } = job.data;
    const user = await userRepo.findById(userId); // fresh data
    if (!user) return; // idempotent: user deleted → skip
    await mailService.send({ to: user.email, template: 'verify-email', variables: { ... } });
  },

  'auth.send-password-reset': async (job: Job) => { ... },
};
```

**Testing**: swap adapter in test config:
```ts
// tests/setup.ts
process.env.QUEUE_DRIVER = 'memory'; // jobs run sync, no Redis needed
```

---

### P30 — Config, Constants & Enum Strategy

AI agent PHẢI biết rõ: cái nào hardcode trong code, cái nào lưu DB, cái nào để `.env`. Sai chỗ = bug hoặc phải redeploy chỉ vì đổi 1 label.

#### 3 tầng config — chọn đúng tầng

| Tầng | Lưu ở đâu | Thay đổi cách nào | Dùng khi |
|------|-----------|-------------------|----------|
| **Code constants / Enums** | Source code (`constants/`, enum) | Deploy mới | Ảnh hưởng logic code: status, role codes, permission codes, error codes |
| **Dynamic settings** (P19.4) | DB `tbl_settings` + Redis cache | Admin UI, không cần deploy | Admin muốn đổi: SMTP host, feature flags, business rules, UI labels, theme |
| **Environment config** | `.env` file | Ops thay đổi per-environment | Infra secrets: DB_HOST, REDIS_URL, JWT keys, API keys, port |

#### Quy tắc phân loại chi tiết

**PHẢI là Code Constants / Enums** (ảnh hưởng if/switch trong code):

```
// Status workflows — code switch on these values
ORDER_STATUS:    draft → pending → confirmed → processing → shipped → delivered → cancelled
PAYMENT_STATUS:  pending → processing → completed → failed → refunded
USER_STATUS:     active → suspended → banned → deleted
LEAVE_STATUS:    draft → pending_approval → approved → rejected → cancelled

// Permission & Role codes — checked in middleware
PERMISSIONS:     employee.create, employee.view.all, order.delete, ...
SYSTEM_ROLES:    SUPER_ADMIN, ADMIN, USER

// Error codes — mapped to HTTP responses
ERROR_CODES:     USER_NOT_FOUND, EMAIL_ALREADY_EXISTS, INSUFFICIENT_BALANCE, ...

// File types — validated on upload
ALLOWED_IMAGE_TYPES:  ['image/jpeg', 'image/png', 'image/webp']
ALLOWED_DOC_TYPES:    ['application/pdf', 'application/msword']
MAX_FILE_SIZE:        10 * 1024 * 1024  // 10MB
```

**PHẢI là Dynamic Settings** (admin đổi mà KHÔNG cần developer deploy):

```
// UI / UX
app.theme.default         = "light"           // dark | light | system
app.theme.available       = ["light", "dark"] // admin có thể tắt dark mode
app.locale.default        = "vi"
app.locale.available      = ["vi", "en", "ja"]
app.pagination.default    = 20
app.logo_url              = "https://..."

// Business rules (thay đổi theo chính sách)
order.min_amount          = 50000             // VND — có thể đổi mùa sale
order.max_items           = 50
shipping.free_threshold   = 500000
tax.vat_rate              = 0.08              // 8% → 10% khi nhà nước đổi

// Feature flags
feature.new_checkout      = true
feature.dark_mode         = true
feature.maintenance_mode  = false

// Notification config
smtp.host                 = "smtp.gmail.com"
smtp.port                 = 587
sms.provider              = "twilio"          // twilio | vonage

// Select options cho dropdown (admin có thể thêm/sửa/xóa)
categories.departments    = ["Engineering", "HR", "Sales", "Marketing"]
categories.leave_types    = ["Annual", "Sick", "Maternity", "Unpaid"]
categories.priorities     = ["Low", "Medium", "High", "Critical"]
```

**PHẢI là .env** (infra, secrets, per-environment):

```
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=myapp
DB_USER=postgres
DB_PASSWORD=secret

# Redis
REDIS_URL=redis://localhost:6379

# JWT keys
JWT_PRIVATE_KEY_BASE64=...
JWT_PUBLIC_KEY_BASE64=...

# External API keys
STRIPE_SECRET_KEY=sk_...
AWS_ACCESS_KEY_ID=...
S3_BUCKET=my-bucket

# App
APP_PORT=3000
APP_ENV=development    // development | staging | production
LOG_LEVEL=info
```

#### Ranh giới quan trọng — AI hay sai chỗ này

| Câu hỏi | Đáp án | Lý do |
|----------|--------|-------|
| Order status (draft, pending...) ở đâu? | **Code enum** | Code có `if (order.status === OrderStatus.SHIPPED)` — phải compile-safe |
| Danh sách phòng ban? | **Dynamic settings** | Admin thêm phòng ban mới mà không cần deploy |
| SMTP host? | **Dynamic settings** (không phải .env) | Admin đổi mail provider qua UI, không cần ops |
| DB password? | **.env** | Secret, khác nhau per-environment |
| Thuế VAT 8%? | **Dynamic settings** | Nhà nước đổi → admin update UI, không cần deploy |
| MAX_RETRY_COUNT = 3? | **Code constant** | Ảnh hưởng retry logic, ít khi đổi |
| Feature flag dark mode? | **Dynamic settings** | Product manager bật/tắt qua UI |
| Danh sách loại nghỉ phép? | **Dynamic settings** | HR thêm loại mới không cần developer |
| Allowed file types? | **Code constant** | Security concern — developer quyết định, không để admin mở rộng |

**Nguyên tắc vàng**: Nếu một business user (admin, HR, product manager) cần thay đổi giá trị mà KHÔNG cần developer can thiệp → Dynamic Settings. Nếu developer phải review thay đổi (security, logic) → Code constant.

#### Implementation — Node.js

**Code constants** — folder `src/common/constants/`:

```ts
// constants/order-status.constant.ts
export const OrderStatus = {
  DRAFT: 'draft',
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
} as const;

export type OrderStatusType = typeof OrderStatus[keyof typeof OrderStatus];

// Transitions: which status can move to which
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatusType, OrderStatusType[]> = {
  [OrderStatus.DRAFT]:      [OrderStatus.PENDING, OrderStatus.CANCELLED],
  [OrderStatus.PENDING]:    [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]:  [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED],
  [OrderStatus.SHIPPED]:    [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]:  [],
  [OrderStatus.CANCELLED]:  [],
};
```

```ts
// constants/app.constant.ts
export const APP = {
  MAX_PAGE_SIZE: 100,
  DEFAULT_PAGE_SIZE: 20,
  MAX_FILE_SIZE: 10 * 1024 * 1024,  // 10MB
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'] as const,
  PASSWORD_MIN_LENGTH: 8,
  OTP_LENGTH: 6,
  OTP_EXPIRY_MINUTES: 5,
} as const;
```

```ts
// constants/error-code.constant.ts
export const ErrorCode = {
  // Auth
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_REVOKED: 'TOKEN_REVOKED',
  // User
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  EMAIL_ALREADY_EXISTS: 'EMAIL_ALREADY_EXISTS',
  // Order
  ORDER_NOT_FOUND: 'ORDER_NOT_FOUND',
  INVALID_STATUS_TRANSITION: 'INVALID_STATUS_TRANSITION',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  // Generic
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  FORBIDDEN: 'FORBIDDEN',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
```

**Dynamic settings** — consumed via `settingsService` (P19.4):

```ts
// In service layer
const vatRate = await settingsService.get<number>('tax.vat_rate');     // 0.08
const theme = await settingsService.get<string>('app.theme.default');  // "light"
const depts = await settingsService.get<string[]>('categories.departments');

// Frontend bootstrap: GET /api/v1/settings/public → returns all is_public=true settings
// Frontend stores in Zustand, components read from store
```

**Status labels for frontend** — dynamic settings, not code:

```ts
// Dynamic settings in DB (admin can change labels without deploy)
// key: "labels.order_status.shipped"  value: "Đã giao hàng"
// key: "labels.order_status.pending"  value: "Chờ xử lý"

// Frontend reads: GET /api/v1/settings/public?group=labels
// Renders: <Badge>{labels[`order_status.${order.status}`]}</Badge>
```

**Barrel export** — all constants via single import:

```ts
// constants/index.ts
export { OrderStatus, ORDER_STATUS_TRANSITIONS, type OrderStatusType } from './order-status.constant';
export { PaymentStatus, type PaymentStatusType } from './payment-status.constant';
export { ErrorCode } from './error-code.constant';
export { APP } from './app.constant';
```

---

### P31 — Docker Compose & Containerization

#### Bắt buộc có Docker Compose cho mọi dự án

Mọi project PHẢI có `docker-compose.yml` tại root. Developer mới clone repo → `docker compose up` → chạy được trong 5 phút. Không có ngoại lệ.

#### Services bắt buộc

| Service | Image | Port | Vai trò |
|---------|-------|------|---------|
| `app` | Build từ Dockerfile | 3000 (hoặc 8080) | Application server |
| `db` | `postgres:15-alpine` | 5432 | Primary database |
| `redis` | `redis:7-alpine` | 6379 | Cache, session, queue, token blacklist |
| `db-test` | `postgres:15-alpine` | 5433 | Test database (isolated) |

#### Services tuỳ chọn (bật khi cần)

| Service | Khi nào cần |
|---------|-------------|
| `mailhog` / `mailpit` | Dev/test: catch all outgoing emails, xem qua web UI |
| `minio` | Dev: S3-compatible storage local, không cần AWS account |
| `rabbitmq` | Khi dùng RabbitMQ thay BullMQ/Celery |
| `adminer` / `pgadmin` | DB management UI |

#### Docker Rules

- `Dockerfile` phải dùng **multi-stage build**: stage 1 = install deps + build, stage 2 = production image nhẹ.
- `.dockerignore` phải có: `node_modules/`, `.git/`, `dist/`, `coverage/`, `.env`.
- Volume mount source code cho hot-reload trong dev. KHÔNG copy source trong dev compose.
- DB data dùng named volume — không mất data khi `docker compose down`.
- Test DB (`db-test`) dùng `tmpfs` — nhanh hơn, tự xóa khi container stop.
- Health checks bắt buộc cho `db` và `redis` — app chờ healthy trước khi start.
- `.env.example` chứa tất cả biến cần thiết với giá trị mặc định cho local dev.

#### Các lệnh chuẩn (ghi vào README)

```bash
# Lần đầu setup
cp .env.example .env
docker compose up -d

# Chạy migration
docker compose exec app [migration-command]

# Chạy seed
docker compose exec app [seed-command]

# Chạy tests
docker compose up db-test -d
docker compose exec app [test-command]

# Xem logs
docker compose logs -f app

# Reset toàn bộ
docker compose down -v && docker compose up -d
```

Xem file `.specify/skills/docker-compose.md` để lấy template docker-compose.yml sẵn cho stack này.

---

## 5. Agent Environment & Execution Guardrails

### P23 — Context Window & Directory Blindspots
- AI Agent **MUST NOT** read, index, or scan: `node_modules/`, `dist/`, `build/`, `coverage/`, `.prisma/client/`, `.vite/`, `.next/`, `.turbo/`.
- Before first task, agent verifies `.claudeignore` (or `.cursorignore`) exists and mirrors `.gitignore`. If missing, agent creates it immediately:
  ```
  node_modules/
  dist/
  build/
  coverage/
  .prisma/
  .vite/
  *.log
  .env
  ```
- If agent catches itself reading a file > 5000 lines or inside a blocked directory, it must STOP and apologize, not summarize the content.

### P24 — Deterministic Scaffolding Rollback
- Before running any scaffold command, agent creates a restore point: `git stash` or notes the current `HEAD` SHA.
- If scaffolding fails (skill recipe step incomplete, or bash script exits non-zero):
  1. Agent runs `git checkout -- .` (or `git stash pop` if stashed) to restore clean state.
  2. Agent reports the exact error to user.
  3. Agent is **STRICTLY FORBIDDEN** from hand-writing boilerplate to patch a broken scaffold. The scaffold recipe/script must be fixed first.
- This rule applies equally to skill-based generation (agent following `.specify/skills/scaffold-module.md`) and bash script generation (`scripts/scaffold/module.sh`).

### P25 — Test Database Sandboxing
- Integration tests MUST use **transaction rollback** strategy: wrap each test in a transaction, rollback after assertion. Never commit test data.
- If transaction rollback is not feasible, use `prisma migrate reset --force` (or equivalent truncation) in the global test setup (`beforeAll`), NOT inside individual tests.
- Test database is a separate Postgres instance (via Docker Compose `test` service or Testcontainers). Tests **NEVER** run against the development database.
- Seeded test fixtures live in `tests/fixtures/` — NOT in `prisma/seeds/` (production seeders).
- Agent must verify test isolation by running the test suite twice consecutively: if the second run fails with duplicate/leftover data, isolation is broken and must be fixed before proceeding.

### P26 — Agent Self-Awareness Rules
- Agent must declare which files it intends to create/modify BEFORE making changes (Phase 2 — Plan). If the list changes mid-implementation, agent pauses and updates the plan.
- Agent must NOT open or read files "just to check" without stating why. Every file read costs tokens.
- If agent is unsure whether a utility already exists in `common/utils/`, it checks the barrel export (`index.ts`) first — not every file individually.
- Agent must NOT install new npm packages without explicit user approval. It lists the package name, version, and reason first.

---

### P32 — Module Boundary Enforcement (AI Code Review Checklist)

Đây là danh sách **bắt buộc kiểm tra** trong mọi code review. AI agent PHẢI flag tất cả violations dưới đây là **blocker** — không merge cho đến khi fix.

#### 32.1 — Import violations (tự động kiểm tra bằng grep)

```bash
# Phát hiện deep import vào module khác (chạy trong CI)
grep -rn "from '\.\./[a-z-]*/[a-z-]*\.(repository|service|jobs)'" src/modules/
# Kết quả khác rỗng = có violation
```

| Pattern bị cấm | Tại sao sai | Cách sửa |
|---|---|---|
| `from '../user/user.repository'` | Bypass service layer | `from '../user'` (barrel) |
| `from '../settings/settings.repository'` | Bypass caching + service logic | `from '../settings'` hoặc eventBus |
| `from '../mail/mail.service'` | Bypass barrel | `from '../mail'` |
| `from '../auth/auth.service'` trong module khác | Circular coupling tiềm ẩn | Tách logic vào `common/` hoặc dùng event |
| `import { prisma }` trong `*.service.ts` | Service không được dùng Prisma trực tiếp | Chuyển logic xuống `*.repository.ts` |

#### 32.2 — Barrel (`index.ts`) violations

| Pattern bị cấm | Tại sao sai | Cách sửa |
|---|---|---|
| `export { findByKey } from './settings.repository'` trong index.ts | Expose nội tạng repository | Bọc trong service function rồi mới export |
| `export * from './user.repository'` | Expose toàn bộ internal | Chỉ export những gì module khác thực sự cần |
| `export { prisma }` từ module | prisma là infrastructure, không phải domain | prisma chỉ expose từ `common/db/` |

#### 32.3 — Event Bus violations

| Pattern bị cấm | Tại sao sai | Cách sửa |
|---|---|---|
| `eventBus.emit(...)` bên trong `prisma.$transaction()` | Event chạy trước khi transaction commit | Emit sau `await` của transaction |
| `eventBus.on(...)` gọi external service trực tiếp (SMTP, HTTP) | Không retry khi fail | Dùng `jobDispatcher.enqueue()` thay vì gọi thẳng |
| Event name không có trong `DomainEvents` interface | Mất type safety | Khai báo vào `domain-events.ts` trước |
| Event payload chứa full object thay vì ID | Stale data khi event delay | Chỉ pass IDs, handler tự query fresh data |

#### 32.4 — Khi nào module được phép gọi module khác trực tiếp

Chỉ trong các trường hợp sau mới được dùng direct import qua barrel:

1. **Cần kết quả đồng bộ** để validate/tính toán trong cùng request cycle.
2. **Đọc config/settings** — nhưng PHẢI qua `settings.service`, không qua `settings.repository`.
3. **Shared constants** (không phải logic) — ví dụ `MAIL_QUEUE` constant từ `mail/index.ts`.

Mọi trường hợp khác: dùng Event Bus hoặc Queue.

#### 32.5 — Service layer purity

Service file (`*.service.ts`) PHẢI:
- Chỉ import từ: `*.repository.ts` của chính module, `common/`, barrel (`index.ts`) của module khác.
- KHÔNG import: Prisma client, Express, Redis trực tiếp.
- KHÔNG throw HTTP-specific errors (dùng typed exceptions từ `common/exception/`).

```ts
// ✅ Service thuần
import { userRepo } from './user.repository';       // own repo
import { eventBus } from '@common/events';           // infrastructure singleton
import { getUserById } from '../order';              // barrel of another module
import { NotFoundException } from '@common/exception'; // typed exception

// ❌ Service bị ô nhiễm
import { prisma } from '@common/db/prisma';          // chỉ dành cho repository
import { Response } from 'express';                  // HTTP concern → controller
import { redis } from '@common/cache/redis';         // infrastructure → repository hoặc adapter
```

---

### P33 — Breadcrumb Navigation (Mandatory — Frontend)

All admin pages that belong to a **nested route hierarchy** MUST display a breadcrumb bar for contextual navigation. A "Back" button alone is not sufficient — it fails to show the user where they are in the hierarchy.

**Scope**: Any page with a URL deeper than one level (e.g., `/email-templates/:id/edit`, `/email-template-categories`).

**Rules:**
- Use the shared `BreadcrumbNav` component at `frontend/src/shared/ui/BreadcrumbNav.tsx`.
  ```tsx
  // Props: items?: { label: string; href?: string }[]
  // Automatically prepends Home → "/" as the first crumb.
  // The last item is rendered as active (non-clickable).
  <BreadcrumbNav items={[
    { label: t('ui.emailTemplates.breadcrumb.list'), href: '/email-templates' },
    { label: t('ui.emailTemplates.breadcrumb.editTemplate') },
  ]} />
  ```
- Breadcrumb replaces the standalone "Back" button on detail/form pages. A "Back" button inside the breadcrumb trail is redundant and forbidden.
- Breadcrumb labels MUST be i18n keys (P16.1). Do not hardcode label strings.
- Place the breadcrumb **above** the page title, as the topmost element in the page container.
- Top-level module pages (e.g., `/email-templates`) show a breadcrumb terminating at themselves: `Home > Email Templates`.
- Form/detail pages show the parent list as a clickable crumb: `Home > Email Templates > Edit Template`.
- The `BreadcrumbNav` component prepends "Home" automatically; only pass the crumbs after Home in `items`.

**Where to add breadcrumb keys**: Add `ui.[module].breadcrumb.*` keys to all locale files alongside each module's other i18n keys.

---

### P34 — Logical Relational Integrity (No Physical Foreign Keys)

**Tuyên ngôn**: Không dùng khoá ngoại vật lý (physical FK constraints) trong database. Mọi ràng buộc quan hệ được thực thi ở tầng ORM/code. Cache luôn dùng Redis — không có ngoại lệ.

#### Lý do (Why)

| Vấn đề với Physical FK | Giải pháp Logic FK |
|---|---|
| Khó scale sang sharding / multi-tenant | Không có DB-level coupling giữa bảng |
| Deadlock khi batch insert/delete ở tải cao | Delete pipeline kiểm soát thứ tự, không lock chéo |
| Cản trở tách microservices (cross-DB FK không thể tồn tại) | Mỗi service owns data riêng, không FK cross-boundary |
| `ON DELETE CASCADE` ẩn side-effect — khó debug và khó audit | Pipeline rõ ràng, từng bước có thể log + retry |
| ORM đã xử lý join/query — physical FK chỉ còn là constraint dư thừa | `relationMode = "prisma"` thay thế hoàn toàn |

---

#### 34.1 — Prisma Configuration (Bắt buộc)

```prisma
// prisma/schema.prisma
datasource db {
  provider     = "postgresql"
  url          = env("DATABASE_URL")
  relationMode = "prisma"   // ← KHÔNG sinh FK constraint vào DB
}
```

Với `relationMode = "prisma"`:
- Prisma vẫn biết quan hệ giữa các model → `include`, `select`, typed queries hoạt động bình thường.
- Migration SQL sinh ra **không có** `REFERENCES ... ON DELETE ...`.
- Index trên FK column PHẢI tạo thủ công — Prisma cảnh báo nếu thiếu.

```prisma
// ✅ ĐÚNG — khai báo relation để ORM biết cách join, không có FK vật lý
model Order {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  user      User     @relation(fields: [userId], references: [id])  // ORM-only, no FK in DB
  @@index([userId])  // MANDATORY — thủ công vì không có FK tự sinh index
  @@map("tbl_orders")
}

// ❌ SAI — khai báo onDelete với relationMode="prisma" gây nhầm lẫn (bị bỏ qua ở DB)
model Order {
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  // Với relationMode="prisma", onDelete bị ignore ở DB. Không khai báo để tránh nhầm.
}
```

**AI agent phải kiểm tra**: mọi model mới có `@relation` PHẢI có `@@index([fkColumn])` tương ứng. Thiếu index = **blocker**.

---

#### 34.2 — Delete Pipeline Pattern (Thay thế ON DELETE CASCADE)

Khi xoá một entity có entity con, PHẢI thực hiện theo thứ tự từ lá đến gốc — từng bước explicit. Pattern gọi là **DeletePipeline**.

```ts
// ✅ ĐÚNG — service-layer delete pipeline
// modules/user/user.service.ts
export async function deleteUser(userId: string, requestedBy: string): Promise<void> {
  // Step 1: Security — thu hồi sessions trước (không để zombie session)
  await sessionRepo.deleteByUserId(userId);
  await redis.del(`user:session:${userId}`);

  // Step 2: Junction tables — xoá trước khi xoá parent
  await userRoleRepo.deleteByUserId(userId);

  // Step 3: Child records — soft delete
  await orderRepo.softDeleteByUserId(userId);
  await notificationRepo.removeByUserId(userId);

  // Step 4: Parent record — soft delete cuối cùng
  await userRepo.softDelete(userId, requestedBy);

  // Step 5: Cache invalidation
  await redis.del(`user:${userId}`);
  await redis.del(`user:permissions:${userId}`);

  // Step 6: Emit domain event (sau khi tất cả DB ops hoàn thành)
  eventBus.emit('UserDeleted', { userId });
}
```

**Rules cho Delete Pipeline:**

| Rule | Mô tả |
|------|-------|
| **Thứ tự** | Junction tables → child records → parent record. Không bao giờ xoá parent trước. |
| **Logging** | Mỗi step có thể log riêng → dễ debug khi pipeline fail giữa chừng. |
| **Atomic** | Nếu cần all-or-nothing: wrap trong `prisma.$transaction([...ops], { isolationLevel: 'Serializable' })` (array mode — không dùng interactive transaction vì dễ deadlock). |
| **Retry** | Pipeline dài (> 5 steps) hoặc liên quan nhiều module → enqueue BullMQ job (P29) để retry từng bước khi fail. |
| **Idempotent** | Job handler PHẢI check `if (entity.deletedAt) return;` — an toàn khi chạy lại. |

```ts
// Delete pipeline phức tạp → queue để retry
await jobDispatcher.enqueue('user.delete-account', { userId, requestedBy }, {
  priority: 'high',
  attempts: 3,
});

// modules/user/user.jobs.ts — idempotent handler
'user.delete-account': async (job: Job) => {
  const { userId, requestedBy } = job.data;
  const user = await userRepo.findById(userId);
  if (!user || user.deletedAt) return; // đã xoá rồi — skip
  await executeDeletePipeline(userId, requestedBy);
},
```

---

#### 34.3 — Cache Standard — Redis Only

Redis là **lựa chọn duy nhất** cho caching trong stack này. Không dùng in-memory Map, `node-cache`, Memcached, hay bất kỳ provider nào khác.

**Lý do**: Multi-instance app servers đọc cùng 1 Redis → cache nhất quán. Redis đã có trong stack (BullMQ, token blacklist, session). TTL + keyspace notifications built-in.

**Cache key convention** (`module:entity:id`):

```ts
// ✅ ĐÚNG — có namespace rõ ràng
`user:${userId}`                    // user profile
`user:permissions:${userId}`        // permission list — TTL khớp JWT
`settings:${key}`                   // dynamic settings
`token:blacklist`                   // SET of revoked JTIs
`user:session:${userId}`            // session metadata

// ❌ SAI — không có namespace
`cache:${userId}`
`${userId}`
```

**TTL standards** — khai báo trong `common/constants/cache.constant.ts`:

```ts
export const CACHE_TTL = {
  USER_PROFILE:     300,    // 5 min
  PERMISSIONS:      900,    // 15 min — khớp với JWT access token TTL (P18)
  SETTINGS:         300,    // 5 min
  SETTINGS_PUBLIC:  60,     // 1 min — frontend poll mỗi refresh
  STATIC_REF_DATA:  3600,   // 1 hour — currencies, countries, etc.
} as const;
```

**Cache invalidation — bắt buộc sau mọi write**:

```ts
// Sau update → xoá cache ngay
await userRepo.update(userId, data);
await redis.del(`user:${userId}`);
await redis.del(`user:permissions:${userId}`); // nếu roles thay đổi
```

**Không bao giờ tạo `new Redis()` trong service/repository.** Import singleton từ `common/cache/redis.ts` (xem P6).

---

#### 34.4 — AI Agent Checklist cho P34

Trước khi submit code, AI agent PHẢI kiểm tra:

- [ ] `datasource db { relationMode = "prisma" }` đã có trong `schema.prisma`.
- [ ] Mọi `@relation` field có `@@index([fkColumn])` tương ứng.
- [ ] Không có `onDelete: Cascade` hoặc `onDelete: SetNull` trong `@relation` (gây nhầm với intent).
- [ ] Không có `REFERENCES ... ON DELETE` trong migration SQL (chạy `grep -r "REFERENCES" prisma/migrations/`).
- [ ] Delete operations dùng explicit pipeline, không dựa vào DB cascade.
- [ ] Cache key dùng format `module:entity:id`, TTL từ `CACHE_TTL` constant.
- [ ] Cache invalidated sau mọi write operation.

---

## 6. Constitution Amendment Log

| Version | Date       | Change summary                | Author |
|---------|------------|-------------------------------|--------|
| 1.0     | YYYY-MM-DD | Initial constitution created  | [name] |
| 1.1     | 2026-06-30 | P2: strengthen module boundary — forbidden import patterns, barrel export rules, circular dep strategy. P7: add decision tree (index.ts vs event bus vs queue), anti-patterns, settings special case, how to add new events. P32 new: Module Boundary Enforcement checklist with grep command, 5 violation categories, service layer purity rules. | Tung |
| 1.2     | 2026-07-01 | P16.1 new: Frontend i18n mandate — all user-facing strings MUST use `useTranslation()`/`t()`, hardcoded display text is a blocker, all 3 locale files must be updated simultaneously. P33 new: Breadcrumb Navigation — all nested-route admin pages must use `BreadcrumbNav`, breadcrumb replaces standalone Back buttons, labels must be i18n keys. | Tung |
| 1.3     | 2026-07-07 | P9 updated: physical FK constraints banned — `relationMode="prisma"`, manual `@@index` on all FK columns mandatory. P19.3 updated: RBAC junction tables rewritten without `REFERENCES ... ON DELETE CASCADE`. P34 new: Logical Relational Integrity — no physical FKs, Delete Pipeline pattern (step-by-step service-layer cascade), Redis-only cache standard with key naming convention and CACHE_TTL constants, AI agent checklist. | Tung |
