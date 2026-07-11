# Feature Specification: Email Template Manager

**Feature Branch**: `008-email-template-manager`

**Created**: 2026-07-01

**Status**: Draft

**Input**: User description: "tôi muốn thiết kế tính năng email template, có quản lý các mẫu template mail. trong nội dụng mail template có thể replace như full name, params động, ví dụ như template báo về lương, báo giá, báo reset mk mặc định, các template marketing chẳng hạn. có giao diện quản lý các nội dụng template đó. các params có thể thay đổi dùng qua ký tự như {{}} ..etc ..."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Template Management CRUD (Priority: P1)

An administrator creates, views, edits, and deletes email templates through a management interface. Each template has a name, subject line, body content with dynamic placeholders, a category (e.g., salary, quotation, password-reset, marketing), and a defined list of expected parameters.

**Why this priority**: Without the ability to create and manage templates, no other functionality is possible. This is the foundational story.

**Independent Test**: Can be fully tested by creating a new template named "Salary Notification" with subject "Tháng {{month}} - Thông báo lương", body containing `{{full_name}}` and `{{salary_amount}}`, verifying it appears in the list, editing the subject, and then deleting it. Delivers a working CRUD interface with no dependencies on sending.

**Acceptance Scenarios**:

1. **Given** an admin is on the template list page, **When** they click "Create Template", **Then** a form opens with fields for name, category, subject, body, and parameter definitions.
2. **Given** a template form is filled with valid data including `{{full_name}}` in the body, **When** the admin submits, **Then** the template is saved and appears in the list with its name, category, and parameter count.
3. **Given** an existing template in the list, **When** the admin clicks "Edit", **Then** all existing values are pre-filled and can be modified and saved.
4. **Given** an existing template, **When** the admin clicks "Delete" and confirms, **Then** the template is permanently removed from the list.
5. **Given** the template list, **When** the admin filters by category "marketing", **Then** only marketing templates are shown.
6. **Given** the template list, **When** the admin types a keyword in the search box, **Then** only templates whose name or subject match appear.

---

### User Story 2 - Dynamic Parameter Placeholders (Priority: P2)

A template author defines dynamic parameters using `{{param_name}}` syntax within the subject and body of a template. They can document each parameter with a name, description, and example value so future users know what data to supply when rendering the template.

**Why this priority**: Parameter substitution is the core value proposition of this feature. Without it, templates are just static text and offer no advantage over plain emails.

**Independent Test**: Can be fully tested by creating a template with `{{full_name}}`, `{{reset_link}}` in the body, defining both parameters in the parameter list with descriptions, then verifying the parameter list is displayed correctly in the template detail view.

**Acceptance Scenarios**:

1. **Given** a template body contains `{{full_name}}` and `{{amount}}`, **When** the template is saved, **Then** the system automatically detects and lists these two parameters with their placeholder keys.
2. **Given** detected parameters, **When** the admin provides a description and example value for each, **Then** those descriptions are saved and displayed in the template detail view.
3. **Given** a template with parameters `{{full_name}}` and `{{company_name}}`, **When** viewing the parameter list, **Then** each entry shows the placeholder key, description, and example value.
4. **Given** a parameter defined with key `full_name`, **When** it is removed from the body text, **Then** the system flags or removes it from the parameter list on next save.

---

### User Story 3 - Template Preview with Test Data (Priority: P3)

A content manager previews how a template will look when rendered with real values before it is sent. They fill in sample values for each parameter and see the rendered output with all `{{param}}` placeholders replaced by the provided test values.

**Why this priority**: Previewing prevents costly mistakes — sending an email with unreplaced `{{full_name}}` tokens or broken layout to real recipients.

**Independent Test**: Can be fully tested by opening a template that contains `{{full_name}}` and `{{amount}}`, entering "Nguyễn Văn A" and "15,000,000 VNĐ" as test values, and verifying the preview renders the full name and amount correctly without any remaining `{{...}}` tokens.

**Acceptance Scenarios**:

1. **Given** a template with parameters `{{full_name}}` and `{{month}}`, **When** the admin clicks "Preview" and supplies test values for each, **Then** a rendered view appears with all placeholders replaced by the test values.
2. **Given** a preview with test values entered, **When** one parameter field is left blank, **Then** the preview shows that placeholder as empty (not as the raw `{{param}}` token) and displays a warning.
3. **Given** a rendered preview, **When** the admin edits a test value, **Then** the preview updates immediately without a full page reload.
4. **Given** a preview with all parameters filled, **When** the admin clicks "Send Test Email" (optional action), **Then** the rendered email is sent to the admin's own email address for visual QA.

---

### Edge Cases

- What happens when a template body contains a malformed placeholder like `{{first name}}` (with space) or `{name}`? → System treats it as plain text, not a parameter; only `{{snake_case_key}}` patterns are recognized.
- What happens when the same placeholder appears multiple times in a template (e.g., `{{full_name}}` in both subject and body)? → It is counted as one parameter and replaced everywhere.
- What happens when a user sends test data with an XSS payload in a preview parameter? → Values are HTML-escaped in the preview output; the system never executes injected scripts.
- What happens when a template name already exists? → The system rejects the save with a clear duplicate-name error.
- What happens when a template is deleted while in use by another process? → The template is soft-deleted (marked inactive) rather than immediately removed from the database, preserving historical records.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow administrators to create email templates with name, category, subject, and body (HTML and/or plain text).
- **FR-002**: System MUST support dynamic parameter placeholders using `{{param_name}}` syntax in both subject and body fields.
- **FR-003**: System MUST automatically detect all `{{param_name}}` tokens present in a template's subject and body and present them as a parameter list.
- **FR-004**: Administrators MUST be able to assign a description and example value to each detected parameter.
- **FR-005**: System MUST allow administrators to categorize templates (e.g., salary, quotation, password-reset, marketing, general).
- **FR-006**: System MUST provide a list view of all templates with search by name/subject and filter by category.
- **FR-007**: System MUST allow administrators to edit any existing template field including name, subject, body, category, and parameter metadata.
- **FR-008**: System MUST allow administrators to delete templates, with a confirmation step before permanent removal.
- **FR-009**: System MUST provide a live preview that renders the template with user-supplied test values replacing all `{{param}}` tokens.
- **FR-010**: System MUST validate that template names are unique within the system.
- **FR-011**: System MUST support template slugs (auto-generated from name) that can be used to look up templates programmatically.
- **FR-012**: System MUST allow templates to be marked active or inactive without deleting them.
- **FR-013**: The body editor MUST support embedding images via (a) picking from the existing media library or (b) entering an external URL. Image upload within the editor MUST reuse the shared media storage infrastructure (`/api/v1/files/upload`) and MUST NOT implement a separate upload endpoint.

### Key Entities

- **EmailTemplate**: Represents a reusable email template. Key attributes: unique name, auto-generated slug, category, subject line (may contain placeholders), body content in HTML (may contain placeholders), active/inactive status, audit timestamps.
- **TemplateParameter**: Documents a single dynamic placeholder for a template. Key attributes: placeholder key (e.g., `full_name`), human-readable label, description of expected content, example value. Each parameter belongs to one template.
- **TemplateCategory**: A classification for grouping templates. Default system categories: `salary`, `quotation`, `password_reset`, `marketing`, `general`. Admins may add custom categories.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Administrators can create a fully parameterized template (name + category + subject + body + at least 2 parameters) in under 3 minutes.
- **SC-002**: The parameter auto-detection scan runs and updates the parameter list within 1 second of the admin saving or previewing the template.
- **SC-003**: The live preview renders a template with up to 20 parameters and 5 KB of body content in under 2 seconds.
- **SC-004**: 100% of `{{param_name}}` tokens in subject and body are replaced in the rendered preview when all values are supplied; zero raw tokens remain visible.
- **SC-005**: Searching the template list by keyword returns matching results in under 1 second for a library of up to 500 templates.
- **SC-006**: All templates remain accessible and auditable after soft-deletion (inactive state) without data loss.

## Assumptions

- Only authenticated administrators with the `setting.manage` or equivalent permission can create, edit, or delete templates; read-only access to the template list may be available to other roles.
- The initial template body editor supports rich HTML input (WYSIWYG or raw HTML toggle); plain text is also supported for simple emails.
- Parameter keys follow `snake_case` convention (letters, digits, underscores only); the double-brace syntax `{{param_name}}` is the sole recognized delimiter — single braces, angle brackets, and `%param%` patterns are treated as literal text.
- Template categories include a default set (salary, quotation, password_reset, marketing, general) seeded on first run; administrators can add custom categories.
- Programmatic use (sending actual emails using a template) is out of scope for this feature; this feature covers management and preview only. Integration with the email sending module is a follow-on task.
- The system already has an authentication and role/permission system in place that this feature leverages.
- Mobile-responsive layout for the management UI is included in scope; a dedicated mobile app is out of scope.
