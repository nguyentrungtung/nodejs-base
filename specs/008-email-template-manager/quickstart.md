# Quickstart & Verification Guide: Email Template Manager

**Branch**: `008-email-template-manager` | **Date**: 2026-07-01

---

## Prerequisites

- Backend running at `http://localhost:3000`
- Admin JWT with `email-template.create`, `email-template.read`, `email-template.update`, `email-template.delete`, `email-template.manage` permissions
- Database migrated: `tbl_email_template_categories`, `tbl_email_templates`, `tbl_email_template_params` exist
- Seeds run: 4 default categories available

---

## Scenario 1 — Category Management

### 1.1 List system categories (no auth required for read if public, else admin)
```http
GET /api/v1/email-template-categories
Authorization: Bearer <admin-token>
```
Expected: 200 with 4 system categories (system, marketing, notification, transactional).

### 1.2 Create a custom category
```http
POST /api/v1/email-template-categories
Authorization: Bearer <admin-token>
Content-Type: application/json

{ "name": "Email Nội Bộ", "description": "Templates for internal HR communications" }
```
Expected: 201 with `{ id, name, slug: "email-noi-bo", isSystem: false }`.

### 1.3 Attempt to delete a system category (should fail)
```http
DELETE /api/v1/email-template-categories/<system-category-id>
Authorization: Bearer <admin-token>
```
Expected: 422 with `{ code: "CANNOT_DELETE_SYSTEM_CATEGORY" }`.

---

## Scenario 2 — Template CRUD

### 2.1 Create a salary notification template
```http
POST /api/v1/email-templates
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "name": "Thông Báo Lương Tháng",
  "categoryId": "<transactional-category-id>",
  "subject": "Thông báo lương tháng {{month}} năm {{year}}",
  "bodyHtml": "<h1>Xin chào {{full_name}},</h1><p>Lương tháng {{month}} của bạn là <strong>{{salary_amount}}</strong>.</p>",
  "layoutType": "container"
}
```
Expected: 201 with auto-detected params: `[month, year, full_name, salary_amount]`.

### 2.2 Get template with params
```http
GET /api/v1/email-templates/<template-id>
Authorization: Bearer <admin-token>
```
Expected: 200 with `params` array containing 4 entries, each with `paramKey`, `label`, `description`, `exampleValue`.

### 2.3 Update param metadata
```http
PATCH /api/v1/email-templates/<template-id>
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "params": [
    { "paramKey": "full_name", "label": "Họ và tên", "exampleValue": "Nguyễn Văn A" },
    { "paramKey": "salary_amount", "label": "Số tiền lương", "exampleValue": "15,000,000 VNĐ" },
    { "paramKey": "month", "label": "Tháng", "exampleValue": "6" },
    { "paramKey": "year", "label": "Năm", "exampleValue": "2026" }
  ]
}
```
Expected: 200 with updated params.

### 2.4 Duplicate name rejection
```http
POST /api/v1/email-templates
Authorization: Bearer <admin-token>
Content-Type: application/json

{ "name": "Thông Báo Lương Tháng", "categoryId": "...", "subject": "X", "bodyHtml": "<p>Y</p>", "layoutType": "container" }
```
Expected: 409 Conflict, `{ code: "EMAIL_TEMPLATE_NAME_EXISTS" }`.

### 2.5 Search and filter
```http
GET /api/v1/email-templates?search=lương&categoryId=<transactional-id>&page=1&size=10
Authorization: Bearer <admin-token>
```
Expected: 200 with paginated results matching the search term.

### 2.6 Soft delete
```http
DELETE /api/v1/email-templates/<template-id>
Authorization: Bearer <admin-token>
```
Expected: 204. Subsequent GET returns 404. Template still in DB with `deleted_at` set.

---

## Scenario 3 — Template Preview

### 3.1 Preview with all params supplied
```http
POST /api/v1/email-templates/<template-id>/preview
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "params": {
    "full_name": "Nguyễn Văn A",
    "month": "6",
    "year": "2026",
    "salary_amount": "15,000,000 VNĐ"
  }
}
```
Expected: 200 with `{ renderedHtml: "<h1>Xin chào Nguyễn Văn A,</h1>..." }` — zero `{{...}}` tokens remaining.

### 3.2 Preview with missing param
```http
POST /api/v1/email-templates/<template-id>/preview
Authorization: Bearer <admin-token>
Content-Type: application/json

{ "params": { "full_name": "Test", "month": "6", "year": "2026" } }
```
Expected: 200 with `{ renderedHtml: "...", warnings: ["param 'salary_amount' not supplied — rendered as empty string"] }`.

---

## Scenario 4 — Permission Enforcement

### 4.1 User without any email-template permission
```http
GET /api/v1/email-templates
Authorization: Bearer <regular-user-token>
```
Expected: 403 Forbidden.

### 4.2 User with only `email-template.read`
```http
DELETE /api/v1/email-templates/<template-id>
Authorization: Bearer <read-only-user-token>
```
Expected: 403 Forbidden.

---

## Scenario 5 — Toggle Active Status

### 5.1 Deactivate a template
```http
PATCH /api/v1/email-templates/<template-id>/toggle-active
Authorization: Bearer <admin-token>
Content-Type: application/json

{ "isActive": false }
```
Expected: 200 with `{ isActive: false }`.

### 5.2 List only active templates (default behaviour)
```http
GET /api/v1/email-templates
Authorization: Bearer <admin-token>
```
Expected: deactivated template NOT in results.

```http
GET /api/v1/email-templates?includeInactive=true
Authorization: Bearer <admin-token>
```
Expected: deactivated template IS in results with `isActive: false`.

---

## Frontend Verification Checklist

- [ ] Template list page loads with search bar, category filter, and pagination
- [ ] Create template form opens TipTap editor; typing `{{full_name}}` shows a highlighted chip
- [ ] Image can be inserted via URL (paste link in dialog) and via base64 (drag-and-drop or paste from clipboard)
- [ ] Layout switcher (full / container) updates the preview wrapper width immediately
- [ ] Responsive preview: mobile (375px), tablet (768px), desktop (1280px) preview buttons work
- [ ] Param table auto-updates as user edits the subject or body (debounced 500ms)
- [ ] Preview panel shows rendered HTML in sandboxed iframe with all params replaced
- [ ] Warning badge shown when a param has no example value
- [ ] Admin without `email-template.manage` cannot see category management UI
