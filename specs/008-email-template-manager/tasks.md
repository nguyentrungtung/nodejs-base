# Tasks: Email Template Manager

**Input**: Design documents from `specs/008-email-template-manager/`

**Prerequisites**: plan.md ✅ spec.md ✅ research.md ✅ data-model.md ✅ contracts/ ✅ quickstart.md ✅

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no inter-dependencies at that point)
- **[Story]**: Maps to user story (US1, US2, US3)

---

## Phase 1: Setup (Scaffold + Infrastructure)

**Purpose**: Scaffold modules, create migration, seed categories and permissions. Must complete before any business logic.

- [X] T001 Run scaffold for email-template module: `cd backend && ./scripts/scaffold/module.sh email-template` (creates controller/service/repository/routes/schema/events/types/index stubs)
- [X] T002 Run scaffold for email-template-category module: `cd backend && ./scripts/scaffold/module.sh email-template-category`
- [X] T003 Run migration scaffold: `cd backend && ./scripts/scaffold/migration.sh add_email_template_module`
- [X] T004 Run seeder scaffold: `cd backend && ./scripts/scaffold/seeder.sh 06_email_template_categories`
- [X] T005 Add 3 Prisma models (`EmailTemplateCategory`, `EmailTemplate`, `EmailTemplateParam`) to `backend/prisma/schema.prisma` per data-model.md
- [X] T006 Apply migration: `npx prisma migrate dev --name add_email_template_module` inside `backend/`
- [X] T007 Seed 4 system categories in `backend/prisma/seeds/08_email_template_categories.ts` (system, marketing, notification, transactional; use upsert on slug)
- [X] T008 Add 5 permission seeds (`email-template.create/read/update/delete/manage`) to `backend/prisma/seeds/08_email_template_categories.ts` (append after category seed, same file)
- [X] T009 Register category and template routes in `backend/src/app.ts` (import route files, mount at `/api/v1/email-template-categories` and `/api/v1/email-templates`)
- [X] T010 Add 3 domain events to `backend/src/common/events/domain-events.ts`: `'email-template.created'`, `'email-template.updated'`, `'email-template.deleted'` with payload `{ templateId: string; slug: string }`

**Checkpoint**: Migration applied, tables exist, routes mounted (return 404/500 until controllers wired), permissions in DB.

---

## Phase 2: Foundational (Category Module + Shared Types)

**Purpose**: Complete the category sub-module (templates depend on it) and define shared domain types used by all subsequent phases.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T011 Define domain types in `backend/src/modules/email-template-category/email-template-category.types.ts`: `EmailTemplateCategory`, `CreateCategoryDto`, `UpdateCategoryDto`, `CategorySummary`
- [X] T012 Define Zod schemas in `backend/src/modules/email-template-category/email-template-category.schema.ts`: `createCategorySchema` (name 2–100 chars, optional description), `updateCategorySchema`
- [X] T013 Implement `backend/src/modules/email-template-category/email-template-category.repository.ts`: `findAll()`, `findById(id)`, `findBySlug(slug)`, `create(dto)`, `update(id, dto)`, `softDelete(id)` — use Prisma, return domain types
- [X] T014 Implement `backend/src/modules/email-template-category/email-template-category.service.ts`: `listCategories()`, `createCategory(dto)` (auto-generate slug via `toSlug()`, check name uniqueness → 409), `updateCategory(id, dto)`, `deleteCategory(id)` (reject system categories → 422, reject if templates assigned → 422)
- [X] T015 Implement `backend/src/modules/email-template-category/email-template-category.controller.ts`: thin HTTP layer calling service; `list`, `create`, `update`, `delete` methods
- [X] T016 Implement `backend/src/modules/email-template-category/email-template-category.routes.ts`: `GET /` (requireAuth + email-template.read), `POST /` (requirePermission('email-template.manage')), `PUT /:id` (requirePermission('email-template.manage')), `DELETE /:id` (requirePermission('email-template.manage'))
- [X] T017 Export public API in `backend/src/modules/email-template-category/index.ts`: export `listCategories`, `findCategoryById` (for template service to validate categoryId)
- [X] T018 [P] Define domain types in `backend/src/modules/email-template/email-template.types.ts`: `EmailTemplate`, `EmailTemplateSummary`, `EmailTemplateDetail`, `EmailTemplateParam`, `CreateEmailTemplateDto`, `UpdateEmailTemplateDto`, `PreviewRequestDto`, `PreviewResultDto`
- [X] T019 [P] Define Zod schemas in `backend/src/modules/email-template/email-template.schema.ts`: `createEmailTemplateSchema` (name 2–200, categoryId uuid, subject 1–500, bodyHtml 1–512000, layoutType enum('full','container'), optional params array), `updateEmailTemplateSchema` (all fields optional), `previewRequestSchema` (params: Record<string, string>), `toggleActiveSchema` ({ isActive: boolean })

**Checkpoint**: Category API fully functional (GET/POST/PUT/DELETE `/api/v1/email-template-categories`). Verify with quickstart Scenario 1. Template types and schemas ready.

---

## Phase 3: User Story 1 — Template CRUD Management (Priority: P1) 🎯 MVP

**Goal**: Admins can create, list, search, filter, edit, delete, and toggle email templates via both API and UI. Basic param auto-detection runs on save but no metadata editing yet.

**Independent Test**: Create a template with `{{full_name}}` and `{{amount}}` in body, verify it appears in list, filter by category, edit the subject, verify param list auto-updates, soft-delete and verify 404.

### Backend — Template Repository, Service, Controller, Routes

- [X] T020 [US1] Implement `backend/src/modules/email-template/email-template.repository.ts`: `create(dto, actorId)`, `findById(id)`, `findAll(query: { search?, categoryId?, isActive?, includeInactive?, page, size })`, `update(id, dto, actorId)`, `softDelete(id)`, `toggleActive(id, isActive)`, `syncParams(templateId, paramKeys: string[])` (upsert detected params, delete stale ones, preserve existing label/description/exampleValue)
- [X] T021 [US1] Implement param detection helper in `backend/src/modules/email-template/email-template.service.ts`: `detectParams(subject, bodyHtml): string[]` — applies regex `/\{\{([a-z][a-z0-9_]*)\}\}/g` on combined string, returns de-duplicated keys
- [X] T022 [US1] Implement `createEmailTemplate(dto, actorId)` in `backend/src/modules/email-template/email-template.service.ts`: validate name uniqueness (→ 409), validate categoryId exists (call `findCategoryById` from category barrel), auto-slug via `toSlug()`, save template, sync params, emit `email-template.created` event (AFTER DB write)
- [X] T023 [US1] Implement `listEmailTemplates(query)` in `backend/src/modules/email-template/email-template.service.ts`: delegates to repository with pagination; excludes soft-deleted and inactive by default
- [X] T024 [US1] Implement `getEmailTemplateById(id)` in `backend/src/modules/email-template/email-template.service.ts`: throws `NotFoundException` if not found or soft-deleted
- [X] T025 [US1] Implement `updateEmailTemplate(id, dto, actorId)` in `backend/src/modules/email-template/email-template.service.ts`: check name uniqueness on change (→ 409), re-detect params from new body, sync params (preserve existing metadata for retained keys, remove stale), emit `email-template.updated` event
- [X] T026 [US1] Implement `deleteEmailTemplate(id)` in `backend/src/modules/email-template/email-template.service.ts`: throws 404 if not found, sets deletedAt, emits `email-template.deleted` event
- [X] T027 [US1] Implement `toggleEmailTemplateActive(id, isActive)` in `backend/src/modules/email-template/email-template.service.ts`
- [X] T028 [US1] Implement `backend/src/modules/email-template/email-template.controller.ts`: `list`, `create`, `getById`, `update`, `delete`, `toggleActive` methods — each: validate body with Zod, call service, return formatted response
- [X] T029 [US1] Implement `backend/src/modules/email-template/email-template.routes.ts`: `GET /` (email-template.read), `POST /` (email-template.create), `GET /:id` (email-template.read), `PUT /:id` (email-template.update), `DELETE /:id` (email-template.delete), `PATCH /:id/toggle-active` (email-template.update) — all guarded by `requireAuth` + `requirePermission`
- [X] T030 [US1] Export public barrel in `backend/src/modules/email-template/index.ts`: export `getEmailTemplateById`, `renderEmailTemplate` (for mail module use in later sprints); no repository exports

### Frontend — Entity Types, API, List Page

- [ ] T031 [P] [US1] Define frontend entity types in `frontend/src/entities/email-template/types.ts`: `EmailTemplateSummary`, `EmailTemplateDetail`, `TemplateParam`, `EmailTemplateCategory`, `PaginatedTemplateList`
- [X] T032 [P] [US1] Create `frontend/src/features/email-template-category/api/email-template-category.api.ts`: `listCategories()`, `createCategory(dto)`, `updateCategory(id, dto)`, `deleteCategory(id)` — typed Axios calls
- [X] T033 [P] [US1] Create `frontend/src/features/email-template/api/email-template.api.ts`: `listTemplates(query)`, `getTemplate(id)`, `createTemplate(dto)`, `updateTemplate(id, dto)`, `deleteTemplate(id)`, `toggleActive(id, isActive)`, `previewTemplate(id, params)` — typed Axios calls
- [X] T034 [P] [US1] Create TanStack Query hooks in `frontend/src/features/email-template-category/model/use-email-template-categories.ts`: `useEmailTemplateCategories()`, `useCreateCategory()`, `useUpdateCategory()`, `useDeleteCategory()`
- [X] T035 [P] [US1] Create TanStack Query hooks in `frontend/src/features/email-template/model/use-email-templates.ts`: `useEmailTemplates(query)`, `useEmailTemplate(id)`, `useCreateEmailTemplate()`, `useUpdateEmailTemplate()`, `useDeleteEmailTemplate()`, `useToggleEmailTemplateActive()`
- [X] T036 [US1] Build `frontend/src/features/email-template-category/ui/CategoryFormModal.tsx`: modal with name + description fields, React Hook Form + Zod validation, create/edit modes
- [X] T037 [US1] Build `frontend/src/features/email-template-category/ui/CategoryListPage.tsx`: table of categories, "Add Category" button (Can permission='email-template.manage'), edit + delete row actions (system category delete disabled), ConfirmDialog for delete
- [X] T038 [US1] Build `frontend/src/features/email-template/ui/EmailTemplateListPage.tsx`: search bar, category filter dropdown, active/inactive toggle filter, paginated table (name, category badge, layout type, param count, active status, created date), row actions (edit → navigate, delete with ConfirmDialog, toggle active); "New Template" button (Can permission='email-template.create')
- [X] T039 [US1] Build `frontend/src/features/email-template/ui/CategoryBadge.tsx`: colored chip showing category name (system=gray, marketing=purple, notification=blue, transactional=green, custom=teal)
- [X] T040 [US1] Add routes to `frontend/src/app/router.tsx`: `/admin/email-templates` → `EmailTemplateListPage`, `/admin/email-template-categories` → `CategoryListPage`, `/admin/email-templates/new` → `EmailTemplateFormPage` (placeholder for Phase 4), `/admin/email-templates/:id/edit` → `EmailTemplateFormPage`
- [X] T041 [US1] Add "Email Templates" and "Template Categories" nav links to `frontend/src/widgets/Sidebar.tsx` — guarded by `hasPermission('email-template.read')`

**Checkpoint**: Full CRUD works via API and UI. Template list, create (plain textarea for body), edit, delete, toggle-active all functional. Run quickstart Scenario 2.

---

## Phase 4: User Story 2 — Dynamic Parameter Placeholders (Priority: P2)

**Goal**: The template editor uses TipTap WYSIWYG with `{{param}}` visual chips. Detected parameters are auto-synced and displayed in an editable table where admins can set labels, descriptions, and example values.

**Independent Test**: Open create form, type `{{salary_amount}}` in body, confirm it renders as a teal chip. Save the template, navigate to edit, confirm param table shows `salary_amount` with editable label/description/example. Update label to "Số tiền" and save; verify label persists.

### Backend — Param Metadata Update

- [ ] T042 [US2] Extend `updateEmailTemplate` in `backend/src/modules/email-template/email-template.service.ts` to accept optional `params` array in DTO: when provided, upsert param metadata (label, description, exampleValue, sortOrder) for each key that exists in the auto-detected set; ignore extra keys from client
- [ ] T043 [US2] Add `PATCH /email-templates/:id/params` endpoint (or include in `PUT /:id` — keep it in the existing PUT handler) to `backend/src/modules/email-template/email-template.routes.ts` that accepts `{ params: UpdateParamDto[] }` and saves metadata

### Frontend — TipTap Editor + Param Table

- [ ] T044 [US2] Install TipTap packages: `@tiptap/react @tiptap/starter-kit @tiptap/extension-image @tiptap/extension-link @tiptap/extension-underline @tiptap/extension-text-style @tiptap/extension-color @tiptap/extension-placeholder` in `frontend/` (add to package.json)
- [ ] T045 [US2] Build TipTap custom variable node in `frontend/src/features/email-template/ui/VariableChip.tsx`: inline atom node, parses `{{param_name}}` in HTML, renders as teal chip with `{{key}}` label; serializes back to `{{param_name}}` in `getHTML()` output (see plan.md Pattern 4)
- [ ] T046 [US2] Build `frontend/src/features/email-template/ui/TipTapEditor.tsx`: wrapper around `useEditor` with StarterKit + Image + Link + Underline + TextStyle + Color + Placeholder + custom VariableNode; include a toolbar (bold, italic, underline, link, image-URL-dialog, insert-param button); expose `value: string` + `onChange: (html: string) => void` interface to integrate with React Hook Form `Controller`
- [ ] T047 [US2] Build `frontend/src/features/email-template/model/use-param-detector.ts`: hook that accepts the current `subject` (string) and `bodyHtml` (string), applies `/\{\{([a-z][a-z0-9_]*)\}\}/g` regex with 500ms debounce, returns `string[]` of unique param keys
- [ ] T048 [US2] Build `frontend/src/features/email-template/ui/LayoutSelector.tsx`: radio-group (shadcn/ui RadioGroup) with two options — "Full Width" and "Container (600px)"; controlled via `value: 'full' | 'container'` + `onChange` props
- [ ] T049 [US2] Build `frontend/src/features/email-template/ui/ParamTable.tsx`: table of detected params; each row shows paramKey (read-only), label input, description input, example value input; order by sortOrder; connect to React Hook Form field array (`params: UpdateParamDto[]`)
- [ ] T050 [US2] Build `frontend/src/features/email-template/ui/EmailTemplateFormPage.tsx`: full create/edit form with React Hook Form + Zod; fields: name (text), categoryId (Select using `useEmailTemplateCategories`), subject (text with `{{param}}` hint), body (TipTapEditor), layoutType (LayoutSelector), ParamTable auto-populated via `useParamDetector`; on submit calls `useCreateEmailTemplate` or `useUpdateEmailTemplate`; navigate to list on success

**Checkpoint**: TipTap editor works with variable chips. Param table auto-populates from body. Labels/examples saved and shown on reload. Run quickstart Scenario 2 (T023 step).

---

## Phase 5: User Story 3 — Template Preview with Test Data (Priority: P3)

**Goal**: Admins can fill in test values for each detected param and see the rendered HTML in a sandboxed iframe, with responsive width toggle and warnings for missing params.

**Independent Test**: Open any template with params, click Preview, fill in test values, verify rendered HTML replaces all `{{...}}` tokens, switch to mobile width (375px) and verify layout adapts, clear one value and verify warning appears.

### Backend — Preview Endpoint

- [X] T051 [US3] Implement `renderPreview(template, params)` in `backend/src/modules/email-template/email-template.service.ts`: DOMPurify sanitize bodyHtml, substitute all `{{key}}` with provided values (empty string if missing), collect warnings for missing keys, wrap in layout div for `container` type (see plan.md Pattern 2)
- [X] T052 [US3] Add `POST /email-templates/:id/preview` to `backend/src/modules/email-template/email-template.routes.ts`: `requireAuth` + `requirePermission('email-template.read')`, validate body with `previewRequestSchema`, call `renderPreview`, return `{ renderedSubject, renderedHtml, layoutType, warnings }`
- [X] T053 [US3] Add `previewTemplate(id, params)` to `backend/src/modules/email-template/email-template.controller.ts`

### Frontend — Preview Panel

- [X] T054 [US3] Implement `frontend/src/features/email-template/model/use-template-preview.ts`: hook that accepts template detail + test param values map; client-side substitution (replaces `{{key}}` with value, warns on missing keys), applies layout wrapper HTML; returns `{ renderedHtml, renderedSubject, warnings }`
- [X] T055 [US3] Build `frontend/src/features/email-template/ui/EmailTemplatePreviewPanel.tsx`: two-column panel (left: param input form, right: iframe preview); iframe uses `srcdoc` attribute with `sandbox="allow-same-origin"`; responsive toggle buttons (mobile 375px, tablet 768px, desktop 1280px) set iframe `width` style; warning badges for missing params; live update (no button needed — substitution is instant)
- [X] T056 [US3] Add "Preview" tab/panel to `frontend/src/features/email-template/ui/EmailTemplateFormPage.tsx`: tab switcher between "Edit" and "Preview" modes; Preview tab renders `EmailTemplatePreviewPanel` with current form values passed as test data defaults (pre-populates with exampleValue from param table)
- [X] T057 [US3] Add server-side preview call option to `EmailTemplatePreviewPanel.tsx`: "Send Test Email" button (visible only if user has `email-template.read`) calls `previewTemplate(id, params)` API and shows a toast "Rendered HTML ready" (actual email sending is out of scope; button triggers future mail module integration)

**Checkpoint**: Preview panel shows rendered HTML with zero `{{...}}` tokens. Width toggle works. Missing param warning shown. Run quickstart Scenario 3.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Tests, CHANGELOG, final verification.

- [X] T058 [P] Write backend unit tests in `backend/tests/unit/email-template.service.test.ts`: `detectParams` (single, multiple, dedup, none, invalid), `renderPreview` (all params, missing, XSS attempt, layout wrapper), `createEmailTemplate` (success, duplicate name 409, invalid categoryId 404), `deleteEmailTemplate` (success, not found 404), `toggleActive`
- [X] T059 [P] Write backend integration tests in `backend/tests/integration/email-template.routes.test.ts`: `GET /email-templates` (200, 403 no auth, paginated, filtered), `POST /email-templates` (201 with params, 409 duplicate, 400 invalid layout), `GET /email-templates/:id` (200, 404), `PUT /:id` (200, param re-sync), `DELETE /:id` (204, then 404), `POST /:id/preview` (200 rendered, warnings), `PATCH /:id/toggle-active`
- [X] T060 [P] Write backend integration tests for categories in `backend/tests/integration/email-template-category.routes.test.ts`: `GET /` (200 with 4 system categories), `POST /` (201, 409 duplicate), `DELETE /<system-id>` (422), `DELETE /<custom-id>` (204)
- [X] T061 Run full test suite: `cd backend && npm test` — 203/203 tests passing
- [X] T062 [P] Add entry to `docs/CHANGELOG.md` under "Unreleased": `- [feat] (email-template) Add Email Template Manager with TipTap editor, dynamic params, and preview (#008)`
- [ ] T063 Run quickstart.md verification scenarios (all 5 scenarios) and confirm all pass
- [X] T064 Add work-log entry to `docs/work-log/2026-07.md` per P22 Phase 6 format

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately. T005 depends on T003 completion (schema before migrate). T006 depends on T005 (migration before seed).
- **Phase 2 (Foundational)**: Depends on Phase 1. T013 depends on T011+T012. T014 depends on T013. T015 depends on T014. T016 depends on T011 (Prisma types available after T005). T018 and T019 can run in parallel after T016+T017.
- **Phase 3 (US1)**: Depends on Phase 2. T020 depends on T018+T019. T022 depends on T021. T028 depends on T022–T027. T031–T035 can run in parallel. T036–T041 sequential within FE.
- **Phase 4 (US2)**: Depends on Phase 3. T044 is independent. T045–T046 depend on T044. T047–T050 depend on T045+T046.
- **Phase 5 (US3)**: Depends on Phase 3 (backend template detail endpoint) + Phase 4 (param table for test values). T051 before T052–T053. T054 before T055–T057.
- **Phase 6 (Polish)**: Depends on Phases 3+4+5 complete.

### User Story Dependencies

- **US1 (P1)**: Can start after Phase 2 completes — no other story dependency
- **US2 (P2)**: Can start after US1 backend routes exist (needs template CRUD API); FE part needs TipTap installed (T044 first)
- **US3 (P3)**: Can start after US1 (needs `getEmailTemplateById`) and after US2 FE (param table drives preview test-data inputs)

### Parallel Opportunities

- T011–T012 (category types + schemas) in parallel
- T018–T019 (template types + schemas) in parallel
- T031–T035 (FE entity types + API + hooks) all in parallel
- T044 (TipTap install) can run parallel to T042–T043
- T058–T060 (unit + integration + category tests) all in parallel

---

## Parallel Execution Example: Phase 3 (US1 Frontend)

```
After T030 completes:

Parallel batch:
  T031 — Create entity types (entities/email-template/types.ts)
  T032 — Create category API (features/email-template-category/api/)
  T033 — Create template API (features/email-template/api/)
  T034 — Create category hooks (features/email-template-category/model/)
  T035 — Create template hooks (features/email-template/model/)

Then sequential:
  T036 → T037 → T038 → T039 → T040 → T041
```

---

## Implementation Strategy

### MVP First (User Story 1 Only — ~40 tasks)

1. Complete Phase 1: Setup (T001–T010)
2. Complete Phase 2: Foundational (T011–T019)
3. Complete Phase 3: US1 (T020–T041)
4. **STOP and VALIDATE**: Run quickstart Scenario 1 + 2 (category + template CRUD). Confirm list/create/edit/delete all work.
5. Demo: Working template list with search, filter, create, edit, soft-delete.

### Incremental Delivery

1. Setup + Foundational → Category API + template tables ready
2. US1 (T020–T041) → Full CRUD with basic param detection, FE list + (basic form)
3. US2 (T042–T050) → TipTap editor + param metadata management → rich editing experience
4. US3 (T051–T057) → Preview panel → quality gate before sending
5. Polish (T058–T064) → tests + docs

---

## Notes

- `[P]` tasks touch different files and have no blocking inter-dependencies at that point in execution
- `[US1]/[US2]/[US3]` label maps task to user story for traceability
- DOMPurify sanitization runs on BOTH save (T022/T025) AND preview (T051) — two layers of defence
- TipTap `getHTML()` output is the canonical stored format; the custom VariableNode serializes `{{key}}` back into raw HTML
- Do NOT hard-code `'ADMIN'` role in any permission check — always use `requirePermission('email-template.xxx')`
- Emit domain events AFTER `await` on DB operations — never inside Prisma `$transaction` block
- Preview iframe must use `sandbox="allow-same-origin"` — no `allow-scripts`
