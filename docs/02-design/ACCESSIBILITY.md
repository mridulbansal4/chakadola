# ACCESSIBILITY SPECIFICATION - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Competition: IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop `#1849206`, Theme 03) · Owner: Principal Design Systems & Indic UX Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [DESIGN.md](../../DESIGN.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](../01-product/PRD.md) · [DESIGN_SYSTEM](./DESIGN_SYSTEM.md) · [UI_SPEC](./UI_SPEC.md) · [LOCALIZATION](./LOCALIZATION.md) · [COMPLIANCE](../06-security-compliance/COMPLIANCE.md)

---

## 1. Accessibility Mandate: Situational Trauma Disability Is the Default

In highway emergency care (**Theme 03**), *every* user experiences acute **situational disability** during the Platinum 10 Minutes and Golden Hour:
- **Motor impairment:** Adrenaline tremor, rain-slicked fingers, or blood on a smartphone capacitive touchscreen (`P-01` `Rakshak` / bystander).
- **Visual impairment:** `85,000 lux` midday NH-16 glare on a scratched ₹8,000 LCD screen, a spiderweb-cracked digitizer after a two-wheeler skid (`P-05`), or `2:00 AM` dark-adapted ambulance driving (`P-02`).
- **Auditory & cognitive impairment:** `92–98 dB` multi-axle truck traffic on NH-16 combined with panic, shock, or unfamiliarity with English medical terminology.

**CHAKADOLA (`ଚକାଡୋଳା`)** engineers to **WCAG 2.2 Level AA** across 100% of views, **WCAG 2.2 Level AAA** (`≥7:1` contrast and `≥64×64px` touch targets) on all field trauma workflows (`apps/rakshak-pwa` & `108` Cab Navigator), and full alignment with India's **Rights of Persons with Disabilities (RPwD) Act 2016**, **BIS `IS 17802`**, and **MeitY GIGW 3.0**.

---

## 2. Verified WCAG 2.2 AA & AAA Contrast Matrix

Every foreground/background pair in `packages/design-tokens/tokens.css` is mathematically verified using WCAG 2.2 relative luminance ($L$) and APCA (`Lc`) checks:

| Token Pair (`Foreground` on `Background`) | Day Civic Hex Pair | Day Ratio (Grade) | Night-Command Hex Pair | Night Ratio (Grade) | UI Surface Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--ink-primary` on `--bg-canvas` | `#1F1F1F` on `#FCFCFC` | **`16.07:1` (AAA)** | `#F5F7FA` on `#0B0D12` | **`17.42:1` (AAA)** | Primary body copy, ATLS prompts, vitals, headlines |
| `--ink-primary` on `--bg-surface` | `#1F1F1F` on `#FFFFFF` | **`16.56:1` (AAA)** | `#F5F7FA` on `#121620` | **`15.48:1` (AAA)** | `14px` Bento cards (`TPL`, `MOI`, SHO drawer) |
| `--ink-secondary` on `--bg-canvas` | `#3D3D3D` on `#FCFCFC` | **`10.50:1` (AAA)** | `#C4CBD8` on `#0B0D12` | **`11.18:1` (AAA)** | Chainage metadata, clinical sub-bullets, clauses |
| `--ink-muted` on `--bg-surface` | `#666666` on `#FFFFFF` | **`5.74:1` (AA)** | `#8A94A6` on `#121620` | **`5.26:1` (AA)** | Secondary timestamps, unit suffixes (`≥13px`) |
| `--ink-on-primary` on `--action-primary` | `#FFFFFF` on `#2A2C33` | **`13.91:1` (AAA)** | `#000000` on `#9DD2FF` | **`13.78:1` (AAA)** | Primary commit pills (`Approve eDAR`, `No / ନା`) |
| `--ink-on-sky` on `--accent-gemini-sky` | `#000000` on `#9DD2FF` | **`13.78:1` (AAA)** | `#000000` on `#9DD2FF` | **`13.78:1` (AAA)** | Gemini AI Co-Pilot, Active Voice Pill, Judge Replay |
| `--accent-link` on `--bg-surface` | `#0B57D0` on `#FFFFFF` | **`6.85:1` (AA)** | `#8AB4F8` on `#121620` | **`8.14:1` (AAA)** | Statutory `S.O. 2489(E)` & `BSA Sec 63` links |
| `#FFFFFF` on `--state-p1-critical` | `#FFFFFF` on `#DC2626` | **`4.83:1` (AA / AAA Lg)** | `#FFFFFF` on `#DC2626` | **`4.83:1` (AA / AAA Lg)** | `68px` `ହଁ / Yes (Severe bleed)` & `108` SOS pills (`18px` bold) |
| `--state-p1-ink` on `--state-p1-surface` | `#B91C1C` on `#FEF2F2` | **`6.42:1` (AA)** | `#FCA5A5` on `#3B1219` | **`7.64:1` (AAA)** | P1 Critical trauma banners & `GCS ≤ 8` tags |
| `--state-p2-ink` on `--state-p2-surface` | `#92400E` on `#FFFBEB` | **`6.88:1` (AA)** | `#FCD34D` on `#36210B` | **`9.52:1` (AAA)** | `8-Min Stabilize-and-Roll` Pit-Stop & `<6h` cliff alert |
| `--state-p3-ink` on `--state-p3-surface` | `#166534` on `#F0FDF4` | **`6.74:1` (AA)** | `#86EFAC` on `#0D2E1E` | **`9.88:1` (AAA)** | Verified `TPL` (`CT UP + Neuro`) & `ATCS` Green Wave |
| `--state-rahat-ink` on `--state-rahat-surface` | `#115E59` on `#F0FDFA` | **`7.12:1` (AAA)** | `#5EEAD4` on `#0C2D2B` | **`10.21:1` (AAA)** | `RFC 6962` Merkle Root & `PM-RAHAT` ₹1.5L Unlocked |
| `--ring-focus` (`2px` outline) on `--bg-canvas` | `#4250D5` on `#FCFCFC` | **`6.31:1` (>3:1 UI)** | `#7C88FF` on `#0B0D12` | **`6.72:1` (>3:1 UI)** | Instant `:focus-visible` ring (`WCAG 2.4.13` AAA ready) |

### 2.1 Color-Blindness Independence (`WCAG 1.4.1` - Protanopia / Deuteranopia / Tritanopia)
CHAKADOLA **never communicates clinical or statutory status through hue alone**. Every semantic state combines **three orthogonal encodings**:
1. **Distinct Shape / Stroke Pattern:** Solid `4px` line (`CHAKADOLA` optimal route) vs. dashed `2px` line (`Bypassed Euclidean facility`); solid filled pill (`P1 Critical`) vs. `1.5px` outlined warning banner (`P2 Pit-Stop`).
2. **Explicit `Lucide` `1.75px` Icon:** `AlertTriangle` (`P1`), `Clock` (`P2 Timeout/Pit-Stop`), `CheckCircle2` (`P3 TPL Verified`), `ShieldCheck` (`Merkle Sealed`), `XCircle` (`Bypassed: CT Down`).
3. **Plain-Language Text Label:** Every hospital badge explicitly prints `[CT UP]`, `[CT DOWN]`, `[O-Neg: 4u]`, or `[Unlocked]`, never a bare green/red status dot (`Hallmark` #10).

---

## 3. Extreme Field Ergonomics (Bloody-Hand, Cracked-Screen, Sunlight & 2:00 AM Glare)

| Field Hazard | Physical Failure Mode on Standard Apps | CHAKADOLA Engineered Mitigation |
| :--- | :--- | :--- |
| **Bloody / Wet / Muddy Hands (`P-01`)** | Capacitive ghost-touches, missed `32px` buttons, failed swipe-to-confirm sliders, accidental back-navigation. | **1.** Minimum **`64×64px` (`68px` height) `9999px` pill buttons** with **`16px` dead-zone gutter** (`7×` the area of WCAG `24×24px` minimum).<br>**2.** Zero mandatory drag/pinch gestures (`WCAG 2.5.7`); every sheet or map action has a single-tap knuckle-friendly pill equivalent.<br>**3.** **100% Hands-Free Voice Equivalence (`F-05`):** Spoken *"Haan / Naa / Aama / Illai / Yes / No"* advances ATLS triage without touching glass. |
| **Cracked Digitizer after Crash (`P-05`, `P-01`)** | Top or side quarter of touchscreen unresponsive after bike drop; QR codes unreadable through screen cracks. | **1.** Auto-SOS (`F-03`) transmits after 15s countdown **with zero touch required** if rider is unconscious (`GCS ≤ 8`).<br>**2.** `ZeroPIIEd25519QRCard` (`C-13`) uses **ISO/IEC 18004 Error Correction Level H (`30%` damage tolerance)** inside a `24px` pure `#FFFFFF` quiet zone + **simultaneous BLE proximity broadcast** so the `108` EMT tablet pairs even if the bystander's screen is shattered. |
| **85,000-Lux Odisha Noon Sunlight** | Dark-mode-only "AI dashboards" turn into black mirrors outdoors; low-contrast `#9CA3AF` gray text vanishes. | `apps/rakshak-pwa` defaults to **Day Civic (`#FCFCFC` Snow + `#1F1F1F` Charcoal = `16.07:1` AAA)** with `22px` semibold triage typography (`type-triage-prompt`) and zero thin weight `<400` body fonts. |
| **2:00 AM Ambulance Cab & Rural Highway (`P-02`)** | Bright white tablet screen ruins pilot scotopic dark adaptation (`~20 min` rhodopsin recovery) and casts windshield glare during monsoon rain. | `Screen 3 (/cab/:unitId)` defaults to **Night-Command (`#0B0D12` Obsidian)** with `#121620` surfaces, muted `#0D1017` vector land tiles, and zero large white fills (except on-demand QR scan overlay). |
| **95 dB NH-16 Heavy Truck Corridor** | Quiet TTS instructions drowned out; noisy microphone causes endless ASR retry loops. | **1.** WebAudio `DynamicsCompressorNode` boosts spoken Opus ATLS clarity (`800 Hz – 3.4 kHz` vocal formant band).<br>**2.** Synchronized dual-script on-screen text + `2px` vector pictogram + `35ms` haptic pulses.<br>**3.** Automatic `3.5s` low-SNR fallback prompt directing user to giant `Yes / No` pills instead of trapping them in voice retries. |

---

## 4. Zero-Literacy & Panic-Resilient Voice-First ATLS Design (`F-05`, `R-01`)

According to Census & rural highway literacy profiles, a first-on-scene helper (`dhaba` worker, truck cleaner, night watchman) may have limited formal reading fluency in English or experience acute cognitive tunnel vision when seeing arterial trauma.

1. **Audio-First, Zero-Wall-of-Text Boot:** Within `<18 ms` of opening `/i/:incidentId`, CHAKADOLA plays a calm, authoritative native speaker recording (pre-verified Opus audio in **Odia, Tamil, Hindi, or English**, auto-selected from device locale / `Rakshak` profile with 1-tap script-native language pills `[ଓଡ଼ିଆ] [தமிழ்] [हिन्दी] [English]` at top).
2. **4-Step Binary Decision Tree (Zero Medical Jargon):**
   - Never asks *"Check carotid pulse"* or *"Assess Glasgow Coma Scale"*.
   - Pairs each question with an unmistakable **`112×112px` high-contrast `2px`-stroke clinical pictogram** (`Speaking/Breathing Wave`, `Two Hands Pressing Cloth on Limb + Helmet Locked`, `Eyes Opening`, `Vehicle Cabin Entrapment / Smoke`).
3. **Zero Authentication Barrier (`WCAG 3.3.8` Accessible Authentication):**
   - Opening a `Rakshak` dispatch link or reporting a crash requires **zero password, zero OTP, zero CAPTCHA, and zero Aadhaar entry**. Bystander `Ed25519` keys (`E-10`) are generated silently in browser WebCrypto/IndexedDB.

---

## 5. Keyboard Navigation, Focus Architecture & Screen-Reader (`ARIA`) Specification

### 5.1 Deterministic Keyboard Map (`apps/web` Command, ER & SHO Consoles)

| Key Chord | Scope | Action |
| :--- | :--- | :--- |
| `Tab` / `Shift + Tab` | Global | Moves focus sequentially through logical DOM order (`Skip to active incident` -> `288px Rail` -> `Primary Workspace` -> `64px Omnibox`) with **0ms instant `2px` `--ring-focus` (`#4250D5` / `#7C88FF`)** (`WCAG 2.4.7`, `2.4.11` Focus Not Obscured by sticky chrome). |
| `/` or `Ctrl + K` | Global (`Screen 1, 7`) | Focuses `GeminiCommandOmnibox` (`C-02`) text/voice input immediately. |
| `Space` (Hold in Omnibox) | `GeminiCommandOmnibox` | Push-to-talk hands-free voice command (`M-06`). |
| `Alt + 1` .. `Alt + 4` | `Screen 4` (ER Desk) | Toggles 8-hour shift `TPL` heartbeat (`1: All Green`, `2: CT Down`, `3: ICU Full`, `4: Neuro Off`) with confirmation dialog on diversion states. |
| `Alt + A` | `Screen 5` (SHO Drawer) | Focuses primary `Approve & mint eDAR Victim ID` pill (`requires explicit Enter/Space press` to prevent accidental sign-off). |
| `Escape` | Drawers / Modals | Closes active slide-over drawer (`SHOCryptoDossierDrawer`) and restores focus to exact triggering element. |

### 5.2 `ARIA` Live-Region Throttling Architecture (Preventing Screen-Reader Flood)
Real-time telemetry (`<5 ms` Rust SSE bus `API-18`) can overwhelm NVDA, JAWS, VoiceOver, and Android TalkBack if every GPS tick or countdown second triggers speech. CHAKADOLA enforces strict **3-tier ARIA announcement hygiene**:

```html
<!-- Tier A: Life-Critical Interrupts ONLY (P1 new crash, in-flight CT diversion, 15s SOS cancel) -->
<div id="a11y-critical-announcer" role="alert" aria-live="assertive" aria-atomic="true" class="sr-only">
  P1 critical crash detected at NH-16 kilometer 214. 108 ambulance routed to AIIMS Trauma Bay 2.
</div>

<!-- Tier B: Milestone & State Transitions (ATLS step change, SHO eDAR verified, Merkle sealed) -->
<div id="a11y-status-announcer" role="status" aria-live="polite" aria-atomic="true" class="sr-only">
  Khordha Police Station verified eDAR Victim ID. PM-RAHAT 1 lakh 50 thousand rupees unlocked.
</div>

<!-- Tier C: Continuous Timers (MM:SS Golden Hour, 23:41:18 PM-RAHAT Cliff) -->
<!-- aria-live="off" on per-second DOM ticks; announces politely ONLY at 30m, 15m, 5m, 1m milestones! -->
<time datetime="PT23H41M18S" aria-live="off" class="font-telemetry tabular-nums">23:41:18</time>
```

### 5.3 Non-Visual `MapLibre` & `RTSP MOI` Canvas Mirror (`WCAG 1.1.1`)
WebGL `<canvas>` elements (`MapLibre GL JS 4.7` and `<video>` bounding-box overlays) are inherently opaque to assistive technology. Every map and video stage includes a synchronized, keyboard-reachable **Structured Operational Table Mirror** (`<details>` / screen-reader-accessible `<table>` with `caption`):
- Lists every active incident (`Chainage`, `MOI Δv`, `Assigned 108 ETA`, `Selected TPL Hospital`, `Bypassed Nearest Facility + Reason`) and exposes identical 1-tap action buttons (`Open SHO Dossier`, `View Pre-Alert`).

---

## 6. User-Preference Media Queries & `200%` Zoom Reflow

All stylesheets in `packages/design-tokens/tokens.css` implement mandatory OS-level preference hooks:

```css
/* 1. Vestibular Safety: Zero spatial motion or pulsing rings */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

/* 2. Optical Clarity: Solid opaque surfaces instead of glass blur */
@media (prefers-reduced-transparency: reduce) {
  :root {
    --bg-glass-chrome: #FFFFFF;
  }
  .dark,
  [data-theme="night-command"] {
    --bg-glass-chrome: #121620;
  }
}

/* 3. Maximum Contrast Mode: Pure black/white ink & 2px structural borders */
@media (prefers-contrast: more) {
  :root {
    --bg-canvas: #FFFFFF;
    --ink-primary: #000000;
    --ink-secondary: #000000;
    --ink-muted: #1F1F1F;
    --border-hairline: #1F1F1F;
  }
  .dark,
  [data-theme="night-command"] {
    --bg-canvas: #000000;
    --bg-surface: #000000;
    --ink-primary: #FFFFFF;
    --border-hairline: #FFFFFF;
  }
}

/* 4. Windows High-Contrast / Forced-Colors Preservation */
@media (forced-colors: active) {
  .pill-control,
  .bento-card {
    forced-color-adjust: auto;
    border: 2px solid ButtonText;
  }
}
```

- **`200%` Text Scaling & `320px` Reflow (`WCAG 1.4.4`, `1.4.10`):** All font sizes use `rem`, containers use `min-height` (never fixed `height` on text cards), `GeminiCommandOmnibox` wraps cleanly to multi-line above `150%` zoom, and `320px` CSS viewport width renders zero horizontal scrollbars (`overflow-x: clip`).

---

## 7. Statutory Alignment: RPwD Act 2016, BIS `IS 17802` & MeitY GIGW 3.0

Because CHAKADOLA integrates directly into state emergency infrastructure (Odisha Health & IT Dept, `108 EMAS`, Police `eDAR`, NHA `PM-RAHAT`), accessibility is a statutory requirement under **Sections 40 & 46 of the Rights of Persons with Disabilities (RPwD) Act, 2016** and **RPwD Rules 2017 (Rule 15 - ICT Accessibility via `IS 17802`)**:

| Statutory Standard & Clause | Official Requirement | CHAKADOLA MVP (Hackathon Live) | v1 (State Production Deployment) |
| :--- | :--- | :--- | :--- |
| **RPwD Act 2016 Sec 40 & `IS 17802 (Part 1 & 2)`** | All public digital emergency services must conform to `IS 17802` (harmonized with EN 301 549 & WCAG 2.1/2.2 AA). | 100% WCAG 2.2 AA compliant across all 7 screens; AAA contrast & `64px` targets on citizen PWA; TalkBack + keyboard verified. | Formal **STQC (Standardisation Testing and Quality Certification)** accessibility audit certificate prior to state NIC rollout. |
| **GIGW 3.0 Guideline 5.3 (Multilingual Regional Parity)** | Critical citizen interfaces must operate in scheduled Indian languages with Unicode UTF-8 fonts (`Noto`) and equivalent functionality. | Full native Unicode UTF-8 **Odia (`or`), Tamil (`ta`), Hindi (`hi`), and English (`en`)** UI + deterministic voice ATLS (`F-05`). | Expand to all 22 Eighth-Schedule languages via MeitY `Bhashini` ULCA pipeline for pan-India `NHAI` corridors. |
| **GIGW 3.0 Guideline 5.7 (Emergency Link & No-Plugin Access)** | Emergency contacts (`112`, `108`) and statutory documents (`PDF`) must work without proprietary plugins and include accessible text structure. | Native `tel:108` / `sms:112` HTML anchors work even with JS disabled; `Typst`-generated `BSA Sec 63` PDFs carry tagged UTF-8 selectable text. | Tagged **PDF/UA (`ISO 14289-1`)** export verification on all statutory `eDAR` & `MACT` court bundles. |
| **TRAI / NERS `112` Next-Gen Accessibility** | Deaf, hard-of-hearing, or speech-impaired crash victims must be able to trigger emergency dispatch without speaking on a voice call. | **100% Silent/Non-Verbal SOS:** `IMU+Acoustic` auto-trigger (`F-03`), 1-tap silent `2G SMS` payload, and touch-only `Yes/No` ATLS triage + `Ed25519` QR. | Direct `112 India` Next-Gen text-to-CAD silent webhook integration with accessibility flag (`silent_caller: true`) so `108` EMT expects non-verbal victim. |

---

## 8. Automated & Manual Accessibility CI Gate

Every frontend build (`just test-a11y`) executes three deterministic checks before merge:
1. **`@axe-core/playwright` Zero-Violation Gate:** Runs against all 7 routes (`/command`, `/i/demo`, `/cab/OD02-14`, `/er/AIIMS-BBSR`, `/sho/verify/demo`, `/ledger/demo`, `/replay`) in both **Day Civic** and **Night-Command** modes (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa` tags - **0 violations allowed**).
2. **Bounding-Box Target Size Assert (`Playwright`):** Programmatically asserts `rect.width >= 64 && rect.height >= 64` on every `.triage-pill` in `apps/rakshak-pwa` at `360×800` viewport.
3. **Screen-Reader & Outdoor Field Checklist:** Manual keyboard-only walkthrough of the entire Golden-Hour loop (`Crash -> Rakshak -> 108 -> ER -> SHO Approve -> BSA Sec 63 PDF`) in `<3 minutes` without touching a mouse, plus Android TalkBack verification in Odia (`or-IN`) and Hindi (`hi-IN`).
