---
name: SaaS Enterprise Core
colors:
  surface: '#faf8ff'
  surface-dim: '#d9d9e5'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3fe'
  surface-container: '#ededf9'
  surface-container-high: '#e7e7f3'
  surface-container-highest: '#e1e2ed'
  on-surface: '#191b23'
  on-surface-variant: '#434655'
  inverse-surface: '#2e3039'
  inverse-on-surface: '#f0f0fb'
  outline: '#737686'
  outline-variant: '#c3c6d7'
  surface-tint: '#0053db'
  primary: '#004ac6'
  on-primary: '#ffffff'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#b4c5ff'
  secondary: '#505f76'
  on-secondary: '#ffffff'
  secondary-container: '#d0e1fb'
  on-secondary-container: '#54647a'
  tertiary: '#943700'
  on-tertiary: '#ffffff'
  tertiary-container: '#bc4800'
  on-tertiary-container: '#ffede6'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#d3e4fe'
  secondary-fixed-dim: '#b7c8e1'
  on-secondary-fixed: '#0b1c30'
  on-secondary-fixed-variant: '#38485d'
  tertiary-fixed: '#ffdbcd'
  tertiary-fixed-dim: '#ffb596'
  on-tertiary-fixed: '#360f00'
  on-tertiary-fixed-variant: '#7d2d00'
  background: '#faf8ff'
  on-background: '#191b23'
  surface-variant: '#e1e2ed'
typography:
  h1:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.02em
  h2:
    fontFamily: Geist
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  table-header:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-md:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  breadcrumb:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  container-max: 1440px
  sidebar-width: 240px
  sidebar-collapsed: 64px
  gutter: 1rem
  margin-mobile: 1rem
  margin-desktop: 2rem
  stack-sm: 0.5rem
  stack-md: 1rem
---

## Brand & Style
The design system is engineered for high-density enterprise environments where clarity, speed, and data integrity are paramount. The brand personality is **Professional, Systematic, and Efficient**. 

Drawing from **Minimalism** and **Corporate Modern** aesthetics, the UI prioritizes content over container. It utilizes a restrained color palette and precise geometry to reduce cognitive load in complex workflows. The emotional response is one of reliability and control, ensuring users feel empowered to manage large datasets without visual fatigue.

## Colors
The palette is built on a foundation of "Slate" neutrals to provide a sophisticated, cool-toned environment. 

- **Primary:** A vivid, professional blue (#2563eb) used for primary actions, active states, and focus indicators.
- **Surface Strategy:** In light mode, surfaces use pure white against a Slate-50 background to create subtle layered depth. In dark mode, surfaces use Slate-900 against a Slate-950 background.
- **Semantic Accents:** Status-driven colors are desaturated for background fills and high-contrast for text (e.g., 'Đã duyệt' uses a soft green background with dark green text) to maintain readability within data grids.

## Typography
The typography system uses **Geist** for structural elements (headings, labels, UI controls) due to its technical precision, and **Inter** for body copy and data entry to ensure maximum legibility at small sizes.

For data-heavy views, a `body-sm` (13px) size is prioritized to increase information density. Table headers are set in uppercase with slight tracking to clearly distinguish them from row data.

## Layout & Spacing
This design system utilizes a **Fluid Grid** with fixed-width sidebars. The layout is structured around a persistent or collapsible sidebar and a main content area.

- **Desktop:** 12-column grid with 24px gutters. Content is typically contained in a white surface card with 24px internal padding.
- **Sidebar:** Collapsible from 240px to 64px. Navigation items use a 12px horizontal padding.
- **Density:** High-density layout (8px base unit). Vertically, data rows should maintain a minimum height of 48px to remain touch-friendly while maximizing screen real estate.

## Elevation & Depth
Elevation is achieved through **Low-contrast outlines** and tonal shifts rather than heavy shadows.

- **Level 0 (Background):** Slate-50/950.
- **Level 1 (Cards/Surfaces):** White/Slate-900 with a 1px border (Slate-200/800).
- **Level 2 (Dropdowns/Popovers):** Subtle ambient shadow (0px 4px 12px rgba(0,0,0,0.05)) to distinguish overlay elements from the base surface.
- **Active State:** Primary blue border-left (2px) or background tint (Primary 10%) for selected navigation or list items.

## Shapes
Following the Shadcn/UI philosophy, the shape language is **Soft** but structured. 

- **Components:** Standard buttons, inputs, and cards use a 0.25rem (4px) border radius for a clean, professional look.
- **Status Pills:** Use a more pronounced roundedness (full/pill-shaped) to differentiate them from interactive buttons.
- **Checkboxes:** 2px radius to maintain a crisp, functional appearance.

## Components

### Buttons & Controls
- **Primary:** Solid blue (#2563eb) with white text. High-contrast, 4px radius.
- **Secondary/Ghost:** Slate-200 border or transparent background with Slate-700 text.
- **Status Pills:** Small text (12px), semi-bold. 'Đã duyệt' uses Success-Green-100 background and Success-Green-700 text.

### Navigation
- **Sidebars:** Collapsible with icon-only state. Use a subtle hover state (Slate-100/800).
- **Breadcrumbs:** Slate-500 text with "/" separators. The current page is highlighted in Slate-900 (Bold).

### Data Tables
- **Header:** Slate-50 background, 1px border-bottom. Sticky positioning for long-scroll views.
- **Cells:** Vertical alignment centered. Horizontal padding of 16px.
- **Pagination:** Clean, minimalist controls at the bottom-right of the table surface.

### Input Fields
- Standard 1px border. Focus state: 2px ring of Primary-Blue with 0px offset. Floating labels or top-aligned labels are preferred for data entry forms.