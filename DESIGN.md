# DESIGN.md — UAE SmartDrain Twin

## 1. Visual Theme & Atmosphere
**Job:** A municipal stormwater engineer or project reviewer inspects how an automated PLC/SCADA wet-well drainage station prevents UAE urban road water-logging across normal rainfall, the April 2024 cloudburst, power outages, and debris blockages.
**Scene:** A stormwater operations engineer monitors an urban UAE highway underpass on a control-room workstation or presentation display; live water elevation, pump staging, check-valve status, and traffic impact must read cleanly at a glance.
**Register:** Product — restrained architectural slate-limestone neutrals paired with high-legibility hydro-cyan and semantic operational status colors.
**Dials:**
- `VISUAL_VARIANCE`: 7 (3D interactive digital twin + synchronized 2D SVG wet-well telemetry + SCADA command panel)
- `MOTION_INTENSITY`: 5 (60fps hydraulic 3D motion with pause/step controls; 120–240ms UI transitions; `prefers-reduced-motion` honored)
- `INFORMATION_DENSITY`: 7 (`tabular-nums` live hydrology telemetry, threshold markers, fault controls, event log)

## 2. Color Palette & Roles
Semantic tokens in `src/styles/tokens.css` are the single source of truth. Component code never uses raw hex literals.
- **Surfaces:** 4-tier elevation ramp (`--surface-1` page, `--surface-2` sidebars/panels, `--surface-3` cards/controls, `--surface-4` popovers/drawers). Dark mode elevates via lighter surfaces and hairline borders rather than drop shadows.
- **Text:** `--text-primary` (>= 11:1 contrast), `--text-secondary` (>= 6:1), `--text-muted` (>= 4.8:1).
- **Action / Water Accent:** `--accent-primary` (`#38bdf8` dark / `#0369a1` light) with `--accent-on-primary` (`#06131c` dark / `#ffffff` light).
- **Status (paired with icons and labels, never color alone):** `--status-ok-*`, `--status-warn-*`, `--status-danger-*`, `--status-info-*`.

## 3. Typography
- **UI Sans:** `'IBM Plex Sans', 'Segoe UI', system-ui, -apple-system, sans-serif`
- **Telemetry / Code Mono:** `'JetBrains Mono', 'Cascadia Mono', Consolas, monospace` with `font-variant-numeric: tabular-nums` on all numeric telemetry.
- **Scale:** `--text-xs` (12px), `--text-sm` (14px), `--text-base` (16px), `--text-lg` (18px), `--text-xl` (22px), `--text-2xl` (26px). Line height 1.5 body, 1.3 headings.

## 4. Spacing, Radii & Layout
- **Spacing scale:** 4px base (`--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--space-8: 32px`).
- **Radii:** `--radius-sm: 4px` (badges/chips), `--radius-md: 8px` (buttons/inputs), `--radius-lg: 12px` (cards/viewport), `--radius-full: 9999px` (pills/indicators).
- **Breakpoints:** Mobile-first reflow at 320px / 768px / 1280px / 1920px with zero horizontal overflow.

## 5. Components & States
Every interactive button, tab, range slider, toggle switch, and inspectable node specifies `default`, `hover`, `active`, `focus-visible`, `disabled`, and domain operational states (`ACTIVE`, `STANDBY`, `FAULT`, `LOCKED`).

## 6. Iconography
Single icon family: `lucide-react` stroke icons (16px and 20px). Zero emojis in product chrome.

## 7. Motion
- Micro feedback: `120ms cubic-bezier(0.25, 1, 0.5, 1)`
- State swaps / panels: `220ms cubic-bezier(0.22, 1, 0.36, 1)`
- `prefers-reduced-motion: reduce` collapses UI transitions and suppresses non-essential animation.

## 8. Accessibility (WCAG 2.2 AA)
- Body contrast >= 4.5:1; UI/non-text indicators >= 3:1.
- `:focus-visible` uses 2px solid `--focus-ring` with 2px offset.
- Landmarks: `<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`; single `<h1>`.
- WAI-ARIA `tablist`/`tab`/`tabpanel` keyboard arrow navigation, labeled sliders with `aria-valuetext`, `aria-live="polite"` SCADA alarm feed.

## 9. Don'ts
- No raw hex in `.tsx` / component CSS (except 3D WebGL scene palette module `src/three/scenePalette.ts`).
- No emoji icons, no gradient text, no `outline: none` without `:focus-visible`, no `div` clickables, no filler greetings.
