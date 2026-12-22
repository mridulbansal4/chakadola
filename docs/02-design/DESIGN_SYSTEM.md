# DESIGN SYSTEM - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Competition: IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop `#1849206`, Theme 03) · Owner: Principal Design Systems & Indic UX Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [DESIGN.md](../../DESIGN.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](../01-product/PRD.md) · [UI_SPEC](./UI_SPEC.md) · [ACCESSIBILITY](./ACCESSIBILITY.md) · [LOCALIZATION](./LOCALIZATION.md) · [FRONTEND](../03-engineering/FRONTEND.md)

---

## 1. Design Philosophy & Principles ("Sovereign Indic Calm Under Life-or-Death Pressure")

When a two-wheeler rider skids off **NH-16 near Tangi–Khordha at 2:14 AM**, every human touching **CHAKADOLA (`ଚକାଡୋଳା`)** operates under extreme physiological stress: a roadside *dhaba* `Rakshak` (`P-01`) with trembling, blood-streaked hands on a ₹8,000 Android phone; an `EMAS 108` ambulance pilot (`P-02`) weaving through rain glare at `85 km/h`; an overloaded Casualty Medical Officer (`P-03`) prepping a trauma bay while checking `e-RaktKosh` `O-Negative` units; and a jurisdictional Police SHO (`P-04`) verifying an `eDAR` dossier before the **24-hour `PM-RAHAT` ₹1,50,000 cashless cliff** expires.

Following Jony Ive's principle that *true simplicity is not the absence of clutter, it is bringing exact order to unavoidable complexity*, CHAKADOLA enforces **seven foundational design laws**:

1. **Zero Cognitive Noise in the Golden Hour:** One dominant operational action per viewport (~80 words max on primary decision surfaces). No marketing chrome, no decorative sparklines, no nested cards-inside-cards, and no glowing cyberpunk dashboards.
2. **Sovereign Indic Authority Over Generic SaaS:** Rooted in **Sarvam AI's** editorial typography and warm **Snow (`#FCFCFC`)** daylight clarity, native **Odia (`ଚକାଡୋଳା`), Tamil (`சக்கடோலா`), and Devanagari (`चकाडोला`)** scripts sit as first-class citizens alongside English - never clipped, cramped, or treated as fallback translations.
3. **Product-Shell Effortlessness:** Inspired by **Google Gemini's** borderless workspace (`288px` navigation rail + floating `64px` rounded-pill Multimodal Command/Voice Omnibox + `9999px` tactile pill controls), the application *is* the live NH-16 trauma mesh.
4. **Physical Directness & Zero-Bounce Restraint:** Applying **Apple WWDC Fluid Interfaces**, every control acknowledges touch on `pointerdown` within `<16 ms` (`scale(0.97)` over `100ms`), and every drawer settles on a **critically damped spring (`damping = 1.0`, `bounce = 0`, `duration = 0.35s`)** - never bouncing playfully during a medical emergency.
5. **Dual-Shift Photobiological Adaptation:** **Day Civic Mode (`#FCFCFC` Snow / `#1F1F1F` Charcoal, `16.07:1` AAA)** defeats harsh Odisha afternoon highway glare; **Night-Command Mode (`#0B0D12` Obsidian)** preserves dark-adapted rod vision inside 2:00 AM ambulance cabs, PCR vans, and dimmed ER resuscitation bays.
6. **Single-Job Semantic Color Discipline:** Chromatic saturation is reserved strictly for clinical acuity and statutory truth - Crimson (`#DC2626`) means P1 life threat or live crash pulse; Amber (`#D97706`) means `<6h` `PM-RAHAT` timeout warning or 8-min stabilization pit-stop; Emerald (`#15803D`) means verified `CoERS TPL` + `e-RaktKosh` readiness; Deep Teal (`#0F766E`) means `RFC 6962` Merkle / `BSA Section 63` cryptographic seal.
7. **Deterministic Safety Over Generative Theatrics (`R-01`):** AI capabilities (`M-04` Gemini 2.5 Flash, `M-06` Sarvam/Bhashini) illuminate evidence and capture voice slots, while life-critical ATLS instructions (`F-05`) and statutory `S.O. 2489(E)` states (`F-07`) render inside locked, deterministic state-machine cards.

---

## 2. Three-Pillar Aesthetic Synthesis

```mermaid
flowchart LR
    subgraph P1["1. Sarvam AI DESIGN.md"]
        S1["Snow #FCFCFC Canvas & #1F1F1F AAA Ink"]
        S2["Instrument Serif / Newsreader (-0.025em)"]
        S3["14px Hairline (#E6E6E6) Shadow-Free Bento"]
        S4["Sovereign Indigo #4250D5 & Graphite #2A2C33"]
    end

    subgraph P2["2. Google Gemini DESIGN.md"]
        G1["288px Borderless Left Product-Shell Rail"]
        G2["64px Floating Pill Multimodal Omnibox"]
        G3["9999px Full-Pill Interactive Controls"]
        G4["Sky-Blue #9DD2FF AI/Replay Pill (#000 Ink)"]
    end

    subgraph P3["3. Apple WWDC Fluid + Puri Motif"]
        A1["pointerdown scale(0.97) 100ms Response"]
        A2["Critically Damped Springs (bounce: 0, 0.35s)"]
        A3["blur(20px) saturate(180%) Translucent Chrome"]
        A4["Minimalist Concentric Chakadola Eye Emblem"]
    end

    P1 --> OUT["CHAKADOLA Sovereign Fluid UI\n(apps/web + apps/rakshak-pwa)"]
    P2 --> OUT
    P3 --> OUT
```

| Architectural Dimension | Borrowed From | How CHAKADOLA Adapts It for Golden-Hour Trauma (`Theme 03`) |
| :--- | :--- | :--- |
| **Canvas & Elevation** | **Sarvam AI** | Replaces heavy drop-shadowed SaaS cards with crisp tonal steps (`#FCFCFC → #FFFFFF → #F5F5F5 → #F0F0F0`) and `1px` `#E6E6E6` hairlines so dense `TPL` hospital matrices (`E-05`) and blood counts (`E-06`) scan in `<400 ms`. |
| **Typography & Atmosphere** | **Sarvam AI** | Pairs editorial `Instrument Serif` (`400`, `-0.025em`) for authority headlines with `Plus Jakarta Sans` + `Noto Sans Oriya/Tamil/Devanagari` and a whisper-soft sky-indigo-saffron top radial aura (`6%` `#FDE4D8` Puri dawn). |
| **Workspace Topology** | **Google Gemini** | Eliminates multi-level navbar mazes: a single `288px` borderless rail anchors active incidents, `108` fleet, `TPL` hospitals, and `PM-RAHAT` cases while a `64px` floating pill Omnibox accepts voice/text/replay commands (`F-11`, `F-13`). |
| **Control Geometry** | **Google Gemini** | Standardizes every interactive button, filter chip, `1-Tap SHO Approve` (`API-11`), and `Rakshak` triage response (`F-05`) to **`9999px` full pills** - maximizing Fitts's Law target acquisition under stress. |
| **Kinematics & Haptics** | **Apple WWDC (`apple-design`)** | `setPointerCapture` 1:1 sheet tracking, velocity handoff on release, spatial origin expansion from map markers into detail drawers, and instant `pointerdown` feedback. |

---

## 3. Color Architecture & Tailwind CSS `4.0` Token Specification

All colors are strictly tokenized in `packages/design-tokens/tokens.css` and consumed by both `apps/web` (Next.js `15.1`) and `apps/rakshak-pwa` (Vite `6.0`). **Literal hex values outside `tokens.css` fail CI (`Hallmark` Rule #1).**

### 3.1 Surface, Ink & Brand Tokens (Day Civic vs. 2:00 AM Night-Command)

| Semantic Token | Day Civic (`:root` Default) | Contrast vs. Canvas | Night-Command (`.dark` / `[data-theme="night-command"]`) | Contrast vs. Night Canvas | Exact Operational Role |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#FCFCFC` (Sarvam Snow) | `1.00:1` | `#0B0D12` (True Low-Glare Obsidian) | `1.00:1` | Primary app background & `Rakshak` daylight field surface |
| `--bg-canvas-warm` | `#FAF9F9` (Gemini Warm) | `1.02:1` | `#0E1118` (Deep Slate Rail) | `1.06:1` | `288px` borderless left navigation rail & split-screen gutter |
| `--bg-surface` | `#FFFFFF` (Pure Card) | `1.03:1` | `#121620` (Elevated Slate) | `1.18:1` | `14px` hairline Bento cards, drawers, Omnibox body |
| `--bg-surface-subtle` | `#F5F5F5` (Tonal Step 1) | `1.09:1` | `#181D2A` (Tonal Step 1) | `1.34:1` | Table headers, inactive tabs, secondary summary wells |
| `--bg-surface-chip` | `#F0F0F0` (Tonal Step 2) | `1.16:1` | `#202737` (Tonal Step 2) | `1.58:1` | Unselected `9999px` filter pills, telemetry capsules |
| `--bg-glass-chrome` | `rgba(255, 255, 255, 0.78)` | Translucent | `rgba(18, 22, 32, 0.82)` | Translucent | Floating `64px` Omnibox & map HUD overlays (`blur(20px)`) |
| `--ink-primary` | `#1F1F1F` (Deep Charcoal) | **`16.07:1` (AAA)** | `#F5F7FA` (Soft Ice White) | **`17.42:1` (AAA)** | Headlines, patient vitals, hospital names, primary numerals |
| `--ink-secondary` | `#3D3D3D` (Graphite Ink) | **`10.50:1` (AAA)** | `#C4CBD8` (Cool Silver) | **`11.18:1` (AAA)** | Clinical descriptions, chainage metadata, statutory clauses |
| `--ink-muted` | `#666666` (Neutral Slate) | **`5.60:1` (AA)** | `#8A94A6` (Muted Steel) | **`5.84:1` (AA)** | Timestamps, secondary captions, unit suffixes (`km/h`, `ms`) |
| `--border-hairline` | `#E6E6E6` | Structural `1px` | `#262E40` | Structural `1px` | Bento card borders, divider lines (replaces drop shadows) |
| `--border-subtle` | `#F0F0F0` | Inner `1px` | `#1C2230` | Inner `1px` | Internal table row separators |
| `--action-primary` | `#2A2C33` (Cool Graphite) | **`13.48:1` (AAA)** | `#9DD2FF` (Gemini Sky Pill) | **`11.95:1` (AAA)** | Primary operational commit pills (`#FFFFFF` day / `#000000` night ink) |
| `--accent-indigo` | `#4250D5` (Sovereign Indigo) | **`6.31:1` (AA)** | `#7C88FF` (Luminous Indigo) | **`6.72:1` (AA)** | Focus rings (`2px`), active nav state, CHAKADOLA route vector |
| `--accent-gemini-sky` | `#9DD2FF` (Gemini Sky) | **`13.78:1` w/ `#000`** | `#9DD2FF` (Gemini Sky) | **`13.78:1` w/ `#000`** | AI Co-Pilot trigger, Voice ATLS active pill, Judge Replay CTA |
| `--accent-link` | `#0B57D0` (Gemini Blue) | **`6.65:1` (AA)** | `#8AB4F8` (Night Link Blue) | **`9.12:1` (AAA)** | `eDAR` dossier links, `BSA Sec 63` PDF download anchors |

### 3.2 Clinical Acuity, Statutory & Cultural Motif Tokens (Single-Job Hues)

| Semantic Token | Day Value (`Ink / Surface`) | Night Value (`Ink / Surface`) | Contrast Ratio | Single Exclusive Job in CHAKADOLA |
| :--- | :--- | :--- | :--- | :--- |
| `--state-p1-critical` | `#B91C1C` text on `#FEF2F2` (`#DC2626` solid badge w/ `#FFF`) | `#FCA5A5` text on `#3B1219` (`#DC2626` solid pulse) | `6.42:1` / `9.18:1` | **P1 Critical Trauma** (`GCS ≤ 8`, severe hemorrhage, fire/entrapment) & `108` SOS trigger |
| `--state-p2-urgent` | `#92400E` text on `#FFFBEB` (`#D97706` ring) | `#FCD34D` text on `#36210B` (`#F59E0B` ring) | `6.88:1` / `10.40:1` | **P2 Urgent / `<6h` `PM-RAHAT` Timeout Warning** & **8-Min Stabilize-and-Roll Pit-Stop** |
| `--state-p3-ready` | `#166534` text on `#F0FDF4` (`#15803D` dot) | `#86EFAC` text on `#0D2E1E` (`#22C55E` dot) | `6.74:1` / `11.05:1` | **Verified `CoERS TPL` + `e-RaktKosh` Capacity** (`CT UP + Neuro + O-Neg ≥ 2u`) & `ATCS` Green Wave |
| `--state-rahat-sealed` | `#115E59` text on `#F0FDFA` (`#0F766E` seal) | `#5EEAD4` text on `#0C2D2B` (`#14B8A6` seal) | `7.12:1` / `11.62:1` | **Cryptographic `RFC 6962` Merkle Root, `PM-RAHAT` ₹1.5L Unlocked & Zero-PII `Ed25519` `PoA`** |
| `--motif-vermilion` | `#D9381E` (Jagannath Vermilion) | `#EF4444` | `4.68:1` | Outer concentric ring of the **Chakadola Emblem** (*active only during an unacknowledged live crash*) |
| `--motif-gold` | `#E09F1F` (Puri Subarna Gold) | `#FBBF24` | `3.15:1` (stroke) | Subtle precision reticle tick on the **Chakadola Emblem** & `Rah-Veer` ₹25,000 certificate crest |

### 3.3 Canonical Tailwind CSS `4.0` `@theme` Configuration (`packages/design-tokens/tokens.css`)

```css
/* hallmark: locked-design-md v1.0 | system: sarvam-gemini-apple-fluid | waivers: none */
@import "tailwindcss";

:root {
  --bg-canvas: #FCFCFC;
  --bg-canvas-warm: #FAF9F9;
  --bg-surface: #FFFFFF;
  --bg-surface-subtle: #F5F5F5;
  --bg-surface-chip: #F0F0F0;
  --bg-glass-chrome: rgba(255, 255, 255, 0.78);

  --ink-primary: #1F1F1F;
  --ink-secondary: #3D3D3D;
  --ink-muted: #666666;
  --ink-on-primary: #FFFFFF;
  --ink-on-sky: #000000;

  --border-hairline: #E6E6E6;
  --border-subtle: #F0F0F0;
  --ring-focus: #4250D5;

  --action-primary: #2A2C33;
  --accent-indigo: #4250D5;
  --accent-indigo-soft: #556ADC;
  --accent-gemini-sky: #9DD2FF;
  --accent-link: #0B57D0;
  --glow-atmosphere: radial-gradient(
    60% 50% at 50% 0%,
    rgba(194, 226, 253, 0.42) 0%,
    rgba(66, 80, 213, 0.08) 52%,
    rgba(253, 228, 216, 0.06) 76%,
    rgba(252, 252, 252, 0) 100%
  );

  --state-p1-critical: #DC2626;
  --state-p1-surface: #FEF2F2;
  --state-p1-ink: #B91C1C;

  --state-p2-urgent: #D97706;
  --state-p2-surface: #FFFBEB;
  --state-p2-ink: #92400E;

  --state-p3-ready: #15803D;
  --state-p3-surface: #F0FDF4;
  --state-p3-ink: #166534;

  --state-rahat-sealed: #0F766E;
  --state-rahat-surface: #F0FDFA;
  --state-rahat-ink: #115E59;

  --motif-vermilion: #D9381E;
  --motif-gold: #E09F1F;

  --font-display: "Instrument Serif", "Newsreader", Georgia, serif;
  --font-sans: "Plus Jakarta Sans", "Noto Sans Oriya", "Noto Sans Tamil", "Noto Sans Devanagari", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", monospace;

  --radius-badge: 8px;
  --radius-card: 14px;
  --radius-panel: 24px;
  --radius-omnibox: 32px;
  --radius-pill: 9999px;

  --rail-width: 288px;
  --omnibox-height: 64px;
  --container-max: 1400px;
}

.dark,
[data-theme="night-command"] {
  --bg-canvas: #0B0D12;
  --bg-canvas-warm: #0E1118;
  --bg-surface: #121620;
  --bg-surface-subtle: #181D2A;
  --bg-surface-chip: #202737;
  --bg-glass-chrome: rgba(18, 22, 32, 0.82);

  --ink-primary: #F5F7FA;
  --ink-secondary: #C4CBD8;
  --ink-muted: #8A94A6;
  --ink-on-primary: #000000;
  --ink-on-sky: #000000;

  --border-hairline: #262E40;
  --border-subtle: #1C2230;
  --ring-focus: #7C88FF;

  --action-primary: #9DD2FF;
  --accent-indigo: #7C88FF;
  --accent-indigo-soft: #949EFF;
  --accent-link: #8AB4F8;
  --glow-atmosphere: radial-gradient(
    60% 50% at 50% 0%,
    rgba(66, 80, 213, 0.22) 0%,
    rgba(157, 210, 255, 0.07) 55%,
    rgba(11, 13, 18, 0) 100%
  );

  --state-p1-surface: #3B1219;
  --state-p1-ink: #FCA5A5;
  --state-p2-surface: #36210B;
  --state-p2-ink: #FCD34D;
  --state-p3-surface: #0D2E1E;
  --state-p3-ink: #86EFAC;
  --state-rahat-surface: #0C2D2B;
  --state-rahat-ink: #5EEAD4;
}

@theme inline {
  --color-canvas: var(--bg-canvas);
  --color-canvas-warm: var(--bg-canvas-warm);
  --color-surface: var(--bg-surface);
  --color-surface-subtle: var(--bg-surface-subtle);
  --color-surface-chip: var(--bg-surface-chip);
  --color-ink: var(--ink-primary);
  --color-ink-secondary: var(--ink-secondary);
  --color-ink-muted: var(--ink-muted);
  --color-hairline: var(--border-hairline);
  --color-action: var(--action-primary);
  --color-indigo: var(--accent-indigo);
  --color-gemini-sky: var(--accent-gemini-sky);
  --color-p1: var(--state-p1-critical);
  --color-p2: var(--state-p2-urgent);
  --color-p3: var(--state-p3-ready);
  --color-sealed: var(--state-rahat-sealed);
  --font-serif: var(--font-display);
  --font-ui: var(--font-sans);
  --font-telemetry: var(--font-mono);
  --radius-bento: var(--radius-card);
  --radius-showcase: var(--radius-panel);
  --radius-pill: var(--radius-pill);
}

html,
body {
  overflow-x: clip;
  background-color: var(--bg-canvas);
  color: var(--ink-primary);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}
```

### 3.4 Dual-Mode Switching Logic (`Day Civic` ↔ `Night-Command #0B0D12`)
- **Default (`apps/web` Command, SHO `eDAR` Drawer, Bystander `Rakshak` Daylight PWA):** Boots in **Day Civic (`#FCFCFC`)** for maximum sunlight legibility and print/projection clarity before the PanIIT Bhubaneswar jury.
- **Default (`Screen 3: 108 Ambulance Cab Navigator`):** Boots directly in **Night-Command (`#0B0D12`)** (`data-theme="night-command"`), preventing windshield reflection glare during nocturnal highway response, with a 1-tap `9999px` pill toggle (`Daylight sun` / `Night shift`) in the top status bar that persists in `localStorage` without flash-of-incorrect-theme (`FOIT`).

---

## 4. Typography & Multilingual Indic Script System

### 4.1 Type Scale & Token Hierarchy

| Token Role | Font Stack | Desktop / Mobile | Weight | Line-Height (Latin / Indic) | Tracking | Rules & Constraints |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `type-hero` | `--font-display` (`Instrument Serif`, `Newsreader`) | `56px` / `40px` (`3.5rem` / `2.5rem`) | `400` | `1.05` / `1.28` | `-0.025em` (`0em` Indic) | Never mix one italic word inside a roman heading (`Hallmark` #3). `overflow-wrap: break-word; min-width: 0`. |
| `type-chapter` | `--font-display` | `32px` / `26px` (`2rem` / `1.625rem`) | `400` | `1.18` / `1.35` | `-0.02em` (`0em` Indic) | Section headers, Judge Replay Simulator headline. |
| `type-card-title` | `--font-sans` (`Plus Jakarta Sans` + `Noto Sans *`) | `18px` / `16px` (`1.125rem` / `1rem`) | `600` | `1.35` / `1.55` | `-0.01em` (`0em` Indic) | Hospital `TPL` title, Incident ID banner, SHO `eDAR` drawer header. |
| `type-triage-prompt` | `--font-sans` | `24px` / `22px` (`1.5rem` / `1.375rem`) | `600` | `1.40` / **`1.70`** | `0em` | `Rakshak` Platinum-10 4-step ATLS voice card (`Screen 2`) for arm's-length highway reading. |
| `type-body` | `--font-sans` | `15px` / `15px` (`0.9375rem`) | `400` | `1.55` / **`1.70`** | `0em` | Clinical MOI notes, statutory clauses, evidence summaries (`max-width: 65ch`). |
| `type-pill-control` | `--font-sans` | `14px` / `15px` (`0.875rem` / `0.9375rem`) | `500` | `1.40` / `1.55` | `0em` | **Sentence case ONLY.** Never `ALL CAPS` or tracked uppercase labels (`Hallmark` #9). |
| `type-caption` | `--font-sans` | `13px` / `12px` (`0.8125rem` / `0.75rem`) | `400` | `1.45` / `1.60` | `0em` | Table column heads, sensor source tags, untracked sentence case. |
| `type-telemetry` | `--font-mono` (`JetBrains Mono`) | `13px` / `12px` (`0.8125rem` / `0.75rem`) | `500` | `1.45` | `0em` | Mandatory `font-variant-numeric: tabular-nums` on timers, coordinates, `Δv`, `SHA-256` digests. |

### 4.2 Indic Script Vertical Metrics Protection (`lang="or" | "ta" | "hi"`)
Odia (`ଚକାଡୋଳା`, sub-baseline *phala* ligatures like `୍ୟ`, `୍ର`, `୍ବ`) and Tamil (`சக்கடோலா`, tall `இ`, `ஔ`, `ூ` ascenders/descenders) clip severely if forced into tight Latin line-heights (`1.20–1.35`) or negative letter-spacing (`-0.025em`). CHAKADOLA enforces automatic CSS `:lang()` overrides (detailed in [LOCALIZATION.md](./LOCALIZATION.md)):

```css
:lang(or),
:lang(ta),
:lang(hi) {
  letter-spacing: 0em !important;
  line-height: 1.70;
  font-synthesis-weight: none;
}
```

---

## 5. Spatial Grid, Borderless Product Shell & Elevation Grammar

### 5.1 Spacing Scale & Layout Geometry
- **4px Base Rhythm:** `4px` (`xxs`), `8px` (`xs`), `12px` (`sm`), `16px` (`md`), `24px` (`lg`), `32px` (`xl`), `48px` (`xxl`), `80px` (`section`).
- **Gemini Product-Shell Grid (`apps/web`):**
  - **Left Navigation Rail:** Fixed `288px` (`--rail-width`) on `≥1024px` viewports (`--bg-canvas-warm`), borderless (separated by tonal shift `#FAF9F9` vs. `#FCFCFC`, or `#0E1118` vs. `#0B0D12` at night), collapsing into a gesture-interruptible spring drawer on `<1024px`.
  - **Primary Operational Canvas:** Fluid `minmax(0, 1fr)` workspace housing the live `MapLibre GL JS 4.7` vector trauma mesh, `14px` Bento grids (capped and centered at `1400px` max-width on `1920px+` ultra-wide command monitors so gutters expand rather than stretching cards - `Hallmark` #14).
  - **Floating Multimodal Command Omnibox:** Centered along the bottom (or top-center command dock) at **`64px` height (`--omnibox-height`)**, `max-width: 760px`, `border-radius: 32px` (`--radius-omnibox`), `1px solid var(--border-hairline)`, backed by `--glow-atmosphere`.
- **Field Mobile Ergonomic Zone (`apps/rakshak-pwa`):**
  - Single-column thumb-zone stack (`100dvh`, safe-area-inset padded), pinning all primary tactile actions (`YES / NO / REPEAT / CALL 108`) in the **bottom 45% of the viewport** with **`64px × 64px` minimum touch targets** and `16px` inter-pill spacing (`R-01`, bloody-hand safe).

### 5.2 Shadow-Free Bento & Translucent Chrome Elevation
CHAKADOLA **forbids heavy drop shadows (`box-shadow: 0 10px 25px...`) on data cards**. Visual hierarchy uses three strict layers:
1. **Layer 0 - Ground Canvas (`--bg-canvas` / `--bg-canvas-warm`):** Base shell and `MapLibre` land polygons.
2. **Layer 1 - Hairline Bento Surface (`--bg-surface` + `1px solid var(--border-hairline)` + `border-radius: 14px`):** All `TPL` hospital cards, `MOI` telemetry panels, `PM-RAHAT` case rows, and `Merkle` leaf inspectors. Zero shadow.
3. **Layer 2 - Floating Translucent Chrome (`--bg-glass-chrome` + `backdrop-filter: blur(20px) saturate(180%)` + `1px solid var(--border-hairline)`):** Reserved strictly for elements physically floating *over* live map/video feeds (the `64px` Omnibox, RTSP HUD bar, and `24px`-radius Police SHO slide-over drawer), using a subtle `1px` crisp rim rather than muddy blur shadows.

---

## 6. Brand Emblem - Minimalist Geometric Chakadola Unblinking Eye SVG Specification

The name **`CHAKADOLA` (`ଚକାଡୋଳା`)** honors Mahaprabhu Shree Jagannath's iconic round, eyelid-less eyes (*Chaka* = round wheel/disc, *Dola* = pupil/eye) that never blink over the Grand Road (*Bada Danda* / NH-16).

To maintain sovereign clinical restraint before government secretaries, hospital CMOs, and IIT Madras professors, the emblem uses **pure Swiss-Indic sacred geometry** - zero literal deity illustrations, zero clipart, and zero gradients:

### 6.1 Sacred Geometric Ratios (`64 × 64` Coordinate Grid, Center `(32, 32)`)
1. **Outer Sentinel Ring (`r = 28`, `stroke-width = 2.5`):**
   - *Idle / Watch State:* `--border-hairline` (`#E6E6E6` Day / `#262E40` Night) with four cardinal highway-compass micro-ticks (`E09F1F` Puri Gold, `2px` stroke) at `0°`, `90°`, `180°`, `270°`.
   - *Live P1 Crash State:* Transitions to **Jagannath Vermilion (`#D9381E`)** with a GPU-composited radial ripple (`transform: scale(1 -> 1.18)`, `opacity: 0.55 -> 0`, `1.8s` critically damped pulse, disabled under `prefers-reduced-motion`).
2. **Sclera Disc (`r = 22`):** Pure warm white (`#FFFFFF`) even in Night-Command Mode, forming the unmistakable luminous round *Chaka* disc.
3. **Unblinking Iris Ring (`r = 14`, `fill = #1F1F1F`):** Deep obsidian pupil disc - perfectly circular, with zero upper/lower eyelid clipping (symbolizing `24×7×365` autonomous RTSP + `AIS-140` vigilance).
4. **Optical Core & Telemetry Glint (`r = 5` center `#FCFCFC` aperture + `r = 2` `#D9381E` / `#4250D5` focal point at `(36, 28)`):** Gives precision optical-sensor depth at `16px` favicon scale up to `512px` PWA splash scale.

### 6.2 Production Inline SVG Blueprint (`ChakadolaEyeMark`)

```html
<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 64 64"
  width="32"
  height="32"
  role="img"
  aria-label="CHAKADOLA unblinking sentinel emblem"
>
  <!-- 1. Outer Sentinel Ring (switches stroke to var(--motif-vermilion) when data-incident-live="true") -->
  <circle
    cx="32"
    cy="32"
    r="28"
    fill="none"
    stroke="var(--motif-vermilion)"
    stroke-width="3"
  />
  <!-- 2. Cardinal Highway Chainage Ticks (Puri Gold #E09F1F) -->
  <path
    d="M32 1.5v3M32 59.5v3M1.5 32h3M59.5 32h3"
    stroke="var(--motif-gold)"
    stroke-width="2"
    stroke-linecap="round"
  />
  <!-- 3. Warm White Eyelid-Less Sclera Disc -->
  <circle
    cx="32"
    cy="32"
    r="22"
    fill="#FFFFFF"
    stroke="#1F1F1F"
    stroke-width="2"
  />
  <!-- 4. Deep Round Chakadola Pupil -->
  <circle cx="32" cy="32" r="13.5" fill="#1F1F1F" />
  <!-- 5. Precision Optical Aperture & Focal Glint -->
  <circle cx="32" cy="32" r="4.5" fill="#FCFCFC" />
  <circle cx="36.5" cy="27.5" r="2" fill="var(--motif-vermilion)" />
</svg>
```

---

## 7. Canonical Component Primitives (`C-01` to `C-18`)

Built on headless `Radix UI` / `shadcn/ui` primitives restyled strictly to `packages/design-tokens/tokens.css` (zero default `shadcn` zinc shadows or `6px` square buttons):

| ID | Component Primitive | Radius & Border | Core Tokens & Variants | Used Across Screens |
| :--- | :--- | :--- | :--- | :--- |
| **`C-01`** | `FluidPillButton` | `9999px` (`--radius-pill`), `0px` or `1px` hairline | **Primary:** `--action-primary` (`#2A2C33` Day / `#9DD2FF` Night). **Gemini AI/Replay:** `#9DD2FF` bg + `#000000` ink. **Danger SOS:** `#DC2626` bg + `#FFFFFF` ink. **Secondary:** `--bg-surface-chip` + `--ink-primary`. Instant `:active` `scale(0.97)`. | All Screens (`1–7`) |
| **`C-02`** | `GeminiCommandOmnibox` | `32px` (`--radius-omnibox`), `64px` height, `1px` `--border-hairline` | Translucent `--bg-glass-chrome`, `Mic` waveform pill (`M-06`), quick-replay scenario chips (`CADP Night`, `NH-16 Tangi`), keyboard `Ctrl+K` / `/` focus. | Screen 1, Screen 7 |
| **`C-03`** | `ProductShellRail` | `0px` outer, `9999px` nav items (`44px` height) | `288px` width, `--bg-canvas-warm`, `ChakadolaEyeMark` header, live incident badge count, Day/Night shift switch, `asia-south1` latency pill. | Screen 1, 4, 5, 6, 7 |
| **`C-04`** | `HairlineBentoCard` | `14px` (`--radius-card`), `1px solid var(--border-hairline)` | `--bg-surface`, `20px` padding, zero shadow, optional `2px` top semantic accent bar for P1/Sealed states. Never nest a `HairlineBentoCard` inside another `HairlineBentoCard` (`Hallmark` #11). | All Screens (`1–7`) |
| **`C-05`** | `BloodyHandTriagePill` | `9999px`, **`min-height: 68px`**, `2px` high-contrast border | Extra-large `64×64px+` minimum hit area (`16px` gap), `20px` bold dual-script label (`ହଁ / Yes`, `ନା / No`, `ପୁଣି କୁହନ୍ତୁ / Repeat`), haptic `navigator.vibrate(35)` on `pointerdown`. | Screen 2, Screen 3 |
| **`C-06`** | `DeterministicATLSCard` | `24px` (`--radius-panel`), `1.5px` `--border-hairline` | Displays locked clinical step (`1/4` Airway → `2/4` Bleeding → `3/4` Consciousness → `4/4` Entrapment), high-contrast vector medical pictogram, `<18 ms` Opus audio waveform bar, zero free-form LLM text (`R-01`). | Screen 2 |
| **`C-07`** | `RTSPKinematicMOIHUD` | `14px` frame, `8px` telemetry badges | Live `<video>` / `<canvas>` overlay rendering `YOLO11s` (`M-01`) bounding boxes, `Δv km/h` vector arrow (`M-02`), Gaussian face/plate privacy blur mask (`F-14`), and `Rule 02` confidence/weather badge. | Screen 1, Screen 5, Screen 7 |
| **`C-08`** | `TPLCapabilityMatrixCard` | `14px`, `1px` `--border-hairline` | Displays `ABDM HFR` hospital name, drive ETA (`OSRM`), survival probability (`84.2%` vs. `41.0%` Euclidean), 4 live `CoERS TPL` pills (`CT UP`, `Neuro`, `Vent`, `OT`), and `Bypassed` reason tag. | Screen 1, 3, 4, 7 |
| **`C-09`** | `ERaktKoshBloodBadge` | `8px` (`--radius-badge`), `1px` semantic border | Live `UHI nic2008:86906` stock readout (`O-Neg: 4u`, `PRBC: 12u`, `Soft-Locked 30m`), pulsing amber if `O-Neg < 2u`. | Screen 1, 3, 4 |
| **`C-10`** | `PitStopStabilizeBanner` | `14px`, `1.5px solid var(--state-p2-urgent)` | Triggered when `Two-Tier 8-Min Stabilize-and-Roll` (`R-02`, `F-06`) activates: shows `Stop 1: Tangi CHC (8m Airway/TXA)` → `Stop 2: AIIMS BBSR (Definitive Neuro OT)` while holding ALS bay door. | Screen 1, Screen 3, Screen 4 |
| **`C-11`** | `SO2489CountdownRing` | SVG circular progress (`56×56px`) + tabular mono timer | Tracks statutory **24h (`48h` life-threatening) `PM-RAHAT` `S.O. 2489(E)` Clauses 6.3/6.8/7.9** police deadline; shifts `--state-p3-ready` → `--state-p2-urgent` (`<6h`) → `--state-p1-critical` (`<2h` + `T+18h` DC escalation). | Screen 4, Screen 5 |
| **`C-12`** | `SHOCryptoDossierDrawer` | `24px` left corners, `480px` desktop / `92dvh` mobile sheet | Bundles `≥2` orthogonal crash proofs (`RTSP SHA-256`, `AIS-140 $EPB`, `112 Cell-LAC`, `108 Geo-Arrival`), `VAHAN` insurer `MVAF` bucket, and **1-Tap `Approve eDAR Victim ID` (`9999px` pill)**. | Screen 5 |
| **`C-13`** | `ZeroPIIEd25519QRCard` | `24px` panel, pure `#FFFFFF` quiet-zone QR well | Renders local `tweetnacl` ephemeral public key hash `H(pk_B)` as high-ECC Level-H QR + BLE proximity beacon for `108` EMT countersignature (`F-08`), explicitly showing `0 PII Shared with Police`. | Screen 2, Screen 6 |
| **`C-14`** | `MerkleChainTimeline` | Vertical `2px` `--state-rahat-sealed` spine + `8px` hash pills | Visualizes `RFC 6962` append-only leaves (`T0 Crash → T1 Rakshak → T2 108 → T3 ER → T4 eDAR`) with 1-click inclusion proof verifier & `BSA 2023 Section 63(4)(c)` PDF download (`API-14`). | Screen 5, Screen 6 |
| **`C-15`** | `ShiftHeartbeatToggleStrip` | `9999px` segmented pill group (`52px` height) | 1-tap 8-hour ER nursing shift capability pulse (`All Green`, `CT Scanner Down`, `ICU Ventilators Full`, `Neuro Off-Shift`) firing `API-07` with SHA-audited diversion reason. | Screen 4 |
| **`C-16`** | `ATCSGreenCorridorHUD` | `14px` Night-Command banner | `300m` lookahead intersection preemption strip showing next 4 junctions (`Jayadev Vihar → Acharya Vihar → Vani Vihar → Rasulgarh`), signal phase lease TTL (`E-14`), and seconds saved. | Screen 3 |
| **`C-17`** | `SplitReplayComparator` | Dual `14px` synced viewports + `9999px` timeline scrubber | Side-by-side deterministic simulation (`Legacy Euclidean 108: 58m Double-Transfer + 24h PM-RAHAT Timeout` vs. `CHAKADOLA: 24m Definitive CT/OT + 3m12s PM-RAHAT Unlock`). | Screen 7 |
| **`C-18`** | `Offline2GSMSBanner` | `9999px` persistent top capsule (`36px` height) | Automatically surfaces when `navigator.onLine == false` or RTT `> 4000 ms`, exposing 1-tap `160-byte GSM SMS 112` URI fallback (`F-03`, `R-07`) and cached local Opus status. | Screen 2, Screen 3 |

### 7.1 Interactive State Matrix (Every Interactive Primitive)

| State | Visual & Token Mutation | Timing & Accessibility Guarantee |
| :--- | :--- | :--- |
| `default` | Resting token surface + `1px` hairline (if card/secondary) | WCAG 2.2 AA (`≥4.5:1`) or AAA (`≥7:1`) verified |
| `hover` (`@media (hover: hover)`) | Subtle luminance shift (`#2A2C33 → #363942` on Graphite; `#9DD2FF → #89C8FF` on Sky Pill) | `120ms ease-out` on `background-color` / `opacity` only |
| `active` / `pointerdown` | `transform: scale(0.97)` + optional `35ms` haptic tick on mobile PWA | **`100ms ease-out` triggered on `pointerdown`**, never waiting for `click` |
| `focus-visible` | `outline: 2px solid var(--ring-focus); outline-offset: 2px` | **0ms instant appearance** (`Hallmark` #6) |
| `loading` / `streaming` | Inline `16px` stroke spinner or tabular progress counter inside pill; width locked | `aria-busy="true"`, prevents double-submission (`Idempotency-Key` preserved) |
| `disabled` | `opacity: 0.45`, `cursor: not-allowed`, pointer-events locked | Paired with explicit inline reason text (never silent disabled mystery) |

---

## 8. Iconography, Cartography (`MapLibre GL JS 4.7`) & Data Visualization

### 8.1 Iconography Rules
- **Library:** `lucide-react` (`v0.468+`), locked at `1.75px` stroke width, `round` caps and joins, sized on a strict `16px` (inline badge), `20px` (standard pill/nav), `24px` (Omnibox/header), and `32px` (`Rakshak` bloody-hand ATLS pictogram) grid.
- **Zero Emoji Prohibition (`Hallmark` #11):** Emojis (`🚑`, `🩸`, `🚨`, `✅`) are **strictly banned** in UI components, badges, and logs; they render inconsistently across low-end Android OEMs and undermine clinical authority.
- **Custom Clinical & Statutory SVGs (`packages/design-tokens/icons/`):** Four bespoke `2px`-stroke high-clarity pictograms for zero-literacy `Rakshak` ATLS (`AirwayChinTilt`, `DirectPressureBleed`, `UnconsciousVoiceCheck`, `VehicleEntrapmentVEERA`) plus the `ChakadolaEyeMark`.

### 8.2 Vector Cartography (`MapLibre GL JS 4.7` over Odisha `PMTiles` / `OSM`)
- **Zero Proprietary API Key Lock-In (CoERS Rule 03):** Uses self-hosted/bundled NH-16 Bhubaneswar–Cuttack–Khordha `PMTiles` so `just demo` works 100% offline.
- **Muted Base Map, High-Signal Trauma Vectors:**
  - *Day Civic Map:* Land `#F8F8F7`, water `#DCEAF7`, NH-16 trunk casing `#D4D4D8` / fill `#FFFFFF`, secondary roads `#ECECEC`. Zero POIs (no malls, restaurants, or tourist clutter).
  - *Night-Command Map:* Land `#0D1017`, water `#091526`, NH-16 trunk `#1E2638`, zero bright road labels except active corridor junctions.
  - *Trauma Vectors:*
    - **Legacy Euclidean Path (for comparison/bypass transparency):** `2px` dashed `--ink-muted` (`#8A94A6`) terminating at a gray `× Bypassed (No CT / 0u O-Neg)` marker.
    - **CHAKADOLA Survival-Optimal Path (`F-06`):** `4px` solid `--accent-indigo` (`#4250D5` Day / `#7C88FF` Night) transitioning to `--state-p3-ready` (`#15803D`) inside `300m` `ATCS` Green-Corridor preempted segments (`F-12`).
    - **Live Crash Node:** `ChakadolaEyeMark` (`28px`) with vermilion `#D9381E` ripple.

---

## 9. Apple WWDC Fluid Motion & Tactile Physics (`Motion 12.x`)

Translating Apple's *Designing Fluid Interfaces* directly into `apps/web` and `apps/rakshak-pwa`:

| Interaction Class | Spring / Transition Parameters (`Motion 12.x`) | Physical Rationale |
| :--- | :--- | :--- |
| **Pill Press (`pointerdown`)** | `transform: scale(0.97)`, `100ms ease-out` (CSS `:active` + Pointer Events) | Zero-lag tactile confirmation under wet/bloody thumb pressure (`apple-design` §1). |
| **Drawer / Sheet Open & Snap (`SHOCryptoDossierDrawer`, `Rakshak` Sheet)** | `{ type: "spring", bounce: 0, duration: 0.35 }` (Critically damped, `dampingRatio = 1.0`) | Fast, decisive arrival with **zero playful overshoot** (`apple-design` §4). |
| **Gesture-Driven Sheet Flick Release** | `{ type: "spring", bounce: 0.08, duration: 0.32, velocity: releaseVelocityPxPerSec }` | Preserves exact finger release velocity (`velocity handoff`, `apple-design` §5) so there is zero seam between drag and settle. |
| **Map Pin → Detail Card Expansion** | Shared `layoutId="incident-${id}"` with `{ type: "spring", bounce: 0, duration: 0.35 }` | Spatial origin continuity - users never lose where a hospital or crash lives on NH-16. |
| **Live Telemetry Counter / Timer Tick** | Instant DOM swap with `font-variant-numeric: tabular-nums` (`0ms` blur) | Blurring or rolling numbers during a Golden-Hour countdown wastes reading milliseconds. |

### 9.1 Interruptibility & GPU Compositor Rules
1. **1:1 Grab-Offset Tracking:** Draggable mobile sheets record `grabOffset = e.clientY - rect.top` via `el.setPointerCapture(e.pointerId)` and can be caught and reversed mid-flight without input lockout (`apple-design` §2–§3).
2. **Compositor-Only Properties (`Hallmark` #2):** Only `transform` and `opacity` may be animated. Animating `width`, `height`, `top`, `left`, `margin`, or using `transition: all` is blocked by Biome/Stylelint CI.
3. **Reduced-Motion Parity (`Hallmark` #7):** Under `@media (prefers-reduced-motion: reduce)`, all spatial translations, ripples, and map fly-tos collapse into instant state updates or `120ms` opacity cross-fades (`MotionConfig reducedMotion="user"`).

---

## 10. Hallmark v2.0 Anti-Slop Hard Floor (16 Non-Waivable Gates)

Every pull request touching `apps/web` or `apps/rakshak-pwa` is audited against all 16 Hallmark Floor gates:

1. **100% Tokenized Palette & Fonts:** Zero literal hex/rgb colors or raw `font-family` declarations outside `packages/design-tokens/tokens.css`.
2. **No `transition: all` or Layout-Thrash Animations:** Never animate `width`, `height`, `top`, or `left`.
3. **No Mixed-Italic Gimmick Headings:** Never italicize a single emphasis word inside an `Instrument Serif` roman headline.
4. **Root Overflow Discipline:** `overflow-x: clip` on both `html` and `body`; never `overflow-x: hidden` or `100vw` horizontal scrollbar traps.
5. **Resilient Grid Tracks:** Media/video/map grid columns use `minmax(0, 1fr)`; display headlines carry `overflow-wrap: break-word; min-width: 0`.
6. **Instant `:focus-visible`:** Every interactive control exposes an instant `2px` `--ring-focus` outline (`0ms` transition delay).
7. **Reduced-Motion & No-JS Fallback:** Core emergency phone/SMS links (`tel:108`, `tel:112`, `sms:112`) render in SSR/static HTML and function even before JS hydration completes.
8. **Zero Invented Metrics (`Rule 02` Alignment):** Every statistic displayed in UI (`36.7` national severity, `50.7` Odisha severity, `19.3%` `PM-RAHAT` timeout, `1.9%` corridor readiness) cites real MoRTH / Lok Sabha / peer-reviewed sources or live solver telemetry - never fabricated numbers.
9. **Sentence-Case Labels Only:** Zero tracked `ALL-CAPS` eyebrows, table headers, or pill buttons.
10. **Clean Metadata Separation:** Use structured flex gaps (`gap-2`) and semantic hairline badges - never decorative glowing status dots without text labels or arrows glued (`->`) to link strings.
11. **Zero AI-Slop Clichés:** Zero purple-to-cyan gradients, zero nested card-in-card borders, zero emojis as icons, zero fake macOS browser window frames.
12. **Above-the-Fold Command Clarity:** At `1280 × 800` (standard judge laptop) and `360 × 800` (₹8,000 Android), the primary operational status, headline context, and 1-tap action pill are 100% visible without scrolling.
13. **80-Word Decision Budget:** Action drawers (`Screen 2` ATLS step, `Screen 5` SHO approval) stay under ~80 words of primary prose so decisions happen in seconds.
14. **Capped `1400px` Measure on Ultra-Wide Displays:** Bento data grids stay centered at `max-width: 1400px`; only the background `MapLibre` canvas bleeds edge-to-edge.
15. **Hallmark CSS Stamp:** First non-empty line of `tokens.css` carries the locked Hallmark system stamp.
16. **Automated `sloplint` Verification:** Verified cleanly during frontend build (`just ui-lint`).

---

## 11. Voice, Tone & Clinical Microcopy Doctrine

| Persona & Moment | Tone Posture | Bad (Generic AI / Bureaucratic Slop) | Good (CHAKADOLA Locked Copy) |
| :--- | :--- | :--- | :--- |
| **`P-01` `Rakshak` / Bystander (`Screen 2`)** | Calm, imperative, zero medical jargon, reassuring legal shield | *"Please assess whether the patient is exhibiting signs of cervical trauma or hemodynamic instability!"* | **"Keep the helmet on. Press a clean cloth firmly on the bleeding wound with both hands."** (`Protected by Good Samaritan Law · Zero Police ID`) |
| **`P-02` `108` Pilot (`Screen 3`)** | Glanceable, 4-word tactical navigation | *"We have recalculated your optimal destination hospital due to unavailability of CT scan equipment at Khordha."* | **"Bypass Khordha DHH (CT down) · Route to AIIMS Trauma Bay 2 · 14 min"** |
| **`P-03` ER CMO (`Screen 4`)** | Structured clinical ATLS + financial certainty | *"An accident happened nearby and an ambulance is bringing a critically injured person soon."* | **"ETA 11m · High-energy 2W ejection (Δv 54 km/h) · GCS ≤ 8 suspected · Hold 2u O-Neg · PM-RAHAT dossier queued"** |
| **`P-04` Police SHO (`Screen 5`)** | Statutory precision, 1-tap confidence | *"Kindly review the uploaded accident details at your earliest convenience for cashless approval."* | **"3 independent crash sensors verified at NH-16 KM 214+400 · 21h 14m left before PM-RAHAT ₹1,50,000 timeout · Approve eDAR Victim ID"** |

---

## 12. Component Generation (`21st`) & `web-asset-generator` Workflow

### 12.1 `21st-ui-build` / `21st-ai` / `21st-ui-review` Workflow
1. **Token Lock First:** Every component built or refined with `21st-ui-build` imports `packages/design-tokens/tokens.css` first; any third-party registry snippet is stripped of `rounded-md`, `shadow-lg`, and `zinc-*` literals and mapped to `--radius-card` (`14px`), `--radius-pill` (`9999px`), and `--border-hairline`.
2. **Multimodal AI Primitive Wiring (`21st-ai`):** `GeminiCommandOmnibox` (`C-02`) and `DeterministicATLSCard` (`C-06`) bind cleanly to `API-18` (Rust SSE `<5 ms` bus) and `API-04` (streaming ATLS voice state machine) with deterministic skeleton states.
3. **Post-Build Visual Audit (`21st-ui-review`):** Every screen is inspected at `360×800` (Android budget PWA), `768×1024` (`108` ambulance tablet Night-Command), and `1440×900` (Command & Judge Replay) in both Day Civic and Night-Command modes before merge.

### 12.2 Favicon, Offline PWA & Social OG Asset Matrix (`web-asset-generator`)
All brand assets are deterministically generated from the master `ChakadolaEyeMark` vector (`packages/design-tokens/brand/chakadola-eye.svg`) into `apps/web/public/` and `apps/rakshak-pwa/public/`:

| Asset Path | Dimensions & Format | Background & Safe Zone | Purpose (`MVP` & `v1`) |
| :--- | :--- | :--- | :--- |
| `favicon.svg` | Vector SVG (`64×64` viewBox) | Transparent (`prefers-color-scheme` adaptive outer ring) | Modern desktop/mobile browser tab icon |
| `favicon.ico` | `16×16`, `32×32`, `48×48` multi-res ICO | Transparent | Legacy govt workstation browser compatibility |
| `apple-touch-icon.png` | `180×180` PNG | `#FCFCFC` Snow (`20px` quiet margin) | iOS home-screen bookmark for CMOs / doctors |
| `pwa-192x192.png` & `pwa-512x512.png` | `192×192` & `512×512` PNG | `#FCFCFC` Snow | `apps/rakshak-pwa` zero-install Android manifest (`display: standalone`) |
| `pwa-maskable-512x512.png` | `512×512` PNG (`80%` inner `410×410` safe circle) | `#1F1F1F` Charcoal w/ luminous white/vermilion Chakadola eye | Android Adaptive Launcher Icon for `Rakshak` & `108` cab tablets |
| `og-chakadola-1200x630.png` | `1200×630` PNG (`<180 KB` optimized) | `#FCFCFC` Snow + `--glow-atmosphere`, `Instrument Serif` title (`CHAKADOLA · ଚକାଡୋଳା`), `CoERS Theme 03` subtitle | Unstop `#1849206`, GitHub README, WhatsApp `Rakshak` dispatch link preview |
