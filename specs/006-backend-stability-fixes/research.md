# Research: Backend Stability Fixes

**Feature**: `006-backend-stability-fixes`
**Date**: 2026-06-26

---

## R1 — C1: Listener Registration Pattern

**Decision**: Add `registerAuthListeners()` to `src/app.ts` inside the existing listener registration block (lines 132–148), using the same lazy `require()` pattern already used for `registerUserListeners` and `registerNotificationListeners`.

**Rationale**: The pattern is already established in app.ts. `registerAuthListeners` is defined but simply never wired — a one-line omission. Adding it in the same block keeps startup order explicit and consistent.

**Alternatives considered**:
- Auto-discovery of listener files — over-engineering for 3 listeners; adds magic that obscures registration order
- Re-architecture to DI container — out of scope; P6 (singleton pattern) is sufficient

---

## R2 — C2: Type-Safe Authenticated Request

**Decision**: Create a helper function `requireUser(req: Request): JwtPayload` in `src/common/utils/request.util.ts`. It reads `req.user`, throws `UnauthorizedException('MISSING_AUTH')` if undefined, otherwise returns the typed payload. Controllers call `requireUser(req)` instead of `req.user!`.

**Rationale**:
- Express type is already `req.user?: JwtPayload` (optional). Non-null `!` just silences the compiler.
- A helper centralizes the "must be authenticated" guard with a proper 401 response path.
- No changes to auth middleware or route files needed.
- Alternative: narrowing the type with `as AuthenticatedRequest` interface — cleaner but requires touching every controller method signature.

**Chosen over**: Type augmentation with `AuthenticatedRequest extends Request { user: JwtPayload }` — that approach requires refactoring all controller signatures, which is a larger blast radius than a utility function.

---

## R3 — H1: Race Condition Fix Pattern

**Decision**: Remove the pre-flight `findByEmail` check in `user.service.ts adminCreateUser`. Instead, attempt `createUser` and catch Prisma error code `P2002` (unique constraint violation), converting it to a `ConflictException`.

Also apply same pattern to `register()` in `auth.service.ts` which has identical check-then-act.

**Rationale**: The DB `UNIQUE` constraint is the authoritative guard. A pre-flight check always has a race window. Catching `P2002` is atomic by nature — no window.

**Prisma P2002 structure**:
```typescript
import { Prisma } from '@prisma/client';
if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
  throw new ConflictException('EMAIL_ALREADY_EXISTS');
}
```

---

## R4 — H2: Settings Cache in Storage Factory

**Decision**: In `storage.factory.ts`, replace the `readStorageSetting` helper's Prisma fallback with `findByKey` from `settings.repository`. This means importing `{ findByKey }` from the settings module public export.

**Rationale**: The storage factory already does Redis cache lookup correctly. The only gap is the cache-miss fallback calling `prisma.setting.findUnique()` directly, bypassing `settings.repository`'s invalidation logic. Replacing that one line with `findByKey(key)` makes both paths go through the same repository.

**Cross-module boundary check (P2/P7)**: Importing `findByKey` from `settings/index.ts` is acceptable per P7 cơ chế 1 (public export sync call). Settings is a foundational module; storage legitimately depends on it for configuration.

---

## R5 — H3: Event Listener Error Isolation

**Decision**: Wrap all event listener callbacks in try/catch that logs with `logger.error()` and never rethrows. Apply to:
1. `auth.listeners.ts` — `email.verified` handler
2. `server.ts` — `setting.updated` OAuth reload handler

**Pattern**:
```typescript
eventBus.on('email.verified', async (payload) => {
  try {
    await jobDispatcher.enqueue(...);
  } catch (err) {
    logger.error({ err, payload }, 'Failed to enqueue welcome email');
  }
});
```

**Rationale**: Event listeners are fire-and-forget side effects. An unhandled rejection in a listener should never crash the main process. `logger.error()` ensures observability without propagation.

---

## R6 — M3: Folder Depth Guard

**Decision**: Add `MAX_FOLDER_DEPTH = 50` constant to `folder.repository.ts`. In `getFolderDepth()`, increment counter and throw `UnprocessableException('FOLDER_DEPTH_EXCEEDED')` if exceeded.

**Rationale**: 50 levels is far beyond any legitimate use case. The infinite loop risk exists because there is no loop guard at all. Adding a simple counter cap is the minimum safe fix.

---

## R7 — M5: forgotPassword emailVerified (FALSE POSITIVE)

**Finding**: After reading actual code, `auth.service.ts forgotPassword()` already has:
```typescript
if (!user || !user.emailVerified) return;
```
This check is already implemented and correct. **M5 is a false positive from the audit.** No fix needed.

---

## R8 — Deferred Issues (not in this spec)

| Issue | Reason Deferred |
|-------|----------------|
| M1 — lazy require inconsistency | Requires refactoring circular deps — separate arch spike needed |
| M2 — audit log silent swallow | Current `logger.error()` is sufficient; escalation strategy is a separate decision |
| M4 — stale oldValue in concurrent settings | Very low probability; fix requires Prisma transaction which changes upsert semantics |
| M6 — `any` types | Cosmetic TypeScript hardening — not a runtime risk |
