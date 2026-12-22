# FRONTEND ARCHITECTURE (`apps/web`) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Staff Frontend & Spatial UI Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [DESIGN.md](../../DESIGN.md) · [ARCHITECTURE](./ARCHITECTURE.md) · [MOBILE](./MOBILE.md) · [UI_SPEC](../02-design/UI_SPEC.md) · [ACCESSIBILITY](../02-design/ACCESSIBILITY.md) · [PERFORMANCE](./PERFORMANCE.md)

---

## 1. Purpose & Design Philosophy in Code

`apps/web` is the **Command, Clinical ER, Police SHO `eDAR`, and Live Judge Replay Console** of **CHAKADOLA (`ଚକାଡୋଳା`)**. Built on **Next.js `15.1` (App Router)** and **React `19`**, it renders the live **NH-16 Bhubaneswar–Cuttack–Khordha Golden-Hour Trauma Mesh** without a single byte of marketing bloat or SaaS dashboard clutter.

Every architectural choice directly operationalizes [`DESIGN.md`](../../DESIGN.md) (**Sarvam AI × Google Gemini × Apple Fluid Fusion**):
- **One Dominant Spatial Workspace:** A fixed `288px` left navigation rail (`--rail-width`), a borderless top operational status bar, a full-bleed `MapLibre GL JS 4.7` WebGL2 vector map over Odisha `PMTiles`, and a floating `64px` rounded-pill (`border-radius: 32px` / `9999px` controls) **Multimodal Voice & Incident Command Omnibox**.
- **Dual Shift Modes (`Day Civic` & `Night Command`):** Zero-flicker SSR theme hydration supporting `#FCFCFC` Sarvam Snow (`16.07:1` WCAG AAA contrast in harsh NH-16 afternoon glare) and `#0B0D12` True Obsidian (`2:00 AM` `108` ambulance cab / ER trauma bay / `112` PCR night-vision preservation).
- **Zero-Bounce Medical Fluidity:** All drawers, hospital `CoERS TPL` inspection sheets, and route switches animate via `Motion 12.x` critically damped springs (`bounce: 0`, `dampingRatio: 1.0`, `duration: 0.35s`) with `100ms` `:active` `scale(0.97)` pointer-down acknowledgement.

| Scope | Capabilities Delivered in `apps/web` |
| :--- | :--- |
| **MVP (Hackathon Live - `just demo`)** | Live NH-16 `MapLibre` vector mesh (`18` real Odisha `ABDM HFR` hospitals + `OSRM` polylines), `<5 ms` Rust SSE event bus consumer (`API-18`), ER Trauma Desk `TPL` 1-tap shift toggle & 30-min soft-lock (`API-07`, `API-08`), Police SHO 90-second `PM-RAHAT` `eDAR Victim ID` cryptographic approval drawer (`API-10`, `API-11`), interactive **Split-Screen Judge Replay Simulator** (`F-13`, `API-17`), and embedded `BSA 2023 Section 63` PDF viewer (`API-14`). |
| **v1 (Production Pilot - Odisha Health / STA / `112`)** | Multi-district WebGL deck clustering (`30` Odisha districts, `1,360` live `108 EMAS` GPS streams), OIDC SSO via JanParichay / ABDM HPR (`Dr. Ipsita Mohanty` `P-03` & `Inspector R. K. Patra` `P-04`), multi-monitor ER wallboard kiosk mode, and role-scoped WebPush notifications. |

---

## 2. Monorepo & Folder Structure (`apps/web`)

`apps/web` consumes shared design tokens from `packages/design-tokens` and strict OpenAPI/Zod contracts from `packages/shared-schemas`.

```text
apps/web/
├── next.config.ts                    # React 19 compiler, strict CSP headers, PMTiles static range support
├── package.json                      # Next 15.1.x, React 19.0.x, Tailwind 4.0, MapLibre 4.7, Motion 12.x
├── postcss.config.mjs                # @tailwindcss/postcss v4 engine (zero legacy tailwind.config.js)
├── public/
│   ├── fonts/                        # Self-hosted WOFF2 subsets: Instrument Serif, Plus Jakarta Sans,
│   │                                 # JetBrains Mono, Noto Sans Oriya, Tamil, Devanagari
│   ├── tiles/
│   │   └── odisha-nh16-corridor.pmtiles # Offline-ready vector basemap (Khordha–Bhubaneswar–Cuttack, 14.2 MB)
│   └── sprites/                      # Crisp SVG-to-SDF MapLibre symbols (108 ALS, VEERA, HFR TPL Tiers, Cameras)
├── src/
│   ├── app/
│   │   ├── layout.tsx                # Root Server Component: font preloads, theme script, SSE Provider
│   │   ├── globals.css               # @import "@chakadola/design-tokens/tokens.css"; @import "tailwindcss";
│   │   ├── (console)/                # Shared 288px Gemini Rail + Top Bar + 64px Floating Omnibox shell
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx              # Live Golden-Hour Command Mesh (F-01, F-02, F-04, F-06, F-12)
│   │   │   ├── er-desk/[hfrId]/
│   │   │   │   └── page.tsx          # Persona P-03: Hospital ER Pre-Alert, TPL Shift Toggle & Blood Soft-Lock (F-10)
│   │   │   ├── police-edar/
│   │   │   │   └── page.tsx          # Persona P-04: 1-Tap SHO eDAR Victim ID & PM-RAHAT 24h/48h Cliff Guard (F-07)
│   │   │   ├── simulator/
│   │   │   │   └── page.tsx          # Judge Split-Screen Replay: Legacy Euclidean 108 vs CHAKADOLA (F-13)
│   │   │   └── ledger/[incidentId]/
│   │   │       └── page.tsx          # RFC 6962 Merkle Timeline, BSA Sec 63 PDF & Rah-Veer Zero-PII Audit (F-08, F-09)
│   │   └── api/
│   │       └── health/route.ts       # Edge readiness probe for Cloud Run & Docker Compose
│   ├── components/
│   │   ├── shell/                    # ChakadolaEyeEmblem, LeftRail288, FloatingOmnibox64, ShiftThemeToggle
│   │   ├── map/                      # Nh16MapCanvas, AmbulanceLayer, HospitalTplPin, GreenCorridorPulse, BypassArc
│   │   ├── clinical/                 # MoiKinematicsCard, AtlsLiveTranscript, TplCapabilityPills, BloodStockBadge
│   │   ├── statutory/                # PmRahatCountdownTimer, ShoOneTapApproveCard, MerkleInclusionDrawer, BsaPdfModal
│   │   ├── simulator/                # DualViewportSyncMap, CadpVideoScrubber, SurvivalCurveComparison
│   │   └── ui/                       # shadcn/ui primitives restyled strictly to DESIGN.md full-pill & 14px Bento rules
│   ├── hooks/
│   │   ├── use-incident-sse.ts       # Auto-reconnecting Last-Event-ID consumer for API-18
│   │   ├── use-dual-map-sync.ts      # Frame-accurate camera sync for Split-Screen Judge Simulator
│   │   └── use-countdown-clock.ts    # Tabular-nums requestAnimationFrame timer for Golden Hour & PM-RAHAT 24h
│   ├── stores/
│   │   ├── mesh-store.ts             # Zustand 5.x + mutative normalized store for real-time SSE telemetry
│   │   └── replay-store.ts           # Deterministic clock & step controller for F-13 CADP replays
│   └── lib/
│       ├── api-client.ts             # Typed fetch wrapper generated from api/openapi.yaml (openapi-fetch)
│       ├── survival-math.ts          # Client-side preview curves matching crates/chakadola-router
│       └── formatters.ts             # Indian numbering (₹1,50,000), NH chainage (NH-16 Km 412+350), Odia/Tamil numerals
```

---

## 3. App Router & Rendering Strategy

```mermaid
flowchart LR
    subgraph Browser["Client Browser (60 FPS Operational Shell)"]
        RSC["React 19 Server Components\n(Initial HFR Seed, Shell, Fonts)"]
        Zustand["Zustand Mesh Store\n(Normalized Entities E-01..E-14)"]
        MapGL["MapLibre GL JS 4.7\n(WebGL2 GeoJSON Sources)"]
        UI["Motion 12 Fluid Sheets\n(ER Desk / SHO eDAR / Replay)"]
    end

    subgraph Backend["CHAKADOLA Polyglot Backend"]
        Ingest["chakadola-ingestor (Rust)\nGET /api/v1/stream/events (API-18)"]
        Router["chakadola-router (Rust)\nPOST /api/v1/incidents/{id}/route (API-05)"]
        Orch["agent-orchestrator (FastAPI)\nTriage, PM-RAHAT, Simulator"]
    end

    RSC -->|Hydrates initial snapshot| UI
    Ingest ==>|SSE <5ms fan-out\nLast-Event-ID resume| Zustand
    Zustand -->|Direct setData() diff\nZero React re-render| MapGL
    Zustand -->|Selective slice selectors| UI
    UI -->|Typed mutations + Idempotency-Key| Router
    UI -->|Typed mutations + Idempotency-Key| Orch
```

### Routing & Data-Fetching Rules
1. **Server Components for Instant Cold Boot:** Route layouts and initial reference tables (`18` Odisha `ABDM HFR` trauma hospitals, NH-16 blackspot metadata, static `PM-RAHAT` Gazette `S.O. 2489(E)` clause tooltips) render as React Server Components with zero client JS overhead.
2. **TanStack Query `v5` for Command Mutations & Audit Queries:** Used for deterministic request/response operations (`API-05` route solve, `API-07` hospital `TPL` shift toggle, `API-11` SHO `eDAR` sign-off, `API-14` Merkle proof fetch) with optimistic UI rollback and automatic `Idempotency-Key` headers.
3. **Zustand `v5` Transient Updates for `60 FPS` Telemetry:** `108` ambulance GPS ticks (`5 Hz` during active green corridor) update `MapLibre` GeoJSON sources directly via `mapRef.current.getSource('ambulances').setData(...)` inside a Zustand subscriber - **bypassing React VDOM reconciliation completely** so drawers and countdown timers never drop below `60 FPS`.

---

## 4. Tailwind CSS v4 & `DESIGN.md` Token Enforcement

CHAKADOLA uses **Tailwind CSS `v4.0`** CSS-first configuration importing `@chakadola/design-tokens/tokens.css` directly. Raw hex codes (`#...`) in `.tsx` files are blocked at lint time by `biome` + custom `oxlint` AST rules (see [`CODING_STANDARDS.md`](./CODING_STANDARDS.md)).

```css
/* apps/web/src/app/globals.css */
@import "tailwindcss";
@import "@chakadola/design-tokens/tokens.css";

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
  --color-action-primary: var(--action-primary);
  --color-brand-indigo: var(--accent-indigo);
  --color-gemini-sky: var(--accent-gemini-sky);
  --color-p1-critical: var(--state-p1-critical);
  --color-p2-urgent: var(--state-p2-urgent);
  --color-p3-ready: var(--state-p3-ready);
  --color-rahat-sealed: var(--state-rahat-sealed);

  --font-display: var(--font-display);
  --font-sans: var(--font-sans);
  --font-mono: var(--font-mono);

  --radius-badge: var(--radius-badge);       /* 8px */
  --radius-bento: var(--radius-card);        /* 14px */
  --radius-panel: var(--radius-panel);       /* 24px */
  --radius-omnibox: var(--radius-omnibox);   /* 32px */
  --radius-pill: var(--radius-pill);         /* 9999px */
}
```

### Mandatory Visual & Ergonomic Guardrails
- **Tonal Elevation Over Muddy Shadows:** Data Bento cards (`14px` radius) sit on `--bg-surface` (`#FFFFFF` Day / `#121620` Night) with a `1px solid var(--border-hairline)` border (`#E6E6E6` / `#262E40`) - never heavy `box-shadow` blur stacks.
- **Full-Pill Action Discipline:** Every clickable button, `TPL` filter chip, language toggle (`ଓଡ଼ିଆ` · `தமிழ்` · `हिन्दी` · `EN`), and `1-Tap Approve eDAR` CTA uses `rounded-pill` (`9999px`), **sentence case** (never `ALL CAPS`), and `active:scale-[0.97] transition-transform duration-100 ease-out`.
- **Indic Script Line-Height Adaptation:** When `lang="or"` (Odia), `lang="ta"` (Tamil), or `lang="hi"` (Hindi) is active on clinical transcripts (`E-04`), line-height automatically expands from `1.55` to `1.70` so stacked Odia *matras* and *phalaa* conjuncts (`ଚକାଡୋଳା`) never clip.
- **Tabular Numerals Everywhere:** All clocks (`Golden Hour 14:22`, `PM-RAHAT Timeout 23:56:41`), kinematics (`Δv 64.2 km/h`), blood units (`O-Neg: 4 PRBC`), and `SHA-256` digests enforce `font-mono tabular-nums`.

---

## 5. `MapLibre GL JS 4.7` Real-Time NH-16 Vector Mesh

CHAKADOLA requires **zero proprietary Google Maps or Mapbox API keys** (guaranteeing 100% offline/local judge reproducibility under **CoERS Rule 03**). Base tiles stream locally from `public/tiles/odisha-nh16-corridor.pmtiles` via the `pmtiles://` protocol handler (`pmtiles 3.2`).

### Vector Layer Stack (Bottom → Top)

| Layer ID | Source Type | Visual Encoding & Purpose |
| :--- | :--- | :--- |
| `nh16-base-roads` | `PMTiles` (`protomaps`) | Desaturated warm-grey road network (`#EAE8E4` Day / `#1A202E` Night) keeping clinical signals unambiguous. |
| `bypassed-hospital-arcs` | `GeoJSON` (`E-08`) | Dashed muted slate arc + translucent badge (`"Bypassed Khordha DHH: CT Down - Saved 27m transfer"`) explaining *why* nearest Euclidean facility was skipped. |
| `stabilize-pitstop-route` | `GeoJSON` (`E-08`) | Amber (`--state-p2-urgent` `#D97706`) polyline segment when the **Two-Tier 8-Min Airway Stabilize-and-Roll Pit-Stop** rule triggers en route to Level-1 Trauma (`SCB Cuttack` / `AIIMS Bhubaneswar`). |
| `optimal-trauma-route` | `GeoJSON` (`E-08`) | Crisp `4.5px` Sovereign Indigo (`#4250D5` Day / `#7C88FF` Night) casing + directional animated chevrons. |
| `atcs-green-corridor` | `GeoJSON` (`E-14`) | `300m` lookahead emerald (`#15803D`) intersection phase halo when `API-15` grants signal preemption (`F-12`). |
| `hfr-trauma-nodes` | `GeoJSON` (`E-05`, `E-06`) | Custom SDF pins displaying live `CoERS TPL` tier (`L1/L2/L3/CHC`), `CT` icon, and `O-Neg` blood unit count. |
| `rakshak-radius-1500m` | `GeoJSON` (`E-09`) | Subtle concentric `1.5 km` Platinum-10 dispatch ring showing the 3 mobilized `Rakshaks` converging on foot/2W (`F-04`). |
| `ambulance-units-live` | `GeoJSON` (`E-07`) | Real-time interpolated `108 ALS` and `VEERA` extrication units with heading bearing and live `ETA MM:SS` pill. |
| `chakadola-crash-locus` | `GeoJSON` (`E-01`) | Concentric *Chakadola* unblinking eye marker with `--state-p1-critical` (`#DC2626`) outer pulse ring (`prefers-reduced-motion` static fallback). |

---

## 6. Real-Time SSE Event Bus Consumer (`API-18`)

`crates/chakadola-ingestor` exposes `GET /api/v1/stream/events` (`API-18`) using Server-Sent Events (`text/event-stream`) with monotonic ULID event IDs (`evt_01J...`).

- **Gapless Reconnection:** `useIncidentSse()` passes `Last-Event-ID` via reconnect query/header; the Rust ring-buffer replays missed events from the last `5 minutes` before resuming live tailing.
- **Typed Discriminated Union (`packages/shared-schemas`):**
  - `incident.detected` (`E-01` + `E-02` / `E-03`) → Flies camera cleanly (`duration: 650ms`) to crash chainage, opens `MoiKinematicsCard`, starts Golden-Hour clock.
  - `rakshak.dispatched` (`E-09`) → Renders `1.5 km` responder vectors.
  - `triage.slot_updated` (`E-04`) → Streams live Odia/Tamil/Hindi → English structured ATLS flags (`Airway`, `Hemorrhage`, `GCS Proxy`, `Entrapment`) without raw PII.
  - `routing.solved` (`E-08`) → Draws optimal route + bypassed-hospital counterfactual + triggers ER Trauma Desk pre-alert (`E-05`).
  - `pm_rahat.preauth_ready` / `pm_rahat.police_approved` (`E-11`) → Transitions `PM-RAHAT` badge from Amber `23:59:10 Countdown` to Sealed Teal (`#0F766E`) `₹1,50,000 UNLOCKED`.
  - `merkle.leaf_appended` (`E-12`) → Appends live RFC 6962 `SHA-256` root hash to the bottom audit strip.

---

## 7. Split-Screen Judge Replay Simulator (`F-13`, `API-17`)

To prove **CHAKADOLA's** life-saving delta deterministically to the **IIT Madras CoERS** jury in `<90 seconds`, `/simulator` implements a frame-synchronized dual-engine replay:

```text
+---------------------------------------------------------------------------------------------------+
|  [Chakadola Eye]  LIVE COUNTERFACTUAL SIMULATOR  |  Scenario: NH-16 Tangi Night 2W Rear-End (CADP)|
|  [ ▶ Play 1x / 4x ] [ Scrubber: T+00:00 =======●==================== T+60:00 ]  [ Night Shift ☾ ] |
+-------------------------------------------------+-------------------------------------------------+
|  LEFT: LEGACY EUCLIDEAN 108 + MANUAL eDAR       |  RIGHT: CHAKADOLA CAPACITATED TRAUMA OS         |
|  ---------------------------------------------  |  ---------------------------------------------  |
|  [MapLibre Viewport A - Synced Camera]          |  [MapLibre Viewport B - Synced Camera]          |
|  • T+00:00 Crash undetected for 11m (No CCTV AI)|  • T+00:02 YOLO11s + AIS-140 detect Δv 62 km/h  |
|  • T+14:00 Bystanders hesitate (Clause 7.1 PII) |  • T+00:14 Rakshak Bikash mobilized (Odia ATLS) |
|  • T+34:00 Dropped at nearest CHC (No CT/O-Neg) |  • T+03:10 SHO 1-Tap eDAR Sign-Off -> ₹1.5L LIVE|
|  • T+58:00 Dies in 2nd transfer; PM-RAHAT       |  • T+24:18 Arrives AIIMS BBSR (Pre-warmed CT +  |
|            times out at T+24h (₹0 covered)      |            2u O-Neg soft-locked + Rah-Veer ZK)  |
|  Predicted Survival P(S): 18.4%  [CRITICAL]     |  Predicted Survival P(S): 74.8%  [+56.4% DELTA] |
+-------------------------------------------------+-------------------------------------------------+
```

- **Zero Fake Timers:** Clicking `Play` calls `POST /api/v1/simulator/replay` (`API-17`), which feeds the real `CADP` clip frames and `AIS-140` `$EPB` packet through `services/vision-moi`, `crates/chakadola-ingestor`, `crates/chakadola-router`, and `crates/chakadola-crypto` - emitting genuine SSE events with accelerated simulation timestamps.

---

## 8. `21st` + `Hallmark` UI Quality Pipeline

Every view in `apps/web` passes a mandatory 4-stage UI craft gate before merge:

1. **`21st-ui-build` & `21st-ai` Scaffolding:** Complex interactive surfaces (Floating `64px` Gemini Command Omnibox, `Motion` critically damped `TPL` drawer, Split-Screen Replay Scrubber, Merkle Proof Inspector) are composed from accessible Radix/`shadcn` primitives wired strictly to `@chakadola/design-tokens`.
2. **`Motion 12.x` Fluid Physics Audit:**
   ```ts
   export const MEDICAL_SPRING = {
     type: "spring",
     bounce: 0,           // Damping ratio ζ = 1.0 (critically damped - zero overshoot)
     duration: 0.35,
   } as const;
   ```
3. **`21st-ui-review` & `Hallmark` Anti-Slop Verification:**
   - Verified **zero** purple-to-blue gradients, **zero** emojis as icons (`Lucide` `1.75px` stroke only), **zero** nested card-in-card borders, **zero** tracked uppercase labels, and **zero** `transition: all`.
   - Verified `@media (prefers-reduced-motion: reduce)` collapses map fly-tos and spring drawers into instant `120ms` opacity fades.
   - Verified `user-front-end-checklist` static & WCAG 2.2 AA/AAA contrast audit (`16.07:1` primary ink, keyboard focus rings `2px solid var(--ring-focus)`).

---

## 9. Frontend Performance & Bundle Budgets

Enforced in CI via Next.js build telemetry, Lighthouse CI, and Playwright trace assertions (see [`PERFORMANCE.md`](./PERFORMANCE.md)):

| Metric / Asset | Hard Budget | Engineering Mechanism |
| :--- | :--- | :--- |
| **Initial Route JS (Gzipped, First Load)** | **`<= 135 KB`** (excl. lazy `MapLibre` worker) | React 19 Server Components; `MapLibre GL JS` loaded via `next/dynamic({ ssr: false })` in dedicated WebWorker chunk. |
| **Largest Contentful Paint (`LCP`)** | **`< 1.2 s`** (Desktop Fiber/4G) / **`< 2.1 s`** (Fast 3G) | Self-hosted WOFF2 `font-display: swap` subsets + SSR-rendered incident header & rail shell. |
| **Interaction to Next Paint (`INP`)** | **`< 65 ms`** (`p95`) | Pointer-down `100ms` CSS transform feedback; high-frequency SSE GPS mutations bypass React state via direct WebGL buffer updates. |
| **Cumulative Layout Shift (`CLS`)** | **`< 0.02`** | Explicit aspect-ratio reservations on `CADP` video viewports, map container, and `tabular-nums` timers. |
| **Frame Rate During `5 Hz` Multi-Unit Replay** | **`>= 58 FPS`** sustained | Single merged GeoJSON `FeatureCollection` per layer + SDF symbol atlas instead of DOM markers (`0` HTML markers on map!). |
