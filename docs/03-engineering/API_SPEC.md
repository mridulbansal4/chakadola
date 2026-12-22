# API SPECIFICATION - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Distributed Systems & DPI API Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](./ARCHITECTURE.md) · [DATA_MODEL](./DATA_MODEL.md) · [INTEGRATIONS](./INTEGRATIONS.md) · [OpenAPI 3.1](../../api/openapi.yaml) · [SECURITY_ARCHITECTURE](../06-security-compliance/SECURITY_ARCHITECTURE.md)

---

## 1. Transport, Versioning & Idempotency Conventions

- **Base URLs:**
  - Unified Gateway / Agentic Orchestrator (`services/agent-orchestrator`): `http://localhost:8080/api/v1` (Prod: `https://api.chakadola.in/api/v1` on GCP Cloud Run `asia-south1`)
  - Direct Rust High-Rate Telemetry Ingestor & SSE Bus (`crates/chakadola-ingestor`): `http://localhost:8081/api/v1`
  - Internal Rust Solver & Crypto Engine (`crates/chakadola-router` + `chakadola-crypto`): `http://localhost:8082/internal/v1` (proxied externally via `:8080/api/v1`)
- **URI Versioning:** Explicit `/api/v1/...` path prefix; additive non-breaking fields preserve `v1` compatibility.
- **Content Types:** `application/json; charset=utf-8` (with `multipart/form-data` or base64 Opus frames supported on `API-04`, `text/event-stream` on `API-18`, and `application/geo+json` on `API-16`).
- **Timestamps & Identifiers:** All timestamps are **RFC 3339 UTC** (`2026-12-18T14:58:12.410Z`); primary keys use monotonic **`UUIDv7`** (`0193d9c4-...`); spatial points follow **WGS 84 (`EPSG:4326`)**.
- **Idempotency (`Idempotency-Key` Header):** Mandatory on all state-mutating `POST` calls (`API-01..API-03`, `API-08`, `API-10..API-13`). Keys are cached for `24 hours` so offline-to-online PWA retries (`R-07`) never double-dispatch `108` ambulances or mint duplicate `PM-RAHAT` cases.

---

## 2. Authentication, RBAC Scopes & Rate Limits

| Security Scheme | Header / Mechanism | Scopes / Actors | Rate Limit (Token Bucket) |
| :--- | :--- | :--- | :--- |
| **`mTLS + EdgeHMAC`** | `X-Edge-Device-Id` + `X-Chakadola-HMAC-SHA256` / mTLS cert | `edge:rtsp` (`API-01`), `vltd:ais140` (`API-02`) | `50,000 req/s` global (`API-02`), `500 req/s` per camera (`API-01`) |
| **`Ed25519DetachedSig`** | `X-Ed25519-Pubkey` + `X-Ed25519-Signature` (`RFC 8032`) | Zero-PII Bystander / `Rakshak` PWA (`P-01`: `API-03`, `API-04`, `API-12`, `API-13`) | `30 req/min` per ephemeral pubkey / IP |
| **`BearerJWT` (`RS256`)** | `Authorization: Bearer <jwt>` | `emt:108` (`P-02`), `er:cmo` (`P-03`), `police:sho` (`P-04`), `cmd:ops`, `judge:sim` | `600 req/min` per authenticated session |

---

## 3. RFC 9457 Problem Details Error Catalog

All `4xx` / `5xx` responses conform to **RFC 9457 (`application/problem+json`)**:

```json
{
  "type": "https://api.chakadola.in/errors/entropy-quorum-insufficient",
  "title": "Physical Crash Entropy Quorum Insufficient for Automated PM-RAHAT Pre-Auth",
  "status": 422,
  "detail": "Incident 0193d9c4-7a12-7b40-9e11-44a8b12c9001 has only 1 unverified manual trigger; >=2 orthogonal physical signals or 108 EMT geo-signed arrival required (Risk R-05).",
  "instance": "/api/v1/pm-rahat/preauth",
  "error_code": "CHKD_ERR_QUORUM_422",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736"
}
```

| HTTP Status | `error_code` | Trigger Condition |
| :--- | :--- | :--- |
| `400` | `CHKD_ERR_AIS140_CRC` | Malformed `AIS-140` `$PVT`/`$EPB` frame or CRC-16 checksum mismatch (`API-02`). |
| `401` | `CHKD_ERR_AUTH_INVALID` | Expired JWT, invalid mTLS client cert, or failed `Ed25519` signature verification. |
| `403` | `CHKD_ERR_SCOPE_DENIED` | Valid token lacks required role scope (e.g., non-SHO attempting `API-11` `police-approve`). |
| `409` | `CHKD_ERR_SOFTLOCK_CONFLICT` | Requested trauma bay or last `O-Negative` unit just locked by higher-acuity incident (`API-08`). |
| `422` | `CHKD_ERR_QUORUM_422` | Staged-crash guard (`R-05`) rejected single-source uncorroborated `PM-RAHAT` / `Rah-Veer` claim. |
| `429` | `CHKD_ERR_RATE_LIMIT` | Token-bucket burst exceeded (`Retry-After` header included). |
| `503` | `CHKD_ERR_UPSTREAM_DEGRADED` | External sandbox/DPI timeout; response includes cached fallback decision where safe. |

---

## 4. Complete Endpoint Catalog (`API-01` through `API-18`)

### `API-01` - `POST /api/v1/ingest/rtsp-moi`
- **Feature / Entity:** `F-01`, `F-14` → `E-01`, `E-02`, `E-12`, `E-13` · **Auth:** `mTLS + EdgeHMAC` (`edge:rtsp`) · **SLO:** `p95 < 18 ms`
- **Purpose:** Submits edge/CCTV `YOLO11s` + homography crash kinematics (`M-01`, `M-02`), `PP-OCRv4` ANPR (`M-07`), and GCS WORM URI of the RAM-redacted clip.

```json
// Request
{
  "camera_or_sensor_id": "NH16-OMC-TANGI-CAM04",
  "captured_at_utc": "2026-12-18T14:58:11.920Z",
  "ntp_synced": true,
  "lat": 20.048112,
  "lon": 85.471204,
  "chainage_nh": "NH-16 Km 364+200 LHS (Tangi)",
  "delta_v_kmh": 54.6,
  "peak_g": 18.4,
  "rollover_flag": false,
  "ejection_flag": true,
  "fire_smoke_flag": false,
  "entrapment_flag": false,
  "offending_vrn_anpr": "OD02BX4819",
  "faces_plates_redacted_in_ram": true,
  "redacted_clip_gcs_uri": "gs://chakadola-worm-mumbai/2026/12/18/inc_tangi_364_redacted.mp4",
  "sha256_digest": "5e9d41b3c7710a28f440e912a87b331c90f4112e76d55a01bc993e1a4420f812"
}
```

```json
// Response (201 Created)
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "evidence_id": "0193d9c4-7a19-7d01-8b21-1180c2f40088",
  "deduplicated_existing": false,
  "predicted_iss_tier": "CRITICAL_25_PLUS",
  "status": "DETECTED",
  "dpdp_legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY",
  "merkle_leaf_index": 1042,
  "merkle_root_hash": "8f3c4e91a02d77b618c4590ef12a98b7701d4c3e669a2f08d112b3a9c4e5f701"
}
```

---

### `API-02` - `POST /api/v1/ingest/ais140`
- **Feature / Entity:** `F-02` → `E-03`, `E-01`, `E-12` · **Auth:** `mTLS + EdgeHMAC` (`vltd:ais140`) · **SLO:** `p99 < 1.8 ms` (Rust `:8081`)
- **Purpose:** Ingests raw Odisha STA `AIS-140` `$EPB`/`$PVT` ASCII frames; fuses into an existing `CrashIncident` if within `150m × 90s`.

```json
// Request
{
  "source_gateway": "ODISHA_STA_VLTD_TAP",
  "raw_ascii_frame": "$,EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1*67"
}
```

```json
// Response (202 Accepted)
{
  "packet_id": 9088412,
  "packet_type": "EPB",
  "alert_id": 19,
  "alert_label": "COLLISION_OR_TILT_IMPACT",
  "fused_incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "parse_latency_us": 412,
  "raw_frame_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
}
```

---

### `API-03` - `POST /api/v1/ingest/mobile-sos`
- **Feature / Entity:** `F-03` → `E-01`, `E-12`, `E-13` · **Auth:** `Ed25519DetachedSig` or SMS Gateway HMAC · **SLO:** `p95 < 25 ms`
- **Purpose:** Accepts offline PWA `1D-TCN` `IMU + Acoustic` crash detections (`M-03`) after the 15-second cancel window, or decoded `160-byte` 2G GSM SMS payloads.

```json
// Request
{
  "transport_channel": "HTTPS_PWA",
  "lat": 20.048140,
  "lon": 85.471190,
  "peak_g": 8.7,
  "pre_impact_speed_kmh": 62.0,
  "acoustic_crash_prob": 0.94,
  "tcn_crash_confidence": 0.97,
  "cancel_window_15s_elapsed": true,
  "ephemeral_pubkey_hex": "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"
}
```

```json
// Response (201 Created)
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "deduplicated_existing": true,
  "trigger_sources": ["RTSP_MOI", "AIS140_EPB", "MOBILE_IMU_ACOUSTIC"],
  "initial_atls_opus_prompt_id": "OR_ATLS_Q1_CONSCIOUS_NO_HELMET_REMOVAL",
  "status": "RAKSHAK_MOBILIZED"
}
```

---

### `API-04` - `POST /api/v1/incidents/{incident_id}/triage/voice`
- **Feature / Entity:** `F-05` (`M-05`, `M-06`) → `E-04` · **Auth:** `Ed25519DetachedSig` / Signed Session Link · **SLO:** `p95 < 520 ms` (ASR) / `<18 ms` (Button Tap)
- **Purpose:** Advances the `LangGraph` deterministic 4-question ATLS state machine via Odia/Tamil/Hindi voice audio OR bloody-hand `YES / NO / REPEAT` button tap; returns **only** a pre-verified Opus prompt ID (0% LLM-generated clinical advice, `R-01`).

```json
// Request
{
  "current_fsm_node": "ATLS_Q1_RESPONSIVENESS_AIRWAY",
  "language_code": "or",
  "button_override": null,
  "audio_opus_base64": "T2dnUwACAAAAAAAAAAB..."
}
```

```json
// Response (200 OK)
{
  "triage_id": "0193d9c5-1102-7a80-b221-8812f0c31904",
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "asr_engine_used": "SARVAM_SAARAS_V3",
  "transcript_redacted": "ନା ଭାଇ, ବେହୋସ୍ ଅଛନ୍ତି, ମୁଣ୍ଡରୁ ବହୁତ ରକ୍ତ ବାହାରୁଛି",
  "extracted_clinical_state": {
    "airway_status": "COMPROMISED",
    "hemorrhage_severe": true,
    "gcs_proxy_unconscious": true,
    "entrapped": false,
    "shock_index_est": 1.28,
    "syndromic_vector": {"airway": 0.92, "bleed": 0.88, "tbi": 0.91, "spine": 0.70, "entrap": 0.05}
  },
  "next_fsm_node": "ATLS_ACT_DIRECT_PRESSURE_JAW_THRUST",
  "deterministic_opus_prompt_id": "OR_ATLS_ACT_02_PRESSURE_NO_HELMET_PULL",
  "deterministic_display_copy_local": "ହେଲମେଟ୍ ଖୋଲନ୍ତୁ ନାହିଁ! ସଫା କପଡ଼ାରେ କ୍ଷତ ଉପରେ ଜୋରରେ ଚାପି ଧରନ୍ତୁ।"
}
```

---

### `API-05` - `POST /api/v1/incidents/{incident_id}/route`
- **Feature / Entity:** `F-06` (`M-08`) → `E-08` · **Auth:** `BearerJWT` (`cmd:ops` / `emt:108` / internal) · **SLO:** `p99 < 4.0 ms` (Rust `:8082`)
- **Purpose:** Runs `CapacitatedSurvivalSolver` over NH-16 `OSRM` travel times + live `CoERS TPL` (`E-05`) + `e-RaktKosh` blood (`E-06`), evaluating the **Two-Tier 8-Min Airway Stabilize-and-Roll Pit-Stop** (`R-02`).

```json
// Request
{
  "ambulance_unit_id": "OD-108-ALS-042",
  "force_recompute": true
}
```

```json
// Response (200 OK)
{
  "decision_id": "0193d9c5-3390-7c44-9012-77a19b2e4500",
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "solver_latency_ms": 2.68,
  "euclidean_nearest_hfr": "IN0410000182",
  "euclidean_nearest_name": "Khordha District Headquarters Hospital",
  "survival_prob_euclidean": 0.3120,
  "stabilize_pitstop_hfr": "IN0410000214",
  "stabilize_pitstop_name": "Tangi Community Health Centre (8-Min Airway Hold)",
  "pitstop_hold_cap_seconds": 480,
  "selected_optimal_hfr": "IN0410000009",
  "selected_optimal_name": "AIIMS Bhubaneswar Trauma & Neuro Centre",
  "survival_prob_chakadola": 0.7415,
  "eta_pitstop_seconds": 540,
  "eta_definitive_seconds": 2040,
  "bypass_reasons": [
    "BYPASSED_IN0410000182_CT_SCANNER_DOWN",
    "BYPASSED_IN0410000182_NO_NEUROSURGEON_ON_CALL",
    "INSERTED_8MIN_AIRWAY_PITSTOP_IN0410000214_COMPROMISED_AIRWAY_DEF_GT_20M"
  ],
  "soft_lock_expires_at": "2026-12-18T15:29:00Z"
}
```

---

### `API-06` - `POST /api/v1/incidents/{incident_id}/rakshak-dispatch`
- **Feature / Entity:** `F-04` → `E-09` · **Auth:** `BearerJWT` (`cmd:ops` / auto-trigger) · **SLO:** `p95 < 35 ms`
- **Purpose:** Queries `rstar` in-memory spatial index for the 3 nearest active Odisha `Rakshaks` within `≤1.5 km` and dispatches zero-login PWA deep links.

```json
// Request
{
  "radius_meters": 1500,
  "max_responders": 3,
  "preferred_languages": ["or", "hi"]
}
```

```json
// Response (200 OK)
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "mobilized_count": 3,
  "responders": [
    {"rakshak_id": "OD-RAK-KHD-0419", "distance_meters": 310, "eta_walk_run_seconds": 95, "channel": "PWA_PUSH_AND_WHATSAPP"},
    {"rakshak_id": "OD-RAK-KHD-0882", "distance_meters": 740, "eta_walk_run_seconds": 180, "channel": "PWA_PUSH_AND_SMS"},
    {"rakshak_id": "OD-RAK-KHD-1024", "distance_meters": 1190, "eta_walk_run_seconds": 260, "channel": "WHATSAPP"}
  ],
  "zero_login_pwa_url": "https://pwa.chakadola.in/s/0193d9c4-7a12?t=eyJhbGciOiJFZERTQSJ9..."
}
```

---

### `API-07` - `POST /api/v1/hospitals/{hfr_id}/tpl-heartbeat`
- **Feature / Entity:** `F-10` (`R-03`) → `E-05`, `E-12` · **Auth:** `BearerJWT` (`er:cmo`) · **SLO:** `p95 < 25 ms`
- **Purpose:** 1-tap 8-hour ER nursing/CMO shift `CoERS TPL` status update; any diversion (`ct_functional=false` or `icu_ventilators_free=0`) appends a SHA-audited `HOSPITAL_DIVERSION_LOGGED` Merkle leaf.

```json
// Request
{
  "ct_functional": true,
  "neurosurgeon_on_call": true,
  "ortho_on_call": true,
  "icu_ventilators_free": 4,
  "ot_available": true,
  "shift_nurse_or_cmo_code": "CMO-AIIMS-BBSR-SHIFT-B"
}
```

```json
// Response (200 OK)
{
  "hfr_id": "IN0410000009",
  "tpl_tier": "LEVEL_1",
  "last_heartbeat_at": "2026-12-18T14:55:00Z",
  "next_pulse_due_at": "2026-12-18T22:55:00Z",
  "diversion_merkle_logged": false
}
```

---

### `API-08` - `POST /api/v1/hospitals/{hfr_id}/pre-alert`
- **Feature / Entity:** `F-10` → `E-05`, `E-06`, `E-08`, `E-12` · **Auth:** `BearerJWT` (`cmd:ops` / `emt:108`) · **SLO:** `p95 < 40 ms`
- **Purpose:** Atomically places a 30-minute Trauma-Bay + `O-Negative` / `PRBC` blood soft-lock (`SELECT ... FOR UPDATE SKIP LOCKED`) and pushes the 15-min-ahead Gemini structured MIST clinical brief to the ER Trauma Desk.

```json
// Request
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "decision_id": "0193d9c5-3390-7c44-9012-77a19b2e4500",
  "ambulance_unit_id": "OD-108-ALS-042",
  "role": "DEFINITIVE_TRAUMA_CENTRE",
  "reserve_o_neg_units": 2,
  "reserve_ventilator": true
}
```

```json
// Response (201 Created)
{
  "soft_lock_id": "SL-AIIMS-99201",
  "hfr_id": "IN0410000009",
  "expires_at_utc": "2026-12-18T15:29:00Z",
  "o_neg_units_reserved": 2,
  "mist_er_brief": "M: 54.6 km/h 2W rear-impact ejection (NH-16 Tangi) | I: Suspected severe TBI (unconscious) + scalp hemorrhage | S: SI ~1.28, Airway compromised (8m BVM pit-stop at Tangi CHC) | T: Direct pressure, C-spine neutral, ETA 34m",
  "merkle_leaf_index": 1045
}
```

---

### `API-09` - `POST /api/v1/uhi/blood-stock/search`
- **Feature / Entity:** `F-06` → `E-06` · **Auth:** `BearerJWT` (`cmd:ops` / `er:cmo`) · **SLO:** `p95 < 450 ms`
- **Purpose:** Executes ABDM UHI `nic2008:86906` (`e-RaktKosh`) signed Beckn `Ed25519` discovery across corridor blood banks.

```json
// Request
{
  "lat": 20.048112,
  "lon": 85.471204,
  "radius_km": 45,
  "blood_groups": ["O_NEG", "B_POS"],
  "component": "PRBC",
  "min_units": 2
}
```

```json
// Response (200 OK)
{
  "beckn_domain": "nic2008:86906",
  "beckn_transaction_id": "bkn-tx-0193d9c5-8810",
  "facilities": [
    {"facility_id": "IN0410000009", "name": "AIIMS Bhubaneswar Blood Centre", "o_neg_prbc_units": 6, "b_pos_prbc": 18, "ffp_units": 24, "synced_at": "2026-12-18T14:50:00Z"},
    {"facility_id": "IN0410000001", "name": "SCB Medical College Blood Bank Cuttack", "o_neg_prbc_units": 9, "b_pos_prbc": 31, "ffp_units": 40, "synced_at": "2026-12-18T14:48:00Z"}
  ]
}
```

---

### `API-10` - `POST /api/v1/pm-rahat/preauth`
- **Feature / Entity:** `F-07` (`R-05`) → `E-11` · **Auth:** `BearerJWT` (`er:cmo` / `cmd:ops`) · **SLO:** `p95 < 350 ms`
- **Purpose:** Verifies physical sensor quorum ($\ge 2$ proofs), queries `VAHAN` for MVAF bucket (`INSURED | HIT_AND_RUN | UNINSURED`), registers provisional `S.O. 2489(E)` stabilization cover on NHA `TMS 2.0`, and dispatches the 90-second 1-tap approval card to the jurisdictional Police SHO (`P-04`).

```json
// Request
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "receiving_hfr_id": "IN0410000009",
  "tms_patient_reg_id": "TMS2-PMR-OD-2026-771920",
  "life_threatening_48h_window": true
}
```

```json
// Response (201 Created)
{
  "case_id": "0193d9c4-9901-7c10-a002-91f20e114420",
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "tms_patient_reg_id": "TMS2-PMR-OD-2026-771920",
  "jurisdiction_ps_code": "OD_KHD_TANGI_014",
  "mvaf_account_bucket": "INSURED",
  "vahan_insurer_code": "NIA_190100",
  "cap_inr": 150000,
  "case_status": "PROVISIONAL_STABILIZATION",
  "deadline_24h_48h_utc": "2026-12-20T14:58:12Z",
  "dc_escalation_scheduled_utc": "2026-12-19T08:58:12Z",
  "entropy_quorum_satisfied": ["RTSP_MOI_SHA256", "AIS140_EPB_CRC16", "MOBILE_IMU_TCN"]
}
```

---

### `API-11` - `POST /api/v1/pm-rahat/{case_id}/police-approve`
- **Feature / Entity:** `F-07` → `E-11`, `E-12` · **Auth:** `BearerJWT` (`police:sho`) · **SLO:** `p95 < 180 ms`
- **Purpose:** 1-tap Police SHO cryptographic sign-off minting the verified `eDAR Victim ID` and unlocking the full ₹1,50,000 7-day surgical package on NHA `TMS 2.0` in `<5 minutes`.

```json
// Request
{
  "sho_officer_id": "OD-POL-SHO-KHD-014",
  "edar_victim_id": "EDAR-OD-2026-88412-V1",
  "verification_note": "Verified multi-sensor NH-16 Km 364 RTSP + AIS-140 collision proof"
}
```

```json
// Response (200 OK)
{
  "case_id": "0193d9c4-9901-7c10-a002-91f20e114420",
  "edar_victim_id": "EDAR-OD-2026-88412-V1",
  "case_status": "POLICE_VERIFIED_ACTIVE",
  "police_verified_at": "2026-12-18T15:01:44Z",
  "elapsed_from_crash_seconds": 212,
  "tms2_cashless_unlocked_inr": 150000,
  "merkle_leaf_index": 1046,
  "merkle_root_hash": "c4092a117e5b8803d14f6629a003e1b87c45d92011a4f783b2c690e1a5549d20"
}
```

---

### `API-12` - `POST /api/v1/rah-veer/poa-handshake`
- **Feature / Entity:** `F-08` (`R-06`) → `E-10`, `E-12` · **Auth:** `BearerJWT` (`emt:108`) + `Ed25519` Payload Sigs · **SLO:** `p95 < 12 ms` (Rust `:8082`)
- **Purpose:** Verifies the dual `Ed25519` scene handover handshake between Bystander (`P-01`) and arriving `108` EMT (`P-02`), storing **only** `SHA-256(pk_B)` (`0` PII exposed to police!).

```json
// Request
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "bystander_ephemeral_pubkey_hex": "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
  "emt_unit_id": "OD-108-ALS-042",
  "handover_geohash7": "tgs7x9q",
  "handover_timestamp_utc": "2026-12-18T15:07:10Z",
  "bystander_ed25519_sig": "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00",
  "emt_ed25519_sig": "4f8c11b2a0947d8120e331c9a8410f2290d11c48a77b309e12f4480c91a33b05192e77a1c0498b3211d0f948e221a7c4509b11e38a720d49c112a8f033e10904"
}
```

```json
// Response (201 Created)
{
  "poa_token_id": "0193d9c6-5501-7e22-8109-33f901a4c210",
  "ephemeral_pubkey_hash": "6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b",
  "logged_to_edar_zero_pii": true,
  "rah_veer_eligible_pending_cmo": true,
  "merkle_leaf_index": 1047
}
```

---

### `API-13` - `POST /api/v1/rah-veer/verify-claim`
- **Feature / Entity:** `F-08` → `E-10` · **Auth:** `Ed25519DetachedSig` (DM / PFMS DBT Portal) · **SLO:** `p95 < 15 ms`
- **Purpose:** Cryptographically verifies `sk_B` ownership via domain-separated challenge-response (`CHK-RAHVEER-CLAIM-v1|{poa_token_id}|{pfms_challenge_nonce}`) after the hospital CMO confirms life-threatening trauma admission, authorizing the **₹25,000 `Rah-Veer` DBT payout** without police station letterhead harassment.

```json
// Request
{
  "poa_token_id": "0193d9c6-5501-7e22-8109-33f901a4c210",
  "bystander_ephemeral_pubkey_hex": "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
  "pfms_challenge_nonce": "PFMS-OD-2026-NONCE-99812",
  "challenge_ed25519_sig": "71c409a811e2b7740d912f33a8109c44e2190b77a312d094f8812c30a941b22019f448e110c729a381d440f921a77c309b114e82a709d31c448f012e99a30401"
}
```

```json
// Response (200 OK)
{
  "verified": true,
  "poa_token_id": "0193d9c6-5501-7e22-8109-33f901a4c210",
  "rah_veer_eligible": true,
  "reward_amount_inr": 25000,
  "cmo_major_trauma_certified": true,
  "pfms_settlement_attestation_jwt": "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9..."
}
```

---

### `API-14` - `GET /api/v1/incidents/{incident_id}/merkle-proof`
- **Feature / Entity:** `F-09` → `E-12` · **Auth:** `BearerJWT` (`police:sho` / `er:cmo` / `cmd:ops`) · **SLO:** `p95 < 20 ms`
- **Purpose:** Returns the full **RFC 6962 `SHA-256` Merkle audit chain** (`T0 -> T4`), inclusion proof hashes, and signed **`BSA 2023 Section 63(4)(c)` Part A & B statutory PDF 1.4** URL rendered in `<1 ms` (`114 µs`) by `crates/chakadola-crypto`.

```json
// Response (200 OK)
{
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "tree_size": 1048,
  "current_root_hash": "f190a4427c81e309d224b718a903f1c884e2109d77a3b204c91e882a044f1902",
  "node_ed25519_pubkey": "3b6a27bcceb6a42d62a3a8d02a6f0d73653215771de243a63ac048a18b59da29",
  "bsa_sec63_pdf_url": "https://api.chakadola.in/api/v1/artifacts/bsa63/0193d9c4-7a12.pdf",
  "leaves": [
    {"leaf_index": 1042, "event_type": "T0_CRASH_DETECTED", "payload_sha256": "5e9d41b3...", "created_at_utc": "2026-12-18T14:58:12Z"},
    {"leaf_index": 1044, "event_type": "T1_RAKSHAK_ARRIVED", "payload_sha256": "a1129f04...", "created_at_utc": "2026-12-18T14:59:44Z"},
    {"leaf_index": 1045, "event_type": "T3_ER_SOFTLOCK_ADMITTED", "payload_sha256": "77c091e2...", "created_at_utc": "2026-12-18T14:59:58Z"},
    {"leaf_index": 1046, "event_type": "T4_EDAR_POLICE_VERIFIED", "payload_sha256": "d09144a8...", "created_at_utc": "2026-12-18T15:01:44Z"}
  ]
}
```

---

### `API-15` - `POST /api/v1/corridor/preempt`
- **Feature / Entity:** `F-12` (`R-09`) → `E-14` · **Auth:** `BearerJWT` (`emt:108` / `cmd:ops`) · **SLO:** `p95 < 15 ms`
- **Purpose:** Requests a bounded `45s` `ATCS` traffic-signal green-wave extension (`300m` ambulance lookahead) + optional CoERS `VEERA` hydraulic extrication trigger.

```json
// Request
{
  "ambulance_id": "OD-108-ALS-042",
  "incident_id": "0193d9c4-7a12-7b40-9e11-44a8b12c9001",
  "junction_id": "BBSR-ATCS-KHANDAGIRI-J04",
  "distance_to_junction_meters": 285,
  "phase_requested": "NB_THROUGH_GREEN_EXT",
  "ttl_seconds": 45,
  "trigger_veera_extrication": false
}
```

```json
// Response (201 Created)
{
  "lease_id": "0193d9c7-0019-7a11-9420-12a88c4f0011",
  "junction_id": "BBSR-ATCS-KHANDAGIRI-J04",
  "plc_conflict_interlock_verified": true,
  "granted_at": "2026-12-18T15:24:10Z",
  "ttl_seconds": 45
}
```

---

### `API-16` - `GET /api/v1/export/sanjaya-geojson`
- **Feature / Entity:** `F-15` → `E-01`, `E-02`, `E-08` · **Auth:** `BearerJWT` (`cmd:ops`) · **Query:** `?corridor=NH-16&days=30`
- **Purpose:** Exports anonymized `RFC 7946` GeoJSON comparing kinematic `MOI` vs. clinical survival delta for CoERS `Sanjaya` & Odisha `RATH`.

```json
// Response (200 OK - application/geo+json)
{
  "type": "FeatureCollection",
  "metadata": {"schema": "COERS_SANJAYA_RATH_MOI_V1", "corridor": "NH-16"},
  "features": [
    {
      "type": "Feature",
      "geometry": {"type": "Point", "coordinates": [85.4712, 20.0481]},
      "properties": {
        "chainage_nh": "NH-16 Km 364+200 LHS (Tangi)",
        "delta_v_kmh": 54.6,
        "ejection_flag": true,
        "predicted_iss_tier": "CRITICAL_25_PLUS",
        "survival_gain_vs_euclidean": 0.4295,
        "roadside_hazard_hypothesis": "UNPROTECTED_MEDIAN_OPENING_REAR_IMPACT"
      }
    }
  ]
}
```

---

### `API-17` - `POST /api/v1/simulator/replay`
- **Feature / Entity:** `F-13` (`R-10`, CoERS Rule 03) → Full Pipeline · **Auth:** `BearerJWT` (`judge:sim` / local open in `just demo`)
- **Purpose:** Triggers a deterministic split-screen replay of bundled `CADP` crash clips + NH-16 blackspots comparing **Legacy Euclidean `108` + 24h `PM-RAHAT` Timeout** vs. **CHAKADOLA Capacitated `TPL` + `<5-Min` Pre-Auth**.

```json
// Request
{
  "scenario_id": "NH16_TANGI_NIGHT_2W_TBI_CT_DOWN",
  "cadp_clip_id": "cadp_000412_night_highway_2w",
  "monte_carlo_iterations": 500
}
```

```json
// Response (200 OK)
{
  "replay_run_id": "SIM-20261218-NH16-001",
  "legacy_euclidean": {
    "first_hospital": "Khordha DHH (CT Down)",
    "double_transfer_delay_minutes": 42.0,
    "definitive_ot_arrival_minutes": 58.4,
    "pm_rahat_timeout_risk_pct": 19.3,
    "mean_survival_prob": 0.312
  },
  "chakadola_orchestrated": {
    "pitstop_hospital": "Tangi CHC (8-Min Airway Stabilize-and-Roll)",
    "definitive_hospital": "AIIMS Bhubaneswar Trauma OT (CT + O-Neg Soft-Locked)",
    "definitive_ot_arrival_minutes": 34.0,
    "airway_secured_minutes": 9.0,
    "pm_rahat_verified_minutes": 3.5,
    "mean_survival_prob": 0.742
  }
}
```

---

### `API-18` - `GET /api/v1/stream/events`
- **Feature / Entity:** Real-Time Command Bus · **Auth:** `BearerJWT` or Signed Session Query Token · **SLO:** `<5 ms` Rust fan-out
- **Purpose:** Server-Sent Events (`text/event-stream`) + WebSocket upgrade (`ws://localhost:8081/api/v1/stream/events`) streaming live operational state transitions (`incident.created`, `triage.updated`, `route.solved`, `pm_rahat.police_verified`, `corridor.green_wave`).

```text
id: evt_1046
event: pm_rahat.police_verified
data: {"incident_id":"0193d9c4-7a12-7b40-9e11-44a8b12c9001","case_id":"0193d9c4-9901-7c10-a002-91f20e114420","edar_victim_id":"EDAR-OD-2026-88412-V1","elapsed_sec":212,"cap_inr":150000,"merkle_root":"c4092a11..."}
```

---

## 5. Outbound Signed Webhooks (`CHAKADOLA -> Government DPI Rails`)

Every outbound webhook carries `X-Chakadola-Webhook-Id`, `X-Chakadola-Timestamp`, and `X-Chakadola-Ed25519-Signature` with exponential retry (`1s, 2s, 4s, 15s, 60s`):

1. **`webhook.edar.provisional_crash`** → NICSI `eDAR` endpoint: pushes multi-sensor `MOI`, encrypted `VRN`, Zero-PII `SHA-256(pk_B)`, and `BSA Sec 63` PDF link.
2. **`webhook.tms2.pm_rahat_unlock`** → NHA `TMS 2.0`: pushes verified `edar_victim_id` + `mvaf_account_bucket` (`S.O. 2489(E)` Clause 6.8).
3. **`webhook.cad112.dispatch`** → Odisha `112 NERS` / `108 EMAS` & CoERS `VEERA`: pushes `geom_point`, pit-stop + definitive `ABDM HFR` route, and hydraulic extrication flag.
4. **`webhook.atcs.signal_lease`** → Bhubaneswar/Cuttack Smart-City `ATCS` gateway: pushes `300m` `GREEN_EXTENSION_REQUEST` with `45s` auto-expiring TTL.
