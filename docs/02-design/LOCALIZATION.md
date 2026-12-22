# LOCALIZATION & INDIC VOICE SPECIFICATION - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Competition: IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop `#1849206`, Theme 03) · Owner: Principal Design Systems & Indic UX Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [DESIGN.md](../../DESIGN.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](../01-product/PRD.md) · [DESIGN_SYSTEM](./DESIGN_SYSTEM.md) · [UI_SPEC](./UI_SPEC.md) · [ACCESSIBILITY](./ACCESSIBILITY.md) · [MODELS](../04-ai/MODELS.md)

---

## 1. Priority Languages & Strategic Corridor Rationale

In Indian highway trauma, English-only emergency software fails at the exact moment a crash happens: roadside first responders (`dhaba` owners, petrol-pump attendants, commercial truck drivers, rural youth) think, speak, and act in their mother tongue.

**CHAKADOLA (`ଚକାଡୋଳା`)** ships **four complete Tier-1 production locales in the Hackathon MVP** - honoring both our **Odisha NH-16 deployment ground** (PanIIT Odisha Summit 2027, Bhubaneswar) and **IIT Madras CoERS / Tamil Nadu's pioneering trauma ecosystem**:

| Rank | Locale Code | Native Script Label | Primary Personas & Corridor Coverage | Strategic & Operational Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **`or-IN` (`or`)** | **`ଓଡ଼ିଆ` (Odia)** | `P-01` (`30,000` Odisha STA `Rakshaks`), `P-02` (`1,360` Odisha `108 EMAS` crews), `P-04` (Odisha Police `eDAR` IOs) | Host-state emergency urgency: Odisha's crash fatality severity hit **`50.7` deaths per 100 crashes in 2025** (MoRTH Dec 2026) and faced the Oct 2026 `PM-RAHAT` `eDAR` police-delay crisis. Includes coastal (*Kataki/Khordha*) and western (*Sambalpuri/Kosali*) spoken affirmative/negative lexicons. |
| **2** | **`ta-IN` (`ta`)** | **`தமிழ்` (Tamil)** | Tamil Nadu `108` crews, `Innuyir Kaappom – Nammai Kaakkum 48` (`TAEI`) trauma nurses, NH-48 / NH-32 responders | Honors **IIT Madras CoERS & RBG Labs** and connects directly to Tamil Nadu's gold-standard `TAEI` trauma registry workflow + **IIT Madras Spring Lab (`Bhashini/IITM/TTS`)** speech synthesis. |
| **3** | **`hi-IN` (`hi`)** | **`हिन्दी` (Hindi)** | Interstate commercial truck drivers (`AIS-140` fleet on NH-16 Golden Quadrilateral), highway patrol, migrant workers | Over `60%` of long-haul multi-axle trucks traversing Odisha and Tamil Nadu are driven by Hindi-speaking crews; essential for national MoRTH `PM-RAHAT` & `Rah-Veer` scale. |
| **4** | **`en-IN` (`en`)** | **`English` (India)** | `P-03` (ER CMOs, neurosurgeons), `TMS 2.0` / `eDAR` statutory records, `BSA Section 63` court certificates | Standard clinical ATLS & statutory language in Indian tertiary medical colleges (`SCB Cuttack`, `AIIMS Bhubaneswar`, `RGGGH Chennai`) and bilingual secondary subtitle on field cards. |

- **v1 Production Expansion Roadmap (Post-Pilot):** Add **Telugu (`te-IN`)** and **Bengali (`bn-IN`)** first (completing 100% of the Chennai–Vijayawada–Bhubaneswar–Kolkata **NH-16 East Coast Corridor**), followed by all 22 Eighth-Schedule languages via MeitY `Bhashini` ULCA pipelines.

---

## 2. `i18n` Framework, Zero-Flash Detection & Dual-Script UX

### 2.1 Shared Dictionary & ICU MessageFormat Architecture
- **Single Source of Truth:** All translation catalogs live in `packages/shared-schemas/i18n/{or,ta,hi,en}.json` using strict **ICU MessageFormat** syntax, shared identically between `apps/web` (**`next-intl 3.26+`** with Next.js `15.1` App Router Server Components) and `apps/rakshak-pwa` (pre-bundled in the Vite `6.0` Workbox offline cache with **0 network waterfall**).
- **Compile-Time Key Parity Gate:** TypeScript strict union types guarantee that adding a key to `en.json` fails `tsc --noEmit` until `or.json`, `ta.json`, and `hi.json` provide verified translations (`0` raw fallback keys in UI).

```json
{
  "triage.step2.prompt": "ରକ୍ତ ଜୋରରେ ବାହାରୁଛି କି? ସଫା କପଡ଼ାରେ ଜୋରରେ ଚାପି ଧରନ୍ତୁ। ହେଲମେଟ୍ ଖୋଲନ୍ତୁ ନାହିଁ।",
  "er.blood.soft_lock": "{count, plural, =0 {O-Neg ଉପଲବ୍ଧ ନାହିଁ} one {# ୟୁନିଟ୍ O-Neg ୩୦ ମିନିଟ୍ ପାଇଁ ସଂରକ୍ଷିତ} other {# ୟୁନିଟ୍ O-Neg ୩୦ ମିନିଟ୍ ପାଇଁ ସଂରକ୍ଷିତ}}",
  "pm_rahat.cliff_remaining": "PM-RAHAT {amount} କ୍ୟାସଲେସ୍ ଅବଧି ଶେଷ ହେବାକୁ {hours} ଘଣ୍ଟା {minutes} ମିନିଟ୍ ବାକି"
}
```

### 2.2 Zero-Friction Locale Resolution Cascade
1. **Dispatch Deep-Link Override (`<0 ms`):** When `API-06` mobilizes a registered Odisha `Rakshak` (`E-09`), the SMS/WhatsApp PWA URL embeds their preferred tongue (`/i/INC-0109?lang=or`), booting directly into Odia audio and script.
2. **Corridor Geofence Default:** Unauthenticated bystander scans inside Odisha (`lat 17.8°–22.6° N, lon 81.3°–87.5° E`) default to **Odia + English dual-script**; scans inside Tamil Nadu default to **Tamil + English dual-script**.
3. **1-Tap Native-Script Top Pill Bar:** The top bar of `Screen 2` (`Rakshak` PWA) exposes four direct native-script pills - **`[ଓଡ଼ିଆ] [தமிழ்] [हिन्दी] [English]`** - never buried inside a globe icon dropdown and never labeled in English ("Odia") where a non-English reader cannot recognize their own language!

---

## 3. Indic Typography, Script Shaping & Vertical Line-Height (`1.70`) Tuning

### 3.1 Font Stack & Offline WOFF2 Subsetting
- **Font Family Chain (`--font-sans`):** `"Plus Jakarta Sans", "Noto Sans Oriya", "Noto Sans Tamil", "Noto Sans Devanagari", system-ui, sans-serif`.
- **Offline Tofu (`□□□`) Elimination:** Many budget ₹8,000 Android ROMs ship outdated or missing Odia glyph tables. `apps/rakshak-pwa` bundles `unicode-range`-subsetted WOFF2 files for `Noto Sans Oriya` (`~46 KB`), `Noto Sans Tamil` (`~38 KB`), and `Noto Sans Devanagari` (`~52 KB`) inside the Workbox precache manifest (`font-display: swap`).

### 3.2 Solving Odia Round Glyphs & Tamil Ascender Clipping
Indic Brahmic scripts have radically different vertical and horizontal bounding boxes compared to Latin `x-height`:
- **Odia (`Noto Sans Oriya` - `U+0B00–0B7F`):** Characterized by curved upper circular hoops (*Chhatra* - evolved historically from palm-leaf *Pothi* stylus writing) plus deep sub-baseline consonant *Phala* conjuncts (`୍ୟ`, `୍ର`, `୍ବ`, `୍ମ`, `୍ଲ`, e.g., `ସ୍ୱାସ୍ଥ୍ୟ`, `ରକ୍ତସ୍ରାବ`). Tight Latin `1.20–1.35` line-height slices off bottom *Phala* ligatures!
- **Tamil (`Noto Sans Tamil` - `U+0B80–0BFF`):** Features tall ascending/descending vowel loops (`இ`, `ஈ`, `ஊ`, `ழ`, `ௌ`) and **`28%–35%` wider horizontal word length** than equivalent English strings (e.g., `"Approve"` [7 chars] → `"ஒப்புதல் அளி"` [12 chars]).

CHAKADOLA enforces **five mandatory CSS layout invariants** for Indic scripts:

```css
/* 1. Generous 1.70 vertical leading & zero negative tracking on all Indic locales */
:lang(or),
:lang(ta),
:lang(hi) {
  line-height: 1.70 !important;
  letter-spacing: 0em !important;
  word-break: keep-all;
  overflow-wrap: break-word;
  font-synthesis-weight: none; /* Prevents muddy browser-faked bolding on complex conjuncts */
  font-feature-settings: "kern" 1, "liga" 1;
}

/* 2. Pill buttons use min-height + block padding (never fixed height + overflow:hidden) */
.pill-control {
  min-height: 44px;
  padding-block: 10px;
  padding-inline: 20px;
  text-transform: none; /* Never uppercase - breaks Unicode Indic rendering norms */
}

/* 3. Bloody-hand field pills expand gracefully for 35%-wider Tamil labels */
.triage-pill {
  min-height: 68px;
  padding-block: 14px;
  padding-inline: 18px;
}
```

---

## 4. The 3-Tier Hallucination-Free Multilingual Voice Pipeline (`F-05`, `M-06`, `R-01`)

A generative LLM freely synthesizing trauma first-aid in regional languages risks catastrophic clinical hallucination (e.g., mistranslating cervical immobilization into *"pull the rider out and remove the helmet"* - **`R-01`**). Conversely, cloud-only STT/TTS dies completely in rural NH-16 4G dead zones (**`R-07`**).

CHAKADOLA solves both with a **3-Tier Hybrid Voice Architecture**:

```mermaid
flowchart TD
    START["T0: Rakshak / Bystander Opens /i/:incidentId"] --> T1

    subgraph T1["TIER 1: Outbound Life-Critical ATLS Audio (<18 ms, 0% Hallucination)"]
        OPUS["<8 MB Pre-Verified Clinical Opus Prompt Bank (7.4 MB)\n(Odia, Tamil, Hindi, English x 4 ATLS Steps + Helmet/Bleed Warnings)\nCached in Workbox Service Worker -> WebAudio Playback"]
    end

    T1 --> LISTEN{"Inbound Bystander Voice Reply\n(Network & SNR Gate)"}

    LISTEN -- "Online (RTT < 1200ms)" --> T2
    LISTEN -- "Offline / 2G Dead Zone" --> T3
    LISTEN -- "SNR < 4 dB (95 dB Truck Horn)" --> TOUCH["Giant 68px Dual-Script Touch Pills\n(ହଁ/Yes · ନା/No · Repeat)"]

    subgraph T2["TIER 2: Online Sovereign Indic Speech (<380 ms)"]
        SARVAM["Sarvam AI: Saaras v3 (Code-Mixed ASR)\n+ Bulbul v2 (Dynamic ETA / Status TTS)"]
        BHASHINI["MeitY Bhashini ULCA: IndicConformer ASR\n+ Bhashini/IITM/TTS (IIT Madras Spring Lab)"]
        GEMINI["Gemini 2.5 Flash Live (M-04)\n(Command & ER CMO Multimodal Co-Pilot ONLY)"]
    end

    subgraph T3["TIER 3: 100% Offline Edge CPU Speech (<140 ms)"]
        ONNX["onnxruntime-web / sherpa-onnx WASM SIMD\nQuantized INT8 IndicConformer-600M / Slot Spotter\n(Haan/Naa/Aama/Illai/Yes/No/Repeat/108)"]
    end

    T2 & T3 & TOUCH --> FSM["LangGraph Deterministic ATLS Clinical FSM (M-05)\nUpdates E-04 TriageAssessment -> Rust Router (F-06)"]
```

### 4.1 Tier-by-Tier Engineering Specification

| Voice Tier | Direction & Scope | Models & Providers (`M-06`, `M-04`) | Payload / Latency | Clinical Safety Guarantee (`R-01`) |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1 (Locked Clinical Outbound)** | **Outbound** ATLS trauma questions & bleeding/airway instructions (`Screen 2`) | Surgeon-reviewed native studio recordings encoded in **24 kbps VoIP Opus** (`4 langs × 14 clips = 7.4 MB` total in Service Worker) | **`<18 ms`** local playback (`0` bytes over network) | **100% deterministic.** Zero LLM token generation ever touches patient-facing first-aid instructions. |
| **Tier 2 (Online Sovereign Indic)** | **Inbound** code-mixed bystander speech (`Screen 2`) + **Dynamic Status TTS** (`"108 ambulance 6 min away"`) + **ER/Command Co-Pilot** (`Screen 1, 4`) | **Primary Indic:** **Sarvam AI `Saaras v3`** (STT) & **`Bulbul v2`** (TTS) + **MeitY `Bhashini` (`IndicConformer` + `Bhashini/IITM/TTS`)**.<br>**Command Co-Pilot:** **Gemini 2.5 Flash Live** (`Vertex AI asia-south1`). | **`240–380 ms`** streaming WebSocket / REST chunk | Inbound ASR output is mapped strictly into bounded `Pydantic 2.10` clinical enum slots (`YES | NO | UNCLEAR | REPEAT`); free text cannot alter state-machine graph edges. |
| **Tier 3 (Offline Rural Dead-Zone)** | **Inbound** local voice slot capture when `navigator.onLine == false` (`R-07`) | **`onnxruntime-web` (WASM SIMD INT8)** acoustic keyword/slot classifier distilled from `AI4Bharat IndicConformer` (`or`, `ta`, `hi`, `en` binary/control lexicon) | **`<140 ms`** on `Snapdragon 680` CPU | Operates with **zero cell tower** alongside giant `68px` `ହଁ / ନା` touch pills and `160-byte` 2G SMS fallback. |

---

## 5. Verified Clinical, Highway & Statutory Multilingual Glossary

Medical and statutory terms must be translated into **idiomatic, instant-comprehension everyday speech** (including dialectal and code-mixed spoken variants recognized by `M-06`), never stiff dictionary Sanskritizations that confuse a panicked roadside helper:

| Concept / Slot ID | English (`en-IN`) | Odia (`or-IN` - `ଓଡ଼ିଆ`) | Tamil (`ta-IN` - `தமிழ்`) | Hindi (`hi-IN` - `हिन्दी`) | Spoken ASR Variants Captured (`M-06`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Affirmative (`SLOT_YES`)** | `Yes` | **`ହଁ`** (*Haan*) | **`ஆமாம்`** (*Aamaam*) | **`हाँ`** (*Haan*) | `haan`, `han`, `agyan` (Odia polite `ଆଜ୍ଞା`), `hau` (`ହଉ`), `aama`, `sari`, `ji haan`, `yes` |
| **Negative (`SLOT_NO`)** | `No` | **`ନା`** (*Naa*) | **`இல்லை`** (*Illai*) | **`नहीं`** (*Nahin*) | `na`, `naahin` (`ନାହିଁ`), `nai` (Western Odia `ନାଇଁ`), `illa`, `vendam`, `nahi`, `no` |
| **Repeat Audio (`SLOT_REPEAT`)** | `Repeat audio` | **`ପୁଣି କୁହନ୍ତୁ`** | **`மீண்டும் சொல்லவும்`** | **`फिर से बोलें`** | `puni kuhantu`, `au thare`, `thirumba sollu`, `phir se`, `repeat` |
| **Helmet Spine Warning (`R-01`)** | `Do NOT remove helmet` | **`ହେଲମେଟ୍ ଜମା ଖୋଲନ୍ତୁ ନାହିଁ`** | **`ஹெல்மெட்டைக் கழற்ற வேண்டாம்`** | **`हेलमेट बिल्कुल न उतारें`** | Locked outbound Tier-1 Opus warning whenever `2W` crash detected |
| **Direct Bleed Tamponade** | `Press clean cloth firmly on wound` | **`କ୍ଷତ ଉପରେ ସଫା କପଡ଼ା ଜୋରରେ ଚାପି ଧରନ୍ତୁ`** | **`காயத்தின் மேல் சுத்தமான துணியை அழுத்திப் பிடிக்கவும்`** | **`घाव पर साफ कपड़ा ज़ोर से दबाकर रखें`** | Avoids clinical jargon like *"tourniquet"* or *"hemostasis"* |
| **Airway / Breathing Check** | `Are they speaking or breathing?` | **`ସେ କଥା କହୁଛନ୍ତି କିମ୍ବା ନିଶ୍ୱାସ ନେଉଛନ୍ତି କି?`** | **`அவர் பேசுகிறாரா அல்லது மூச்சு விடுகிறாரா?`** | **`क्या वे बोल रहे हैं या साँस ले रहे हैं?`** | Maps directly to ATLS Step `A/B` |
| **Vehicle Entrapment (`VEERA`)** | `Trapped inside vehicle / smoke` | **`ଗାଡ଼ି ଭିତରେ ଫସି ରହିଛନ୍ତି / ଧୂଆଁ`** | **`வாகனத்திற்குள் சிக்கியுள்ளார் / புகை`** | **`गाड़ी में फँसे हैं / धुआँ निकल रहा है`** | Triggers CoERS `VEERA` extrication unit (`F-12`) |
| **Good Samaritan Legal Shield** | `Protected by law · Zero police ID` | **`ଆଇନ ଦ୍ୱାରା ସୁରକ୍ଷିତ · ପୋଲିସକୁ ନାମ/ଫୋନ୍ ଦିଆଯିବ ନାହିଁ`** | **`சட்டப் பாதுகாப்பு உண்டு · காவல்துறைக்கு உங்கள் தகவல் தரப்படாது`** | **`कानूनी सुरक्षा प्राप्त · पुलिस को नाम/फ़ोन नहीं दिया जाएगा`** | Directly counters `33%` bystander police-harassment fear (`Breakdown 3`) |

---

## 6. Indian Numbering, `₹` Lakh Format, NH Chainage & `IST` Conventions

All numeric, monetary, geospatial, and temporal formatting is centralized in `packages/shared-schemas/formatters/india-locale.ts`:

### 6.1 Mandatory Indian Digit Grouping (`Lakh` / `Crore` via `en-IN`)
Western thousand-million grouping (`₹150,000`) is **strictly forbidden** in Indian statutory schemes (`PM-RAHAT` and `Rah-Veer`). CHAKADOLA enforces `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })`:

| Value | Forbidden Western Output | Required CHAKADOLA UI Output | Localized Spoken TTS Output (`Bulbul v2` / `IITM TTS`) |
| :--- | :--- | :--- | :--- |
| `PM-RAHAT` Cashless Cap | ~~`₹150,000`~~ / ~~`INR 150K`~~ | **`₹1,50,000`** (or **`₹1.50 Lakh`** in badges) | **Odia:** *"ଦେଢ଼ ଲକ୍ଷ ଟଙ୍କା"* · **Tamil:** *"ஒன்றரை லட்சம் ரூபாய்"* · **Hindi:** *"एक लाख पचास हज़ार रुपये"* |
| `Rah-Veer` Good Samaritan DBT | ~~`$300`~~ / ~~`25000 Rs`~~ | **`₹25,000`** | **Odia:** *"ପଚିଶ ହଜାର ଟଙ୍କା"* · **Tamil:** *"இருபத்தைந்தாயிரம் ரூபாய்"* · **Hindi:** *"पच्चीस हज़ार रुपये"* |
| National Annual Crash Deaths (2025) | ~~`184,769`~~ | **`1,84,769`** | Grouped in Indian `2-2-3` system (`1,84,769`) |

### 6.2 Western Arabic Numeral Lock (`0–9`) for Emergency Clarity
Even when UI copy is set to Odia (`ଓଡ଼ିଆ`), Tamil (`தமிழ்`), or Hindi (`हिन्दी`), **all emergency phone numbers, countdown timers, chainage markers, and blood unit counts MUST render in standard `0–9` numerals (`numberingSystem: "latn"`)** - never native script digits (`୧୦୮` or `१०८`) - because `108`, `112`, vehicle plates (`OD-02-BX-4918`), and ER monitors universally use `0–9` across interstate trauma teams.

### 6.3 NHAI Highway Chainage & `IST` Statutory Timestamps
- **Highway Chainage Standard:** Formatted per NHAI / CoERS `eDAR` engineering convention: **`NH-16 KM 214+400 (LHS · Tangi–Khordha)`** (Kilometer post `214` + `400` meters, carriageway side explicit so `108` ambulances never enter the wrong median cut!).
- **Statutory Timestamps (`BSA 2023 Section 63` & `S.O. 2489(E)`):**
  - Stored internally as NTP-synchronized `ISO-8601 UTC` (`2027-01-08T20:44:03.112Z`).
  - Displayed across all Indian operator screens in explicit **`IST` (`Asia/Kolkata`, `UTC+05:30`)** with 24-hour unambiguous clinical clock: **`09 Jan 2027, 02:14:03 IST`** (milliseconds `.112` shown on `RFC 6962` Merkle audit leaves).

---

## 7. Translation Quality Assurance & Clinical Sign-Off Workflow

1. **Zero Unreviewed Machine Translation on Clinical Strings:** All `triage.*` and `safety.*` strings in `or.json`, `ta.json`, and `hi.json` are back-translated and verified by native-speaking trauma/first-aid reviewers before audio recording into the Tier-1 Opus bank (`R-01`).
2. **Visual Pseudolocalization Overflow Test (`just test-i18n`):** Playwright renders `Screen 2` (`360×800`) and `Screen 5` (`360×800`) across all 4 locales (`or`, `ta`, `hi`, `en`) at `100%` and `150%` font zoom, asserting zero horizontal overflow (`scrollWidth <= clientWidth`) and zero clipped ascenders/descenders.
3. **Offline Airplane-Mode Verification:** Playwright switches Chromium context to `context.setOffline(true)` after initial PWA visit and verifies that switching between `ଓଡ଼ିଆ`, `தமிழ்`, `हिन्दी`, and `English` plays all 4 deterministic ATLS Opus audio prompts and renders subsetted `Noto Sans` glyphs with zero failed network requests.
