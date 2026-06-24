# Research: Enterprise SaaS Frontend UI

**Branch**: `002-frontend-ui-design` | **Date**: 2026-06-19

---

## Decision 1: Dark Mode Implementation Strategy

**Decision**: CSS custom properties (`var(--token)`) toggled via `data-theme="dark"` on `<html>` element. No third-party theme library.

**Rationale**: Tailwind CSS 3 + shadcn/ui natively supports `darkMode: 'class'` strategy. Adding `data-theme` attribute on `<html>` + CSS variables gives full control with zero extra bundle size. `next-themes` library would add ~3KB but is unnecessary since this is a Vite SPA, not Next.js.

**How it works**:
1. `globals.css` defines `--color-*` tokens under `:root` (light) and `[data-theme="dark"]`
2. Tailwind `tailwind.config.ts` already uses `darkMode: 'class'` — change to `darkMode: ['attribute', 'data-theme']` to align
3. `useTheme.ts` toggles `document.documentElement.dataset.theme`
4. Theme persisted in `localStorage('app-theme')`
5. Initial value: read `localStorage` → fallback to `window.matchMedia('prefers-color-scheme: dark')`

**Alternatives considered**:
- `next-themes`: Unnecessary for Vite SPA, adds dependency.
- CSS `@media (prefers-color-scheme: dark)` only: No user override possible.
- Tailwind `dark:` classes only without CSS variables: Works but makes shadcn/ui overrides harder.

---

## Decision 2: Icon Set

**Decision**: `lucide-react` — already pulled in by shadcn/ui components.

**Rationale**: Zero new dependency. Lucide has all required icons: `Sun`, `Moon`, `Bell`, `Settings`, `Users`, `Shield`, `LayoutDashboard`, `Eye`, `MoreVertical`, `ChevronRight`, `Upload`, `Trash2`, `SendHorizonal`, `LogOut`.

**Alternatives considered**:
- `heroicons`: Good quality but separate dependency.
- `react-icons`: Too broad, large bundle.

---

## Decision 3: Admin Shell Layout Variant

**Decision**: Use the **sidebar layout** (left sidebar with logo + nav items) as the primary Admin Shell. The **top-nav layout** (horizontal tabs) shown in the ISOCERT mockups is for a different application context — not in scope for spec 001.

**Rationale**: The sidebar layout (`c_u_h_nh_h_th_ng`, `t_o_ng_i_d_ng_m_i`, `c_p_nh_t_ng_i_d_ng`) consistently shows: Logo top-left, Dashboard/Users/Roles/Settings nav items, logged-in user at bottom. This maps directly to the spec 001 admin modules.

**Sidebar width**: 240px fixed on desktop. On tablet (768–1279px): collapses to icon-only (48px) with hover tooltip.

---

## Decision 4: Form Validation Schema Alignment

**Decision**: Frontend Zod schemas MUST mirror backend schemas exactly (P16 constitution rule).

**Mapping**:
| Form | Backend Schema | Frontend must match |
|---|---|---|
| RegisterForm | `auth.schema.ts RegisterDto` | email, password (min8, upper, lower, digit, special), firstName, lastName |
| CreateUserForm | `user.schema.ts CreateUserDto` | email, firstName, lastName, username, temporaryPassword, roleId |
| LoginForm | `auth.schema.ts LoginDto` | email, password |

If backend schema changes → frontend schema MUST be updated in the same PR.

---

## Decision 5: TanStack Query Cache Keys

**Convention**:
```typescript
['users']              // list
['users', id]          // detail
['roles']
['roles', id]
['permissions']        // all permissions (rarely changes, 5min stale)
['settings']
['settings', 'public'] // public settings (no auth)
```

**Stale times**:
- Users/Roles: 30s (admin changes happen infrequently)
- Settings: 60s (changes rarely, but must reflect quickly)
- Permissions: 5min (almost never changes without deploy)

---

## Decision 6: Notification Auto-Save

**Decision**: `NotificationToggles.tsx` calls `PATCH /api/v1/settings/:key` immediately on toggle change with 500ms debounce to prevent rapid API calls.

**Rationale**: Matches the design mockup behavior ("Changes are saved automatically"). Shows a subtle loading indicator on the toggle while saving.
