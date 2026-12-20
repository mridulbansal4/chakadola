# CHAKADOLA (`ଚକାଡୋଳା`) — Design System Master File

> **LOGIC:** Canonical source of truth derived from root [`DESIGN.md`](../../DESIGN.md), `packages/design-tokens/tokens.css`, `/unslop`, and `/apple-design`. If `design-system/chakadola/pages/[page-name].md` exists, page-specific rules extend this Master file without violating the Non-Negotiable Floor below.

---

**Project:** CHAKADOLA (`ଚକାଡୋଳା`) — Autonomous Golden-Hour Trauma Orchestration OS
**Updated:** 2026-12-20
**Category:** Sovereign Emergency Trauma Command & Offline Field Responder Platform
**Design Dials:** Variance 5/10 (Disciplined Architectural) | Motion 6/10 (Apple Fluid Critically Damped) | Density 5/10 (Spacious Operational)

---

## 1. Non-Negotiable Visual & Interaction Laws (`/unslop` + `/apple-design`)

1. **Zero Element Movement on Hover:** Never translate (`hover:-translate-y-*`, `hover:translate-x-*`) or scale (`hover:scale-*`) any card, button, icon, or link on `:hover`. Hover states use instantaneous `150ms` tonal surface or ink luminance shifts (`hover:bg-chip`, `hover:bg-surface-subtle`, `hover:text-ink-black`), paired with `:active` pointer-down `scale(0.98)` (`100ms ease-out`).
2. **Quiet Chrome & Single-Job Semantic Color:** Neutral ramp carries all chrome, borders, and static metadata (`font-mono tabular-nums text-ink-muted`). Semantic hues (`p1` critical, `p2` urgent, `p3` verified ready, `sealed` cryptographic proof) appear strictly on live clinical/statutory states—never as decorative rainbow pill confetti.
3. **Zero Nested Card-in-Card Boxes:** Never place bordered rounded-rectangle text boxes inside an outer card. Separate internal groups with open `4px`-grid spacing and `1px` hairlines (`divide-y` / `divide-x divide-border-subtle`).
4. **GPU-Composited & Interruptible Motion:** Animate `transform` and `opacity` (or `grid-template-rows: 0fr <-> 1fr` via `.disclosure-collapse`) using critically damped springs (`bounce: 0, duration: 0.30–0.38s` or `stiffness: 260, damping: 32, mass: 0.8`). Never use `transition: all` and never animate `height`/`top`/`left`.
5. **Uniform Monochrome Iconography:** `lucide-react` at `16px` or `18px` with `strokeWidth={1.5}` in `text-ink-icon` / `text-ink-2`. Zero emojis as UI glyphs; zero `Sparkles` decoration.

---

## 2. Locked Token Palette (`packages/design-tokens/tokens.css`)

### Day Civic (`:root` — Sunlight-Legible Warm Neutral Ramp)

| Role | Value | Token | Contrast Note |
|------|-------|-------|---------------|
| Canvas | `#FAF9F9` | `--bg-canvas` | Base workspace |
| Elevated Surface | `#FFFFFF` | `--bg-surface` | Rail, cards, command bar |
| Subtle Surface | `#F6F5F5` | `--bg-surface-subtle` | Hover & tonal rows |
| Chip Surface | `#F2F0F0` | `--bg-surface-chip` | Secondary pills & active rail |
| Primary Ink | `#1F1F1F` | `--ink-primary` | `14.52:1` AAA on `#F2F0F0` |
| Pure Black Ink | `#000000` | `--ink-black` | `18.68:1` AAA |
| Secondary Ink | `#3C4043` | `--ink-secondary` | `9.22:1` AAA |
| Muted Ink | `#444746` | `--ink-muted` | `8.27:1` AAA |
| Icon Ink | `#575B5F` | `--ink-icon` | `6.03:1` AA |
| Whisper Hairline | `rgba(31, 31, 31, 0.07)` | `--border-hairline` | Tonal card edge |
| Gemini Sky CTA | `#9DD2FF` | `--accent-gemini-sky` | Paired with `#000000` (`13.1:1`) |
| Link Accent | `#0B57D0` | `--accent-link` | `5.63:1` AA |
| P1 Critical | `#C81E1E` | `--state-p1-critical` | `5.24:1` AA on `--surface-tint-p1` |
| P2 Urgent | `#A14607` | `--state-p2-urgent` | `5.97:1` AA on `--surface-tint-p2` |
| P3 Ready | `#147436` | `--state-p3-ready` | `5.32:1` AA on `--surface-tint-p3` |
| Rahat Sealed | `#0F766E` | `--state-rahat-sealed` | `5.25:1` AA on `--surface-tint-sealed` |

### Night Command (`.dark, [data-theme="night-command"]` — 2:00 AM Low-Glare Obsidian)

| Role | Value | Token | Contrast Note |
|------|-------|-------|---------------|
| Canvas | `#090B10` | `--bg-canvas` | Cab / ER trauma bay |
| Elevated Surface | `#111621` | `--bg-surface` | Rail, cards, modals |
| Subtle Surface | `#161C2A` | `--bg-surface-subtle` | Tonal hover row |
| Chip Surface | `#1E2638` | `--bg-surface-chip` | Secondary pills & active rail |
| Primary Ink | `#F5F7FA` | `--ink-primary` | `14.08:1` AAA on `#1E2638` |
| Secondary Ink | `#C6CFDD` | `--ink-secondary` | `9.62:1` AAA |
| Muted Ink | `#96A2B8` | `--ink-muted` | `5.87:1` AA on `#1E2638` |
| Hairline Border | `#232C40` | `--border-hairline` | Crisp obsidian step |
| Night Acuity States | `#F87171` / `#FBBF24` / `#4ADE80` / `#2DD4BF` | `--state-*` | `>= 5.46:1` AA |

---

## 3. Typography & Radii

- **UI Sans (`--font-sans`):** `"Google Sans Flex"` (`opsz 8..144`, weights `350` page heading, `400` body, `500` control, `540` card title & active rail), backed by self-hosted `"Plus Jakarta Sans"` and `"Noto Sans Oriya"` / `"Noto Sans Tamil"` / `"Noto Sans Devanagari"` (`line-height: 1.7` for Indic scripts).
- **Editorial Display (`--font-display`):** `"Instrument Serif"`.
- **Telemetry Mono (`--font-mono`):** `"JetBrains Mono"` with mandatory `font-variant-numeric: tabular-nums`.
- **Radii:** `--radius-card: 24px`, `--radius-panel: 28px`, `--radius-showcase: 40px`, `--radius-pill: 9999px`.

---

## 4. Accessibility & Performance Pre-Delivery Gate

- [x] `node apps/web/scripts/lint-design.mjs` passes (`0` raw `#hex`, `0` `transition-all`, `0` hover translate/scale, `0` purple/blue gradients, `0` emojis, `0` `uppercase`)
- [x] `cursor: pointer` on enabled buttons; width-locked `inline-grid` async labels; `useRef` double-submit locks
- [x] `html { scrollbar-gutter: stable; overflow-x: clip }`, `overscroll-contain` on scroll regions, `0` `document.documentElement.style.overflow` mutations
- [x] Full `@media (prefers-reduced-motion: reduce)`, `@media (prefers-reduced-transparency: reduce)`, and `@media (prefers-contrast: more)` support
- [x] WCAG 2.2 AA (`24/24` Playwright + Axe checks across all `9` web routes and offline `Rakshak` PWA)
