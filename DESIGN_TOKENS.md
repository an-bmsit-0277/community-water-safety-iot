# DESIGN TOKENS — JalRaksha Mission Control

## Reference Inspiration
- **Noomo Labs** (`https://labs.noomoagency.com/?utm_source=Pinterest&utm_medium=organic`) — spatial dark-mode editorial aesthetic, ultra-thin hairline borders, frosted dark glass surfaces, specular inner top-edge highlights, and high-precision kinetic transitions.
- Adapted into a **Deep Void-Navy & Electric Cobalt Blue** IoT Water Infrastructure Mission-Control theme for Yelahanka, Bengaluru (Ward 5).

## Color Palette (Electric Blue Mission-Control Theme)

### Surfaces & Glass
- `--bg-canvas`: `#040812` — Deep Abyssal Navy (`abyss`)
- `--bg-surface-1`: `#091122` — Primary Elevated Panel (`surface-1`)
- `--bg-surface-2`: `#0E1A33` — Interactive Card / Hover Surface (`surface-2`)
- `--bg-glass`: `rgba(9, 17, 34, 0.72)` with `backdrop-filter: blur(16px)`

### Borders
- `--border-subtle`: `rgba(56, 189, 248, 0.14)` — 1px Hairline Cyan-Blue
- `--border-active`: `rgba(56, 189, 248, 0.42)` — Focused / Hover Border

### Brand & Accent
- `--brand-primary`: `#2563EB` — Cobalt Core (`cobalt`)
- `--brand-accent`: `#38BDF8` — Electric Sky / Telemetry Highlight (`electric`)
- `--brand-glow`: `rgba(56, 189, 248, 0.22)` — Specular Glow / Active Halo

### Typography Colors
- `--text-primary`: `#F0F6FF` — Crisp Ice White
- `--text-secondary`: `#94A8C7` — Muted Slate Blue
- `--text-muted`: `#526787` — Metadata / Axis Labels

### Semantic Infrastructure Status
- `NORMAL` / `SECURE`: `#10B981` (Emerald Signal) with `rgba(16, 185, 129, 0.12)` pill fill
- `WARNING`: `#F59E0B` (Amber Surge) with `rgba(245, 158, 11, 0.14)` pill fill
- `CRITICAL` / `UNSAFE`: `#EF4444` (Crimson Breach) with `rgba(239, 68, 68, 0.16)` pill fill + pulse ring

## Typography (Google Fonts)
- **Display / Headings:** `'Space Grotesk'`, sans-serif — weights `500, 600, 700`; tight tracking `-0.025em`
- **Body UI:** `'Plus Jakarta Sans'`, sans-serif — weights `400, 500, 600`
- **Telemetry / Coordinates / JSON / Clocks:** `'JetBrains Mono'`, monospace — weights `400, 500, 600`; `font-variant-numeric: tabular-nums`

## Geometry & Elevation
- **Card Border Radius:** `16px` (`rounded-2xl`)
- **Inner Controls / Badges:** `8px` (`rounded-lg`)
- **Elevation:** Ambient inner top-edge highlight `inset 0 1px 0 0 rgba(255, 255, 255, 0.06)`
- **Atmospheric Canvas:** Subtle radial cobalt & electric-sky ambient mesh glows over `#040812`

## Motion Choreography
- **Primary Curve (`noomo`):** `cubic-bezier(0.16, 1, 0.3, 1)`
- **Standard Durations:** `duration-300` (controls, nav pills, hover states) / `duration-500` (drawers, spatial overlays, telemetry transitions)
- **Status Pulse:** Crimson breach pulse ring for `CRITICAL` / `UNSAFE` states; live emerald heartbeat ping for online IoT nodes
