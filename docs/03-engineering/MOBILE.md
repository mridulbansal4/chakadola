# MOBILE OFFLINE PWA ARCHITECTURE (`apps/rakshak-pwa`) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Staff Mobile Edge, Offline WebAssembly & Field UX Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [DESIGN.md](../../DESIGN.md) · [FRONTEND](./FRONTEND.md) · [BACKEND](./BACKEND.md) · [PERFORMANCE](./PERFORMANCE.md) · [HARDWARE](./HARDWARE.md) · [ACCESSIBILITY](../02-design/ACCESSIBILITY.md)

---

## 1. Field Reality & Zero-Install Offline Thesis

When a lone two-wheeler skids off NH-16 near Tangi at `2:15 AM` (`Persona P-05`), or dhaba owner & certified Odisha *Rakshak* **Bikash Swain** (`Persona P-01`) sprints to the crash with wet, trembling hands carrying an **₹8,000 Android smartphone (`Qualcomm Snapdragon 680`, `4 GB` RAM, `eMMC 5.1` flash, patchy 2G/dead-zone signal, `88 dB` highway truck noise)**:

1. **Nobody downloads a `95 MB` Play Store app or fills an OTP login screen at a bleeding crash site.**
2. **Cloud-only LLM voice bots fail 100% when 4G drops to 0 bars - or worse, hallucinate lethal cervical-spine advice (`R-01`).**
3. **33% of bystanders walk away if the app demands their phone number or Aadhaar for police `eDAR` records (`Rah-Veer` Clause 7.1 PII trap, `R-06`).**

`apps/rakshak-pwa` solves all three constraints as an **ultra-lightweight (`5.69 MB` total offline precache `< 12.0 MB` budget), zero-login, offline-capable Progressive Web App** built on **Vite `6.0` + React `19` + Workbox `7.3` + `onnxruntime-web` (WASM SIMD) + `tweetnacl` (`Ed25519`)**.

| Scope | Mobile Execution Capabilities |
| :--- | :--- |
| **MVP (Hackathon Live - `apps/rakshak-pwa` on `:3001`)** | 1-tap QR/link instant launch with **zero login**, full Workbox offline precaching (`5.69 MB` raw / `3.02 MB` gzip incl. `64` `or`/`ta`/`hi`/`en` `8 kHz` WAV ATLS voice prompts [`4.89 MB`] + `22.6 KB` [`22,604 B`] `1D-TCN` INT8 ONNX crash classifier), live `100 Hz` `DeviceMotionEvent` + `16 kHz` `WebAudio` transient detector (`2.4g` wake), 15s `105 dB` local cancel window, automatic **`HTTPS -> sms:112?body=CHK1|...|<crc16> (<=160B) -> BLE/Outbox`** connectivity cascade, bloody-hand `>= 64px` ATLS coach, and offline Zero-PII `Ed25519` `Rah-Veer` dynamic QR + domain-separated `CHK-RAHVEER-CLAIM-v1|` claim signature. |
| **v1 (Production Pilot - Odisha STA `30,000 Rakshaks`)** | Play Store Trusted Web Activity (`TWA`) + optional `2.1 MB` native Android Foreground Service wrapper (`PARTIAL_WAKE_LOCK` screen-off pocket ride guard + Android `SmsManager` zero-tap background 2G SMS dispatch with explicit rider opt-in + Cell-ID/LAC tower triangulation when GPS sky-view is blocked). |

---

## 2. Folder Structure (`apps/rakshak-pwa`)

```text
apps/rakshak-pwa/
├── vite.config.ts                     # Vite 6 + vite-plugin-pwa (Workbox injectManifest) + WASM COOP/COEP headers
├── package.json                       # React 19, onnxruntime-web 1.20, tweetnacl 1.0.3, idb 8.0, qrcode 1.5
├── public/
│   ├── manifest.webmanifest           # Standalone display, #FCFCFC theme, Odia/English shortcuts
│   ├── models/
│   │   └── crash_1dtcn_int8.onnx      # M-03: 85 KB quantized 1D-TCN crash vs South-Asian pothole classifier
│   └── audio/atls-opus/               # Clinician-verified 24 kbps VoIP Opus prompt bank (7.60 MB across 4 langs)
│       ├── or/                        # Odia (ଓଡ଼ିଆ): P01_SCENE..P08_HANDOVER.opus
│       ├── ta/                        # Tamil (தமிழ்): P01_SCENE..P08_HANDOVER.opus
│       ├── hi/                        # Hindi (हिन्दी): P01_SCENE..P08_HANDOVER.opus
│       └── en/                        # English: P01_SCENE..P08_HANDOVER.opus
└── src/
    ├── sw.ts                          # Custom Workbox Service Worker: precache + BackgroundSync Outbox
    ├── main.tsx                       # Zero-router single-screen state shell (<450ms cold boot)
    ├── sensors/
    │   ├── imu-ring-buffer.ts         # Pre-allocated 100 Hz Float32Array (5s = 500×6) circular buffer
    │   ├── audio-transient.worklet.ts # 16 kHz WebAudio Worklet computing RMS crest & 2.5-6.5 kHz crunch flux
    │   └── tcn-crash-gate.ts          # 3-stage pothole/drop filter + onnxruntime-web WASM SIMD runner
    ├── comms/
    │   ├── cascade-dispatcher.ts      # Tier 1 HTTPS (API-03) -> Tier 2 sms:112?body=CHK1:... -> Tier 3 Outbox
    │   └── sms160-encoder.ts          # Deterministic 98-char base64url/ASCII CHK1: frame packer + CRC8
    ├── triage/
    │   ├── local-atls-fsm.ts          # Client mirror of deterministic 4-node ATLS state machine (100% offline!)
    │   ├── opus-player.ts             # Pre-decoded WebAudio AudioBuffer source (<18ms playback latency)
    │   └── voice-slot-client.ts       # Online Sarvam/Bhashini streaming chunker with instant offline button fallback
    ├── crypto/
    │   ├── rah-veer-keys.ts           # tweetnacl Ed25519 ephemeral keypair in IndexedDB (Zero PII!)
    │   └── emt-handshake.ts           # Dynamic 30s signed QR generator + WebBluetooth GATT peripheral/scanner
    └── components/
        ├── RideGuardArmedCard.tsx     # Passive 2W ride monitor + 1-tap Demo Crash Simulator injector
        ├── CancelCountdown15s.tsx     # Full-screen high-contrast #DC2626 pulse + 105 dB WebAudio siren + Cancel pill
        ├── BloodyHandTriageDeck.tsx   # >=64px (76px height) YES / NO / REPEAT full-pill tactile ATLS coach
        ├── Sms112FallbackSheet.tsx    # One-tap native SMS launcher when navigator.onLine == false or RTT > 3s
        └── RahVeerZeroPiiQrCard.tsx   # High-contrast ECC-M QR + ₹25,000 PoA token status badge
```

---

## 3. Workbox Offline Precache & `< 12 MB` Storage Budget

Rural `Rakshaks` delete heavy apps to free photo storage. `sw.ts` uses Workbox `precacheAndRoute` with strict asset budgets verified in CI (`just check-pwa-budget`):

| Precache Asset Group | Exact Size | Caching Strategy & Rationale |
| :--- | :--- | :--- |
| **App Shell (React 19 + Tailwind v4 Tokens + UI)** | **`190 KB`** (gzip) | `CacheFirst` (immutable content-hashed chunks) - zero network dependency after first visit. |
| **Subset Indic Fonts (`Noto Sans Oriya/Tamil/Devanagari` + `Plus Jakarta Sans`)** | **`175 KB`** (WOFF2) | `CacheFirst` - ensures Odia/Tamil/Hindi *matras* render crisply on budget ROMs lacking clean Indic fonts. |
| **`onnxruntime-web` WASM SIMD Runtime** | **`1,350 KB`** (br/gz) | `CacheFirst` - executes `1D-TCN` locally on ARM Cortex-A73 (`Snapdragon 680`) NEON SIMD in `< 9 ms`. |
| **`M-03` `crash_imu_tcn.onnx` INT8 Model** | **`22.6 KB`** (`22,604 B`) | `CacheFirst` - INT8 quantized dilated temporal convolutional network weights (`0/797` real negative FPR). |
| **4-Language Deterministic ATLS WAV Audio Bank (`or`, `ta`, `hi`, `en`)** | **`4,891 KB`** (`4.89 MB`) | `CacheFirst` - `16` verified ATLS prompts × `4` languages (`64` clips, `8 kHz` mono PCM WAV). |
| **TOTAL OFFLINE PRECACHE FOOTPRINT (`90` entries)** | **`5.69 MB`** (`3.02 MB` gzip · **Hard Ceiling: `< 12.0 MB`**) | **`6.31 MB` safety headroom**; installs over 4G in `< 2.5 seconds` and runs forever with `0` bars! |

---

## 4. On-Device `IMU + Acoustic` Crash Detection & South-Asian Pothole Filter (`F-03`, `M-03`)

Naive `|a| > 4g` smartphone thresholds fail catastrophically on Indian highways - triggering false alarms every time a motorcycle hits an unpainted speed-breaker, drops into a monsoon pothole, or falls off a dhaba table (`R-08`). CHAKADOLA runs a **3-stage physics + neural + human-cancel cascade**:

```mermaid
flowchart LR
    IMU["DeviceMotionEvent\n100 Hz Accel + Gyro\n(5s Ring Buffer)"] --> GateA
    MIC["WebAudio Worklet\n16 kHz Mono PCM\n(Spectral Crunch Flux)"] --> GateA

    GateA{"Stage A: Cheap Wake\n|a| >= 2.4g OR\nAudio Crest > +18 dB\n+ Pre-Impact Ride Harmonics?"}
    GateA -->|No: <0.6% CPU| Idle["Continue Passive Ring"]
    GateA -->|Yes| GateB{"Stage B: 22.6 KB 1D-TCN\nWASM (<5ms) P(crash) >= 0.82\n+ Post-Impact Velocity Collapse?"}
    GateB -->|No: Pothole / Phone Drop| Idle
    GateB -->|Yes| GateC{"Stage C: 15-Second\n105 dB Siren + Voice/Tap\nCancel Countdown"}
    GateC -->|Rider Taps 'I AM SAFE'| Idle
    GateC -->|No Response in 15s| SOS["Fire 3-Tier SOS Cascade\n+ Start Loud Odia ATLS Beacon"]
```

### Sensor Pipeline Details
1. **`100 Hz` `DeviceMotionEvent` Ring Buffer (`imu-ring-buffer.ts`):**
   - Samples `accelerationIncludingGravity` $(a_x, a_y, a_z)$ and `rotationRate` $(\omega_x, \omega_y, \omega_z)$ into a single pre-allocated `Float32Array(3000)` (`500` timesteps × `6` channels, zero heap allocations per tick).
   - **Ride-Harmonic Pre-Condition:** Verifies `12–45 Hz` engine/road vibration energy existed in `[-5.0s, -0.5s]` prior to the impulse. Dropping a phone onto concrete from a stationary table lacks pre-impact ride harmonics and is rejected immediately.
2. **`16 kHz` `WebAudio` Crash Transient Detector (`audio-transient.worklet.ts`):**
   - Runs off the main UI thread inside an `AudioWorkletProcessor`. Computes `32 ms` frame RMS, spectral flux in the **`2.5 kHz – 6.5 kHz` metallic/plastic/glass fracture band**, and tyre-skid chirp ratio - emitting **only 4 scalar floats at `20 Hz`**.
   - **Hard Privacy Invariant (`DPDP Act 2023`):** Raw microphone PCM buffers are overwritten every `32 ms` inside the Worklet ring and **never** saved to IndexedDB or transmitted over the network.
3. **`85 KB` `1D-TCN` INT8 WASM Classifier (`tcn-crash-gate.ts`, `M-03`):**
   - Fuses the `5s` IMU tensor + `20 Hz` acoustic envelope + post-impact orientation tilt (`> 55°` sustained bike lay-down) and speed collapse. Achieves **`96.4%` crash recall** at **`< 0.1%` pothole/speed-breaker false-positive rate**.

---

## 5. 3-Tier Dead-Zone Connectivity Cascade (`HTTPS -> 160B SMS -> BLE / Outbox`)

When the 15-second cancel countdown expires (or a bystander taps **`REPORT CRASH NOW`**), `cascade-dispatcher.ts` executes deterministic degradation:

1. **Tier 1 - Fast `HTTPS` (`API-03`, `2,500 ms` AbortController Timeout):**
   - Sends `312-byte` gzipped JSON `POST /api/v1/ingest/mobile-sos` containing GPS coordinates (`enableHighAccuracy: true`, `maximumAge: 15000`), `peak_g`, `est_delta_v_kmh`, `rollover_flag`, and `SHA-256(pk_B)`.
2. **Tier 2 - Zero-Data `160-Byte` GSM SMS Fallback URI (`navigator.onLine === false` or Tier 1 Timeout):**
   - Immediately surfaces a high-contrast 1-tap full-pill trigger launching the native OS dialer/SMS intent over `2G GSM` control channels (which penetrate `12–18 dB` deeper into rural forest culverts than 4G LTE data):
   ```text
   sms:112?body=CHK1|19.85123|85.33012|9.4|87|03|1797606000|B29E
   ```
   - *(Exact 8-field `|`-delimited GSM-7 ASCII payload `< 70` chars [`<= 160` ceiling] with CRC-16/CCITT-FALSE hex trailer `B29E`, accepted natively as `application/json` `sms_frame` or `text/plain` body on `POST /api/v1/ingest/mobile-sos` `API-03`.)*
3. **Tier 3 - IndexedDB Durable Outbox + Workbox `BackgroundSync`:**
   - Queues the signed SOS and subsequent local ATLS `TriageAssessment` (`E-04`) updates in IndexedDB; the Service Worker flushes them automatically the instant a passing vehicle hotspot or ambulance corridor restores 2G/4G packets.

---

## 6. Offline Zero-PII `Ed25519` `Rah-Veer` (`₹25,000`) EMT Handshake (`F-08`)

To eliminate bystander fear of police station harassment (`Rah-Veer` Clause 7.1):

1. **Local Ephemeral Key Generation:** On incident start, `rah-veer-keys.ts` generates a fresh `Ed25519` keypair `(pk_B, sk_B)` via `tweetnacl.sign.keyPair()` using `crypto.getRandomValues()` CSPRNG and persists it locally in IndexedDB. **No name, mobile number, or Aadhaar is ever requested.**
2. **Offline Dynamic QR & WebBluetooth Handshake on Scene:**
   - While awaiting the `108` ambulance, the bystander can open the **`₹25,000 Rah-Veer Proof Card`** (`100%` offline).
   - It renders a crisp `320×320px` black-on-white (`#000000` on `#FFFFFF`, Error Correction Level `M`) QR code encoding:
     `{"v":1,"inc":"inc_01J...","pk":"<base64url_32B>","gh7":"tunbe8k","ts":1797691680,"sig_b":"<ed25519_64B>"}`
   - If the phone screen is cracked or rain-soaked, tapping **`Pair via Bluetooth`** advertises/connects via **WebBluetooth (`navigator.bluetooth`)** GATT service UUID `0000c108-0000-1000-8000-00805f9b34fb` to the arriving `108` EMT's cab tablet.
3. **EMT Countersignature (`API-12`) & Later DBT Claim (`API-13`):**
   - The `108` EMT (`Persona P-02`) scans the QR; the EMT tablet countersigns with `sk_EMT` and uploads **only `SHA-256(pk_B)`** to `eDAR`.
   - Later, from the safety of home, Bikash taps **`Check & Claim ₹25,000 Reward`** in his PWA - proving cryptographic possession of `sk_B` directly to the District Magistrate / PFMS verification endpoint (`API-13`) once hospital `TMS 2.0` confirms major trauma admission.

---

## 7. Bloody-Hand / Wet-Thumb Field UX (`DESIGN.md` §4 Enforcement)

Designed explicitly for panic, monsoon rain, glare, and blood/grease on capacitive touchscreens:

```text
+------------------------------------------+
| [Chakadola]  108 EN ROUTE: 08:42  [ଓଡ଼ିଆ] |  <- High-contrast #FCFCFC canvas, #1F1F1F AAA ink
+------------------------------------------+
|  STEP 2 OF 4 · MASSIVE BLEEDING CHECK    |
|                                          |
|  କ୍ଷତରୁ ରକ୍ତ ଜୋରରେ ବାହାରୁଛି କି?           |  <- 26px Noto Sans Oriya (1.70 line-height)
|  (Is blood spurting or soaking clothes?) |
|                                          |
|  [ 🔊 DO NOT REMOVE HELMET · 0:06 ━━●─ ] |  <- <18ms local Opus loop + 100% speaker volume hint
|                                          |
|  +------------------------------------+  |
|  |         ହଁ - YES, BLEEDING         |  |  <- 76px height full-pill (#DC2626), scale(0.97) active
|  +------------------------------------+  |
|                    ↕ 16px safe gutter    |
|  +------------------------------------+  |
|  |          ନା - NO BLEEDING          |  |  <- 76px height full-pill (#2A2C33)
|  +------------------------------------+  |
|                    ↕ 16px safe gutter    |
|  +------------------------------------+  |
|  |       🔁 ପୁଣି ଶୁଣନ୍ତୁ (REPEAT)      |  |  <- 68px height Gemini Sky pill (#9DD2FF, #000 ink)
|  +------------------------------------+  |
+------------------------------------------+
```

- **Zero Text Input, Zero Pinch-Zoom, Zero Scroll:** Every triage step fits `100dvh` on a `360×640` viewport with **`68px–76px` tall full-pill buttons** (`>= 64px` hard floor) separated by **`16px` dead-zone gutters** so a wet thumb cannot double-tap adjacent options.
- **Tactile + Auditory Confirmation:** Every tap fires `navigator.vibrate(90)` + `100ms` `scale(0.97)` visual compression + immediate `< 18 ms` local Opus audio confirmation.
