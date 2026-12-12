---
name: Kantin Racing UIM
colors:
  surface: '#00132e'
  surface-dim: '#00132e'
  surface-bright: '#283956'
  surface-container-lowest: '#000e25'
  surface-container-low: '#081c37'
  surface-container: '#0c203b'
  surface-container-high: '#182a46'
  surface-container-highest: '#243551'
  on-surface: '#d6e3ff'
  on-surface-variant: '#c3c6d7'
  inverse-surface: '#d6e3ff'
  inverse-on-surface: '#1f314d'
  outline: '#8d90a0'
  outline-variant: '#434655'
  surface-tint: '#b4c5ff'
  primary: '#b4c5ff'
  on-primary: '#002a78'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#0053db'
  secondary: '#4ae176'
  on-secondary: '#003915'
  secondary-container: '#00b954'
  on-secondary-container: '#004119'
  tertiary: '#ffb95f'
  on-tertiary: '#472a00'
  tertiary-container: '#996100'
  on-tertiary-container: '#ffeedd'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#6bff8f'
  secondary-fixed-dim: '#4ae176'
  on-secondary-fixed: '#002109'
  on-secondary-fixed-variant: '#005321'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#00132e'
  on-background: '#d6e3ff'
  surface-variant: '#243551'
  bg-primary: '#071B36'
  bg-sidebar: '#0B2345'
  surface-card: '#102D54'
  surface-secondary: '#163861'
  border-slate: '#29476B'
  text-primary: '#F8FAFC'
  text-secondary: '#C2D0E2'
  danger-red: '#DC2626'
  badge-success-bg: '#DCFCE7'
  badge-success-text: '#166534'
  badge-pending-bg: '#FEF9C3'
  badge-pending-text: '#854D0E'
  badge-processing-bg: '#DBEAFE'
  badge-processing-text: '#1D4ED8'
  badge-ready-bg: '#F3E8FF'
  badge-ready-text: '#6B21A8'
  badge-danger-bg: '#FEE2E2'
  badge-danger-text: '#991B1B'
  badge-unavailable-bg: '#E2E8F0'
  badge-unavailable-text: '#334155'
typography:
  page-title:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  page-title-mobile:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.015em
  section-title:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  section-subtitle:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  card-title:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
  label-lg:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  caption:
    fontFamily: Inter, Roboto, sans-serif
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system supports **Kantin Racing UIM**, a mobile-first campus canteen ordering and operations web application for students, lecturers/staff, canteen merchants, and administrators. The interface is built to feel fast, structured, and dependable—reducing queue times and order errors during peak campus hours.

The visual direction blends **Corporate / Modern** operational clarity with **Minimalism** in a dark-mode navy palette:
- **Deep Navy Hierarchy:** Layered navy surfaces create clear separation between navigation, primary workspace, and interactive cards without visual clutter.
- **Operational Precision:** Inspired by modern operational dashboards, KPIs, order queues, and status indicators are scannable at a glance.
- **Restrained Accents:** Bright blue, green, amber, and red are reserved strictly for primary actions and semantic status feedback, avoiding decorative glows or heavy gradients.

## Colors

The design system operates in **dark mode** by default, anchored by a deep navy canvas (`#071B36`) and progressive surface steps (`#0B2345`, `#102D54`, `#163861`) separated by crisp Slate Blue dividers (`#29476B`).

- **Primary Action (`#2563EB`):** Used for primary CTAs, active navigation states, and focus rings.
- **Semantic Accents:** Positive Green (`#22C55E`) for completed/available states, Warning Amber (`#F59E0B`) for pending/attention states, and Danger Red (`#DC2626`) for destructive actions or rejections.
- **Typography Contrast:** Off-white (`#F8FAFC`) for primary headings and data, and Pale Blue-Gray (`#C2D0E2`) for secondary labels and metadata, ensuring WCAG AA contrast across all navy surfaces.
- **Status Badges:** Use high-contrast light pill backgrounds with dark semantic text so order and menu statuses remain immediately legible. Status must always be paired with text or an icon, never color alone.

## Typography

**Inter** (with `Roboto, sans-serif` fallbacks) is used across all roles for its clean geometric proportions and high legibility on dark backgrounds.

- **Minimum Sizes:** Body text is set at a minimum of `16px` (`body-lg`, `body-md`) to ensure comfortable reading on mobile devices. Captions and compact table/badge labels never drop below `12px`.
- **Hierarchy:** Page titles scale from `28px` on mobile to `32px` on desktop, while section titles sit between `20px` and `24px`.
- **Tabular Clarity:** Use `font-variant-numeric: tabular-nums` on prices, order codes, timestamps, and KPI metrics so columns align cleanly.

## Layout & Spacing

The layout uses a **mobile-first fluid grid** built on an **8px base spacing rhythm** (`0.5rem`).

- **Grid & Breakpoints:**
  - **Mobile (`< 640px`):** 4-column fluid grid with `16px` gutters and `16px` outer margins. The sidebar collapses into a drawer or a 3–5 item bottom navigation bar. Cards and charts stack vertically; tables convert to compact list cards or horizontally scrollable containers.
  - **Tablet (`640px – 1024px`):** 8-column fluid grid with `16px` gutters and `24px` margins.
  - **Desktop (`> 1024px`):** 12-column fluid grid with a fixed left sidebar (`#0B2345`), `16px`–`24px` gutters, and `24px` outer margins.
- **Touch Targets:** All interactive elements (buttons, menu cards, status toggles, nav items) must maintain a minimum `44 × 44px` touch target with at least `8px` (`space-sm`) spacing between adjacent targets.

## Elevation & Depth

Visual hierarchy is achieved through **tonal surface layering**, **crisp 1px borders**, and **subtle ambient shadows** rather than heavy drop shadows or neon glows:

- **Tonal Layers:** Base canvas (`#071B36`) → Sidebar (`#0B2345`) → Primary Cards (`#102D54`) → Secondary/Nested Surfaces (`#163861`).
- **Borders:** Every card, input, and divider uses a `1px` solid Slate Blue border (`#29476B`) to maintain sharp structural boundaries.
- **Card Shadow:** Elevated cards and floating panels use `0 2px 8px rgba(0, 0, 0, 0.18)` to gently lift them off the canvas without sacrificing legibility.

## Shapes

The shape language is **Rounded** (`8px` base), balancing modern friendliness for campus users with operational structure:

- **Cards & Panels:** `12px` (`0.75rem`) corner radius for KPI cards, menu item cards, and order summary containers.
- **Buttons & Inputs:** `8px` (`0.5rem`) corner radius for all form controls, buttons, and search bars.
- **Status Badges & Chips:** Pill-shaped (`9999px`) for instant visual distinction from rectangular action buttons.

## Components

All components use **Lucide-style outline SVG icons** (`1.5px`–`2px` stroke) and `150–300ms` transitions (respecting `prefers-reduced-motion`).

- **Buttons:**
  - *Primary:* `#2563EB` background, `#F8FAFC` text, `8px` radius, `44px` minimum height.
  - *Secondary:* `#163861` background, `1px` `#29476B` border, `#F8FAFC` text.
  - *Danger:* `#DC2626` background, `#F8FAFC` text for order rejection or cancellation.
  - All buttons display a clear visible focus ring (`2px` `#2563EB` with offset) for keyboard navigation.
- **Status Badges & Chips:** Pill-shaped (`9999px`) with `12px` (`caption`) semibold text and leading icon:
  - *Available / Paid / Completed:* `#DCFCE7` bg / `#166534` text
  - *Pending / Unpaid:* `#FEF9C3` bg / `#854D0E` text
  - *Accepted / Processing:* `#DBEAFE` bg / `#1D4ED8` text
  - *Ready for Pickup:* `#F3E8FF` bg / `#6B21A8` text
  - *Rejected / Cancelled:* `#FEE2E2` bg / `#991B1B` text
  - *Unavailable:* `#E2E8F0` bg / `#334155` text
- **Cards:** `#102D54` background, `1px` `#29476B` border, `12px` radius, `0 2px 8px rgba(0,0,0,0.18)` shadow, and `16px`–`24px` internal padding. Menu cards include compressed food thumbnails with `alt` text and fixed aspect ratios to prevent layout shift.
- **Input Fields, Checkboxes & Radio Buttons:** `#163861` fill, `1px` `#29476B` border, `8px` radius, `#F8FAFC` text, and `#C2D0E2` placeholders. Labels are always visible above inputs, with inline validation messages positioned directly beneath the field.
- **Lists & Tables:** Desktop views use structured tables with `#163861` header rows and `#29476B` row dividers. Mobile views automatically reflow into stacked summary cards with key metadata (order code, canteen, total, status pill).
- **Navigation:** Fixed left sidebar (`#0B2345`) on desktop; bottom navigation bar (3–5 core items) or slide-over drawer on mobile.