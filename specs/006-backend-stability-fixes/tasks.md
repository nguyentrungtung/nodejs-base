# Tasks: Backend Stability Fixes

**Feature**: `006-backend-stability-fixes`
**Input**: `specs/006-backend-stability-fixes/`
**Branch**: `006-backend-stability-fixes`

**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, quickstart.md ✓

**Organization**: Tasks grouped by user story (US1 CRITICAL listeners → US2 race condition → US3 cache coherence → US5 folder depth). US4 (forgotPassword emailVerified) is a FALSE POSITIVE — check already exists in code, no task needed.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared dependencies)
- **[US1]**: Critical Reliability — silent failures (C1, C2, H3)
- **[US2]**: Race Condition — duplicate user (H1)
- **[US3]**: Cache Coherence — settings (H2)
- **[US5]**: Folder Depth Protection (M3)

---

## Phase 1: Setup

**Purpose**: Verify current state of affected files before making any changes

- [X] T001 Read `backend/src/app.ts` lines 130–150 to confirm registerAuthListeners is missing from listener block (confirm C1 is present)
- [X] T002 Read `backend/src/common/types/express.d.ts` to confirm `req.user` is typed as optional `JwtPayload | undefined` (needed for C2 fix)
- [X] T003 [P] Read `backend/src/modules/settings/index.ts` to confirm `findByKey` is exported — if not, note it must be added before H2 fix

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Create the shared `requireUser()` utility that all US1 controller fixes depend on

**⚠️ CRITICAL**: T004 must complete before T005–T008 (controllers depend on the utility)

- [X] T004 Create `backend/src/common/utils/request.util.ts` — export `requireUser(req: Request): JwtPayload` that throws `UnauthorizedException('MISSING_AUTH')` when `req.user` is undefined; import `Request` from 'express', `JwtPayload` from `./jwt.util`, `UnauthorizedException` from `./error.util`

**Checkpoint**: `request.util.ts` exists and compiles — controller fixes can now proceed

---

## Phase 3: User Story 1 — Critical Reliability: Silent Failures Eliminated (Priority: P1)

**Goal**: Auth event listener fires, server never crashes from unhandled listener rejections, protected routes return 401 not 500

**Independent Test**: Trigger email verify → welcome email job appears in queue. Hit protected route without token → HTTP 401. Kill Redis → trigger email verify → server still responds to health check.

### Implementation for User Story 1

- [X] T005 [US1] Fix `backend/src/app.ts` — add `registerAuthListeners()` call inside the Domain Event Listeners block (~line 132–148), following exact same lazy `require()` + try/catch pattern already used for `registerUserListeners` and `registerNotificationListeners`:
  ```typescript
  try {
    const { registerAuthListeners } = require('./modules/auth/auth.listeners');
    registerAuthListeners();
  } catch (e) { logger.error(e, 'Failed to register auth listeners'); }
  ```

- [X] T006 [P] [US1] Fix `backend/src/modules/auth/auth.listeners.ts` — wrap the `email.verified` handler body in try/catch; on error call `logger.error({ err, email: payload.email }, 'Failed to enqueue welcome email on verification')` instead of propagating:
  ```typescript
  eventBus.on('email.verified', async (payload) => {
    try {
      await jobDispatcher.enqueue(MAIL_QUEUE, 'send-welcome-email', { ... });
    } catch (err) {
      logger.error({ err, email: payload.email }, 'Failed to enqueue welcome email on verification');
    }
  });
  ```

- [X] T007 [P] [US1] Fix `backend/src/server.ts` — in the `setting.updated` event listener for OAuth reload, ensure the `.catch()` calls `logger.error({ err, key }, 'Failed to reload OAuth strategies after setting update')` with context; verify no synchronous throw can escape:
  ```typescript
  eventBus.on('setting.updated', ({ key }) => {
    if (key.startsWith('oauth.')) {
      registerOAuthStrategies().catch((err) => {
        logger.error({ err, key }, 'Failed to reload OAuth strategies after setting update');
      });
    }
  });
  ```

- [X] T008 [US1] Fix `backend/src/modules/user/user.controller.ts` — replace all 10 occurrences of `req.user!.sub` and `req.user!` with `requireUser(req).sub` / `requireUser(req)`; add `import { requireUser } from '@common/utils/request.util'` at top of file; verify each occurrence: lines 18, 27, 36, 45, 54, 82, 91, 100, 109, 149

- [X] T009 [P] [US1] Fix `backend/src/modules/auth/auth.controller.ts` — replace `req.user!.sub` with `requireUser(req).sub`; add import `{ requireUser } from '@common/utils/request.util'`

- [X] T010 [P] [US1] Fix `backend/src/modules/rbac/rbac.controller.ts` — replace `req.user!.sub` (2 occurrences) with `requireUser(req).sub`; add import `{ requireUser } from '@common/utils/request.util'`

- [X] T011 [P] [US1] Fix `backend/src/modules/notification/notification.controller.ts` — replace `req.user!.sub` (3 occurrences) with `requireUser(req).sub`; add import `{ requireUser } from '@common/utils/request.util'`

**Checkpoint**: US1 complete — auth listener fires, 4 controllers use requireUser(), 2 listener try/catch in place

---

## Phase 4: User Story 2 — Race Condition: Duplicate User Prevention (Priority: P1)

**Goal**: Concurrent duplicate-email registrations return 409 — never 500 — by relying on DB UNIQUE constraint catch instead of pre-flight check

**Independent Test**: `for i in {1..5}; do curl -s POST /auth/register same-email & done; wait` → exactly 1×201, rest 409, zero 500s in logs

### Implementation for User Story 2

- [X] T012 [US2] Fix `backend/src/modules/user/user.service.ts` `adminCreateUser()` — remove the pre-flight `findByEmail` check (lines ~110–112); wrap the `createUser(...)` call in try/catch; catch `Prisma.PrismaClientKnownRequestError` with `code === 'P2002'` and throw `new ConflictException('EMAIL_ALREADY_EXISTS', 'Email already registered')`; add `import { Prisma } from '@prisma/client'` if not present; rethrow all other errors:
  ```typescript
  import { Prisma } from '@prisma/client';
  // Remove: const existing = await userRepo.findByEmail(dto.email);
  // Remove: if (existing) throw new ConflictException(...)
  try {
    const user = await userRepo.createUser({ ... });
    // ... rest of function unchanged
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictException('EMAIL_ALREADY_EXISTS', 'Email already registered');
    }
    throw err;
  }
  ```

- [X] T013 [US2] Fix `backend/src/modules/auth/auth.service.ts` `register()` — same pattern: remove pre-flight `findByEmail` duplicate check; wrap `createUser()` call in try/catch catching `P2002`; add `import { Prisma } from '@prisma/client'` if not present; note: `findByEmail` calls for login/oauth flows must NOT be removed — only the one in `register()` that gates on duplicate

**Checkpoint**: US2 complete — concurrent registration returns 409, never 500

---

## Phase 5: User Story 3 — Cache Coherence: Settings Always Consistent (Priority: P2)

**Goal**: Storage factory reads settings through the same cache layer as all other modules — no split-brain

**Independent Test**: Update storage.provider setting via API → next file upload uses new provider (same value as API response)

### Implementation for User Story 3

- [X] T014 [US3] Verify `backend/src/modules/settings/index.ts` exports `findByKey` — if missing, add `export { findByKey } from './settings.repository'` to the index file

- [X] T015 [US3] Fix `backend/src/modules/storage/storage.factory.ts` — in the `readStorageSetting()` helper function, replace the Prisma fallback with a settings repository call:
  - Add import: `import { findByKey } from '../settings';`
  - Replace:
    ```typescript
    const row = await prisma.setting.findUnique({ where: { key } });
    return row ? String(row.value ?? '') : '';
    ```
  - With:
    ```typescript
    const setting = await findByKey(key);
    return setting ? String(setting.value ?? '') : '';
    ```
  - Remove `import { prisma } from '@common/db/prisma'` from this file if `readStorageSetting` was the only consumer of it (check the full file first)

**Checkpoint**: US3 complete — all settings reads go through one cache layer

---

## Phase 6: User Story 5 — Resilience: Folder Depth Protection (Priority: P3)

**Goal**: A circular reference or abnormally deep folder tree cannot hang the server indefinitely

**Independent Test**: Insert circular folder reference in DB → call folder operation → server returns 422 FOLDER_DEPTH_EXCEEDED within 200ms instead of hanging

### Implementation for User Story 5

- [X] T016 [US5] Fix `backend/src/modules/storage/folder/folder.repository.ts` `getFolderDepth()` — add `const MAX_FOLDER_DEPTH = 50` constant before the function; add loop guard at the top of the `for(;;)` loop body that throws `UnprocessableException('FOLDER_DEPTH_EXCEEDED', 'Folder hierarchy exceeds maximum depth of 50')` when `depth > MAX_FOLDER_DEPTH`; import `UnprocessableException` from `@common/exception` if not already imported:
  ```typescript
  const MAX_FOLDER_DEPTH = 50;

  export async function getFolderDepth(id: string): Promise<number> {
    let depth = 0;
    let lookupId: string = id;
    for (;;) {
      if (depth > MAX_FOLDER_DEPTH) {
        throw new UnprocessableException('FOLDER_DEPTH_EXCEEDED', `Folder hierarchy exceeds maximum depth of ${MAX_FOLDER_DEPTH}`);
      }
      const row = await prisma.folder.findFirst({ ... });
      if (!row || row.parentId === null) break;
      lookupId = row.parentId;
      depth++;
    }
    return depth;
  }
  ```

**Checkpoint**: US5 complete — folder depth queries are bounded

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verify all fixes compile and pass TypeScript, document false positive, update work log

- [X] T017 Run `cd backend && npx tsc --noEmit` — confirm zero TypeScript errors in all 8 modified files (`app.ts`, `server.ts`, `request.util.ts`, `user.controller.ts`, `auth.controller.ts`, `rbac.controller.ts`, `notification.controller.ts`, `user.service.ts`, `auth.service.ts`, `storage.factory.ts`, `folder.repository.ts`)

- [X] T018 [P] Verify M5 false positive — read `backend/src/modules/auth/auth.service.ts` `forgotPassword()` and confirm `if (!user || !user.emailVerified) return;` is present; add comment in spec's research.md noting M5 is already handled (already done in research.md)

- [X] T019 [P] Update `docs/work-log/2026-06.md` — add entry for `006-backend-stability-fixes` describing each fix and the M5 false positive finding

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — read-only verification
- **Phase 2 (Foundational)**: T004 must complete before T005–T011 (controllers need `requireUser`)
- **Phase 3 (US1)**: Depends on T004 (request.util.ts created); T005 independent; T006/T007 independent of T004
- **Phase 4 (US2)**: Independent of all US1 tasks — different files entirely
- **Phase 5 (US3)**: Independent of US1 and US2 — different module
- **Phase 6 (US5)**: Independent of all above — different module
- **Phase 7 (Polish)**: Depends on T005–T016 completion

### Within Each Phase

- T006, T007 (listeners) parallel with T004 (request.util) — different files
- T008 depends on T004 (needs `requireUser`)
- T009, T010, T011 parallel with each other and depend on T004
- T012, T013 are independent of US1 tasks — different services
- T014 must precede T015 (settings index export needed before factory import)

### Parallel Opportunities

```
# US1 listener fixes (no dependency on T004):
T006: auth.listeners.ts
T007: server.ts

# US1 controller fixes (all depend on T004, but parallel with each other):
T008: user.controller.ts
T009: auth.controller.ts
T010: rbac.controller.ts
T011: notification.controller.ts

# US2 + US3 (fully independent of US1):
T012: user.service.ts (US2)
T013: auth.service.ts (US2)
T015: storage.factory.ts (US3, after T014)

# Polish (after all fixes):
T018: verify M5 false positive
T019: work log update
```

---

## Implementation Strategy

### MVP (US1 + US2 only — CRITICAL fixes)

1. Complete Phase 1 (read-only setup)
2. Complete Phase 2 (T004: create request.util.ts)
3. Complete Phase 3 (US1: C1 + C2 + H3 fixes — 7 files)
4. Complete Phase 4 (US2: H1 race condition — 2 files)
5. **STOP and VALIDATE**: `npx tsc --noEmit` + quickstart.md C1/C2/H1 tests
6. **Deploy MVP** — CRITICAL issues resolved

### Full Delivery

7. Complete Phase 5 (US3: H2 cache coherence — 2 files)
8. Complete Phase 6 (US5: M3 folder depth — 1 file)
9. Complete Phase 7 (TypeScript check + work log)

---

## Notes

- No schema migrations, no API contract changes, no frontend changes
- Each phase (US) can be independently deployed
- M5 (forgotPassword emailVerified) is confirmed false positive — `if (!user || !user.emailVerified) return` is at `auth.service.ts:292`
- M1, M2, M4, M6 deferred to separate refactor sprint per research.md R8
- `requireUser()` is the only new shared utility — all other fixes are self-contained within their module
