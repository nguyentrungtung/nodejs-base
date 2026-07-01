# Research: Email Template Manager

**Branch**: `008-email-template-manager` | **Date**: 2026-07-01

---

## Decision 1 — Rich Text Editor (WYSIWYG)

**Decision**: Use **TipTap** (`@tiptap/react` + `@tiptap/starter-kit` + extensions).

**Rationale**:
- First-class React 18 support via `@tiptap/react` — integrates naturally with React Hook Form as a controlled component.
- Outputs clean, semantic HTML — exactly what email templates need.
- Extension system: `StarterKit` gives headings/bold/italic/lists; `Image` extension adds inline images; `Link` extension for URLs.
- Custom extension can highlight `{{param_name}}` tokens visually in the editor without breaking the underlying HTML.
- Lightweight compared to Quill (no legacy jQuery-era DOM handling).
- Tailwind-compatible — editor content styled by `@tailwindcss/typography` prose classes.

**Alternatives considered**:
- **Quill**: Mature but uses a custom Delta format internally; converting Delta ↔ clean HTML adds complexity and edge cases with email clients.
- **ProseMirror** (raw): Too low-level for this feature; TipTap already wraps ProseMirror with sane defaults.
- **CKEditor 5**: License cost in commercial use; heavier bundle size (~380 KB vs ~120 KB TipTap).
- **React-Email / MJML**: Template-compilation approach (JSX → email HTML); good for fixed layouts but doesn't support live editing by non-developers.

**New packages required** (pending user approval):
- `@tiptap/react` — core React bindings
- `@tiptap/starter-kit` — headings, bold, italic, lists, code, blockquote
- `@tiptap/extension-image` — inline image support (URL or base64)
- `@tiptap/extension-link` — hyperlinks
- `@tiptap/extension-placeholder` — editor placeholder text
- `@tiptap/extension-text-style` + `@tiptap/extension-color` — font color support
- `@tiptap/extension-underline` — underline formatting

---

## Decision 2 — `{{param_name}}` Syntax Highlighting in Editor

**Decision**: Use a **TipTap custom inline node** extension for variable markers, rendered as a styled chip inside the editor.

**Rationale**:
- Custom node keeps the `{{param_name}}` token as a single atomic unit in the editor — users can't accidentally break the syntax by editing inside it.
- On serialization (`editor.getHTML()`), the node outputs the raw `{{param_name}}` string, so the stored HTML is exactly what the mailer needs.
- On load (`editor.setContent(html)`), a `NodeView` parses `{{param_name}}` strings and re-wraps them as chips.

**Implementation pattern**:
```ts
// Node outputs: <span data-type="variable" data-id="full_name">{{full_name}}</span>
// Rendered in editor as: [full_name] chip with teal background
// Stripped to: {{full_name}} for email send
```

**Alternatives considered**:
- TipTap `Mention` extension: designed for @mentions; requires a suggestion popup and a lookup list. Works but adds friction for inserting params (can't just type `{{`).
- Plain text + regex highlighting: no visual feedback; users can't "click to delete" a parameter token atomically.

---

## Decision 3 — Image Embedding in Email Templates

**Decision**: Support **both URL-referenced and base64-embedded images**, with the editor treating them identically. Store the raw `<img src="...">` in `body_html`.

**Rationale**:
- **URL images**: best for email deliverability; no size inflation; most email clients (Gmail, Apple Mail) load them fine. Recommended for marketing and notification emails.
- **Base64 images**: required for self-contained previews (no external requests), offline templates, and email clients that block remote image loading. Trade-off: inflates email size significantly (typical 50 KB logo → ~67 KB base64).
- TipTap's `Image` extension already supports both `src="https://..."` and `src="data:image/..."` out of the box.
- Image upload workflow: user uploads via the existing storage module (`POST /api/v1/files/upload`), receives a URL, inserts that URL into the editor. This keeps base64 optional (paste-or-drag a small image) while encouraging URL-based storage.

**Alternatives considered**:
- Force URL-only: simpler but breaks offline previews and templates meant for embedded images.
- Force base64: email deliverability risk; Outlook has a 4 MB base64 inline limit.

---

## Decision 4 — Preview Rendering Strategy

**Decision**: Render template preview in a **sandboxed `<iframe>` with `srcdoc`**, with client-side `{{param}}` substitution.

**Rationale**:
- `<iframe srcdoc="...">` renders arbitrary HTML in isolation from the parent app — no risk of preview CSS leaking into the admin UI.
- `sandbox="allow-same-origin"` prevents script execution in the preview.
- Parameter substitution is done in the browser (string replace) so preview is instant with no server round-trip.
- DOMPurify (`isomorphic-dompurify`) sanitizes the body HTML before injecting into `srcdoc` — prevents XSS via crafted templates.
- Layout modes are applied as a wrapper `<div>` around the body before injection: `full` = 100% width, `container` = max-width 600px centered.

**Server-side preview endpoint** (`POST /api/v1/email-templates/:id/preview`) is also provided for:
- Programmatic rendering (external API consumers)
- Test email send (mail module integration)

---

## Decision 5 — Layout Types

**Decision**: Two layout options configurable per template:
- `full` — full-width, no container limit (for custom transactional layouts)
- `container` — `max-width: 600px`, horizontally centered, equal padding on left and right (industry standard for email rendering across clients)

**Rationale**:
- 600 px is the universally accepted email width that renders correctly on Gmail Web, Gmail Mobile, Apple Mail, Outlook 2016+, and most mobile clients.
- `full` is needed for system internal previews or when the designer wants to control width via the template content.
- Responsive behavior: the `container` layout uses percentage-based inner padding so it collapses gracefully on mobile without media queries (email clients typically strip `<style>` blocks).

**How it's stored**: a `layout_type` column (`full | container`) on `tbl_email_templates`. Default: `container`.

---

## Decision 6 — Cross-Module Integration (Event Bus)

**Decision**: `email-template` module emits **Domain Events** via `mitt-event-bus`; the `mail` module listens and reacts.

**Rationale** (follows P7 decision tree):
- mail module doesn't need to query back synchronously when a template changes — it just needs to know to invalidate any cached compiled version.
- Fire-and-forget: no return value needed from the mail module.
- Payload contains only the template ID (not the full object) per P29 Rule 2.

**Events emitted by `email-template` module** (added to `DomainEvents` interface in `common/events/domain-events.ts`):
```ts
'email-template.created': { templateId: string; slug: string };
'email-template.updated': { templateId: string; slug: string };
'email-template.deleted': { templateId: string; slug: string };
```

**Who listens**: mail module (`mail.listeners.ts`) invalidates its in-memory template cache.

---

## Decision 7 — Param Auto-Detection Regex

**Decision**: Detect params using `/\{\{([a-z][a-z0-9_]*)\}\}/g` regex on the raw HTML string.

**Rationale**:
- Only matches `{{snake_case_key}}` — enforces the naming convention (P13: snake_case for DB columns applies here by analogy).
- `[a-z]` start character avoids numeric-prefixed keys.
- Applied to: `subject` (plain text) + `body_html` (HTML string, which may contain params inside text nodes or even inside HTML attributes).
- De-duplication: `Set<string>` to avoid listing the same param twice.
- Detection is triggered on every save (backend) and live as the user types (frontend debounced 500ms).

---

## Decision 8 — Permission Codes

**Decision**: Define `email-template.*` permission namespace with 5 granular codes.

| Code | Meaning |
|------|---------|
| `email-template.create` | Create new templates |
| `email-template.read` | View templates and preview |
| `email-template.update` | Edit existing templates |
| `email-template.delete` | Soft-delete templates |
| `email-template.manage` | Manage categories (create/edit/delete) |

Seeded into `tbl_permissions` and automatically granted to `SUPER_ADMIN` role.

---

## Decision 9 — Category Management

**Decision**: Store template categories as a **database table** (`tbl_email_template_categories`) with system defaults seeded, not as a code enum or dynamic setting.

**Rationale**:
- Categories are admin-editable (add/rename/delete custom categories) without a code deployment.
- System categories (`system`, `marketing`, `notification`, `transactional`) are `is_system = true` — cannot be deleted.
- This is distinct from P30's dynamic settings: categories are user-facing entities with their own CRUD, not key-value config.
- A code `enum` would prevent admins from adding custom categories without a deploy.
