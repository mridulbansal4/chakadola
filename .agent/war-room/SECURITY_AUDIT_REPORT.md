# CHAKADOLA (`ଚକାଡୋଳା`) — Full-Stack Security, Privacy & Reliability Audit Report

- **Audit ID:** `TASK-52` (`sec-auditor`)
- **Methodology:** Source-first Trust-Boundary & Taint Analysis (`/security-audit`) + Autonomous Fixability Classification (`/gsd-audit-fix`)
- **Repository:** `g:\chakadola`
- **Canonical Reference Contracts:** `SECURITY.md`, `CLAUDE.md`, `docs/00-overview/PROJECT_BRIEF.md`, `docs/06-security-compliance/THREAT_MODEL.md`
- **Statutory & Regulatory Benchmarks:** `DPDP Act 2023 Sec 7(f) & Sec 8`, `Motor Vehicles Act Sec 134A` (`Rah-Veer`), `PM-RAHAT S.O. 2489(E)` (`2026-06-02`), `Bharatiya Sakshya Adhiniyam (BSA) 2023 Sec 63`, `CERT-In Directions (28 Apr 2022)`, `CoERS Hackathon Rules 02 & 03`

---

## 1. Executive Summary & Verification Evidence

A full-stack, source-first audit was conducted across all three runtime planes and infrastructure manifests of **CHAKADOLA**:
1. **Rust Hot-Path Crates:** `crates/chakadola-ingestor` (`:8081` HTTP + `:9140` raw AIS-140 TCP), `crates/chakadola-router` (`:8082`), and `crates/chakadola-crypto` (RFC 6962 Merkle ledger, `Ed25519`, `Rah-Veer`, `BSA Sec 63` PDF 1.4).
2. **Python Clinical, Vision & Orchestration Services:** `services/vision-moi` (`:8083`) and `services/agent-orchestrator` (`:8080` public API gateway, `ClinicalTriageFSM`, `PMRahatOrchestrator`, `M-09`/`M-10`, PostGIS persistence).
3. **Client Surfaces, Containers, CI/CD & Cloud IaC:** `apps/web` (`:3000` Next.js 16 Command Console), `apps/rakshak-pwa` (`:3001` offline Vite/Nginx PWA), all 6 service `Dockerfile`s, `docker-compose.yml`, `.dockerignore`, `.github/workflows/*.yml`, and `infra/terraform-gcp/*.tf`.

### Build, Lint, Test & Secret-Scan Verification

| Check | Command / Scope | Outcome |
|---|---|---|
| **Rust Workspace Clippy (`-D warnings`)** | `cargo +stable-x86_64-pc-windows-gnu clippy --workspace --all-targets --locked -- -D warnings` | **PASS (`EXIT 0`, 0 warnings)** across all library, binary, and test targets |
| **Rust Workspace Unit, Integration & Property Tests** | `cargo +stable-x86_64-pc-windows-gnu test --workspace --locked` | **PASS (`EXIT 0`, 100% passing)** across `chakadola-crypto`, `chakadola-ingestor`, and `chakadola-router` (`proptest` + integration suites) |
| **Repository & Git History Secret Scan** | Regex scan matching `.gitleaks.toml` (`AIza...`, `sk-proj-...`, `sk-ant-...`, `eyJ...` JWTs, PEM blocks, `.env*`, `*.tfstate*`) across working tree and `git log --all --full-history` | **PASS (0 leaked secrets)**. `.env` is untracked; only documented placeholders in `.env.example` and the deterministic sandbox seed appear in git history |

### Severity & `/gsd-audit-fix` Classification Rollup

| Severity | Total Findings | `auto-fixable` | `manual-only` | Notes |
|---|---:|---:|---:|---|
| **Critical** | **0** | 0 | 0 | Zero RCE, SQL injection, clinical LLM hallucination, or leaked cloud keys |
| **High** | **7** (`SEC-01`..`SEC-07`) | **6** (+ part of `SEC-07`) | **1** (`SEC-07b` IAM/OIDC) | Internal route path traversal (`SEC-01`), `Rah-Veer` EMT key trust (`SEC-02`), secret/IAM over-scoping (`SEC-03`), TCP/upload/IMU memory bounds & `DPDP` `/tmp` spill (`SEC-04`, `SEC-05`), `CHK1` 2G SMS wire mismatch (`SEC-06`), `production_nic` mode bug & role auth (`SEC-07`) |
| **Medium** | **3** (`SEC-08`..`SEC-10`) | **3** | **0** | `R-06` PII redaction & PWA key rotation (`SEC-08`), `postMessage('*')` & `frame-ancestors`/headers (`SEC-09`), coordinate/Haversine/idempotency/partition bounds (`SEC-10`) |
| **Low** | **1** (`SEC-11`) | **1** | **0** | `rakshak-pwa` root Nginx, broken `deploy-gcp.yml` paths & unverified `.deb`, `.dockerignore`, `/health` error strings |
| **Total** | **11** | **10 (+ `SEC-07a/c`)** | **1 (`SEC-07b`)** | Every finding has exact `file:line` traces and a minimal surgical remediation |

---

## 2. Verified Positive Security, Privacy & Safety Invariants

Before listing defects, the following high-consequence safety and security properties mandated by `CLAUDE.md` and `THREAT_MODEL.md` were verified directly in source code and confirmed **intact**:

1. **Clinical Zero-Hallucination Lock (`R-01`) — VERIFIED INTACT:**
   - `services/agent-orchestrator/src/chakadola_orchestrator/catalog.py:21-38` loads immutable `prompts_catalog.json` entries into `MappingProxyType` with a startup assertion verifying all 64 `{prompt_id}_{lang}.wav` assets exist.
   - `triage_fsm.py` emits exclusively static `CatalogMessage` prompt IDs (`P_Q1_AIRWAY`..`P_DONE_SUMMARY`).
   - `slots.py:21-29` enforces `LiveSlotSchema(BaseModel)` (`extra="forbid"`, boolean/enum fields only); Gemini in `live_ai.py:66-92` is restricted to `response_json_schema=LiveSlotSchema.model_json_schema()` at `temperature=0.0` with zero free-text fields.
   - `voice.py:55-68` synthesizes TTS audio exclusively from `self._cat.message(prompt_id, lang)["text"]`.
   - `agents.py:57-73` (`ERPreArrivalCopilot`) uses a deterministic string format template, and `ml_algorithms.py` (`M-09` survival curve) computes closed-form hazard equations over numeric telemetry only. **No untrusted input or prompt injection on `/triage/voice` or any ML route can cause unverified medical advice to be emitted.**
2. **`BSA Sec 63` PDF `Typst` Markup Injection Surface — VERIFIED SAFE:**
   - Although `CLAUDE.md` mentions `typst`, `crates/chakadola-crypto/src/pdf.rs:31-43` and `bsa63.rs:76-152` implement a zero-dependency, in-process PDF 1.4 generator (no external `typst` binary or shell execution). `pdf_escape()` (`pdf.rs:31-43`) escapes `\`, `(`, `)` and replaces every byte outside printable ASCII (`0x20..=0x7E`) with `?`. Untrusted `incident_id` (`Uuid`), `chainage_nh`, or `verifier_name` cannot inject PDF objects, scripts, or markup directives.
3. **`Ed25519` Small-Order Torsion / Weak / Zero Public Key Rejection — VERIFIED SAFE:**
   - `crates/chakadola-crypto/src/node_key.rs:95-108` validates `32`-byte public keys and `64`-byte signatures via `ed25519_dalek` v2.2.0 `pk.verify_strict(msg, &sig)`. `verify_strict` cryptographically rejects all 8 small-order torsion points (including the identity element `0100...00` and all-zero `0000...00` encodings) as well as malleable non-canonical $S \ge \ell$ signatures.
4. **Rust Memory Safety, Panic Discipline & Float Ordering (`rstar` / `solver`) — VERIFIED SAFE ON HTTP ROUTES:**
   - Workspace `Cargo.toml:26` sets `unsafe_code = "forbid"`. Zero `.unwrap()`, `.expect()`, or `panic!` calls exist on request-handling paths in non-test crate code (`clippy.toml` + `cargo clippy -- -D warnings` verified).
   - `crates/chakadola-router/src/solver.rs:289` sorts survival candidates with `b.ps_direct.total_cmp(&a.ps_direct)` (never `partial_cmp().unwrap()`), and `routes/routing.rs:58-77` rejects `NaN`/`Inf`/out-of-range coordinates (`!(-90.0..=90.0).contains(&req.crash_lat)`) and `delta_v_kmh` (`!(0.0..=300.0).contains(&dv)`) before constructing `rstar` queries (`spatial.rs:42-50`).
   - Axum HTTP routers set `DefaultBodyLimit::max(65_536)` on `chakadola-ingestor` (`routes/mod.rs:38`) and `DefaultBodyLimit::max(262_144)` on `chakadola-router` (`routes/mod.rs:64`).
5. **SQL Injection Resistance (`persistence.py` & `ledger_store.py`) — VERIFIED SAFE:**
   - Every SQL statement in `services/agent-orchestrator/src/chakadola_orchestrator/persistence.py` and `ledger_store.py` uses `psycopg` `%s` positional placeholders with tuple parameter bindings (`Json(...)` wrappers for JSONB). Zero dynamic SQL string concatenation exists.
6. **CORS Wildcard + Credentials Check on `:8080` — VERIFIED SAFE ON GATEWAY:**
   - `services/agent-orchestrator/src/chakadola_orchestrator/app.py:48-55` pairs `allow_credentials=True` with an explicit origin allowlist (`config.py:54-59`, defaulting to `http://localhost:3000`, `http://localhost:3001`, `http://127.0.0.1:3000`, `http://127.0.0.1:3001`), never `"*"`. *(Note: direct browser access to `:8081`/`:8082` via `CorsLayer::permissive()` is addressed under `SEC-03`.)*
7. **Frontend DOM XSS Sinks — VERIFIED SAFE:**
   - Across `apps/web` and `apps/rakshak-pwa`, only one `dangerouslySetInnerHTML` exists (`apps/web/src/app/layout.tsx:32`), which renders compile-time constant `THEME_BOOT_SCRIPT` (`apps/web/src/components/shell/ThemeToggle.tsx:9`) with zero user-controlled input.

---

## 3. `/gsd-audit-fix` Master Classification Matrix

| ID | Severity | Subsystem & Boundary | Exact `file:line` | Fix Classification | Concise Defect & Impact |
|---|---|---|---|---|---|
| **`SEC-01`** | **HIGH** | `agent-orchestrator` (`TB-04 -> TB-03`) | `services/agent-orchestrator/src/chakadola_orchestrator/routes/hospital.py:21-24, 31-37` | `auto-fixable` | Unvalidated `hfr_id` interpolated into downstream router URL enables URL-encoded `..` path traversal into `/internal/*` endpoints on `:8082` (Merkle append, sandbox-gated `demo-emt-sign`, soft-lock release) |
| **`SEC-02`** | **HIGH** | `chakadola-crypto` & `router` (`TB-01 -> TB-03`) | `crates/chakadola-crypto/src/rah_veer.rs:49-51, 65-69, 83, 141-154, 167, 251-268`; `crates/chakadola-router/src/routes/mod.rs:53-55` | `auto-fixable` *(core key/gate)* | `HandshakeRequest` trusts caller-supplied `emt_ed25519_pubkey_hex` and unconditional deterministic `demo_emt_key()`, minting eligible `₹25,000` `PoaToken`s & timeless `settlement_jwt`s without verified EMT identity |
| **`SEC-03`** | **HIGH** | Terraform, Compose & `node_key` (`TB-05 / TB-06`) | `infra/terraform-gcp/main.tf:18-25, 48-54, 142-159, 164-170`; `docker-compose.yml:14-15, 24, 38-60`; `crates/chakadola-crypto/src/node_key.rs:43-50` | `auto-fixable` | Crown-jewel `CHAKADOLA_NODE_ED25519_SEED_HEX` + Cloud SQL + single SA injected into all 6 services (incl. public `web`, `rakshak-pwa`, `vision`); `ingestor` (`/internal/*`) exposed publicly; `NodeKey::from_env()` silently falls back to `[0u8; 32]` |
| **`SEC-04`** | **HIGH** | `chakadola-ingestor` TCP (`TB-02 -> TB-03`) | `crates/chakadola-ingestor/src/tcp.rs:11-46` | `auto-fixable` | Raw AIS-140 `:9140` listener calls `BufReader::new(r).lines().next_line()` without `take()` byte cap, idle timeout, or connection semaphore -> remote OOM DoS |
| **`SEC-05`** | **HIGH** | `vision-moi` & `agent-orchestrator` (`TB-01/02 -> TB-04`) | `services/vision-moi/src/vision_moi/app.py:34-39, 112-120, 144-158`; `video_io.py:21-48, 63-71`; `imu.py:24-32`; `services/agent-orchestrator/src/chakadola_orchestrator/routes/vision_ml.py:91-96, 161-167, 541-546`; `models.py:35` | `auto-fixable` | Full RAM buffering before `MAX_UPLOAD` check; Starlette `request.form()` spills unredacted >1 MB videos to `/tmp` disk (`DPDP Sec 7(f)` breach); `sample_hz=1e-9` IMU allocation bomb & unbounded frame aspect resize |
| **`SEC-06`** | **HIGH** | `rakshak-pwa` & `chakadola-ingestor` (`TB-01 -> TB-03`) | `apps/rakshak-pwa/src/sos/smsCodec.ts:5, 17-24, 52-64`; `crates/chakadola-ingestor/src/sms_codec.rs:62-112`; `fusion.rs:58-76` | `auto-fixable` | 7-field vs 8-field `CHK1` SMS format + `flags` bitmask mismatch rejects 100% of PWA 2G SMS SOS frames (`R-07` failure); unvalidated `unix_ts` evicts active incidents or overflows `i64` in `FusionIndex` |
| **`SEC-07`** | **HIGH** | `agent-orchestrator` & `router` (`TB-04 / TB-06`) | `services/agent-orchestrator/src/chakadola_orchestrator/config.py:62-69`; `routes/hospital.py:20-42, 100-107`; `routes/pmrahat.py:117-126`; `crates/chakadola-router/src/routes/hospitals.rs:64-115` | `auto-fixable` (`07a`, `07c`) / `manual-only` (`07b`) | `DPI_ADAPTER_MODE=production_nic` silently downgrades to `sandbox_local` (`live_mode=False`); `/simulator/chaos` lacks `live_mode` gate; `HospitalDiversionLogged` never written to Merkle ledger; SHO/Hospital/ATCS/internal routes lack OIDC/HMAC auth |
| **`SEC-08`** | **MEDIUM** | `agent-orchestrator`, `crypto`, `rakshak-pwa` (`TB-01 -> TB-05`) | `services/agent-orchestrator/src/chakadola_orchestrator/triage_service.py:18-31, 61-66`; `routes/pmrahat.py:22-47`; `crates/chakadola-crypto/src/rah_veer.rs:79, 98, 164`; `apps/rakshak-pwa/src/crypto/keystore.ts:9, 22-28` | `auto-fixable` | `/triage/voice` redactor misses spaced Aadhaar, multi-token names & addresses; `handover_timestamp_utc` & camelCase keys bypass `Rah-Veer` PII checks; PWA reuses one global `Ed25519` key across incidents (`eDAR` linkability + DB `UNIQUE` failure) |
| **`SEC-09`** | **MEDIUM** | `apps/web`, `apps/rakshak-pwa`, `orchestrator` (`TB-01 / TB-06`) | `apps/rakshak-pwa/src/App.tsx:96-107`; `apps/web/src/components/bystander/BystanderView.tsx:88-105`; `apps/rakshak-pwa/nginx.conf:1-24`; `apps/web/next.config.ts:12-21`; `services/agent-orchestrator/src/chakadola_orchestrator/app.py:48-56` | `auto-fixable` | `App.tsx` broadcasts `incidentId` via `postMessage(..., '*')` while `nginx.conf` lacks `frame-ancestors`; missing origin checks and missing `X-Content-Type-Options` / `Referrer-Policy` / `Permissions-Policy` headers |
| **`SEC-10`** | **MEDIUM** | `router`, `orchestrator`, PostGIS (`TB-03 / TB-04 / TB-05`) | `crates/chakadola-router/src/routes/rakshak.rs:35-67`, `blood.rs:42-78`, `corridor.rs:111-125`; `services/agent-orchestrator/src/chakadola_orchestrator/seed.py:15-16`; `pmrahat_rules.py:62-63`; `routes/common.py:34-45`; `pmrahat_service.py:91`; `db/migrations/0001_chakadola_core.sql:77-80` | `auto-fixable` | Unvalidated `lat`/`lon` on 3 router endpoints & `UpsertIncident`; unclamped `math.asin(math.sqrt(a))` `ValueError`; `Idempotency-Key` cross-case collision & `local_leaves.pop()` race; missing `ais140_packet_logs` `DEFAULT` partition |
| **`SEC-11`** | **LOW** | Dockerfiles, `.dockerignore`, CI/CD, `/health` (`TB-05 / TB-06`) | `apps/rakshak-pwa/Dockerfile:11, 19-23`; `apps/web/Dockerfile:12, 35-38`; `.dockerignore:1-13`; `services/vision-moi/Dockerfile:27`; `services/agent-orchestrator/src/chakadola_orchestrator/routes/reads.py:24-26`; `.github/workflows/deploy-gcp.yml:76, 99-101`; `.github/workflows/security-audit.yml:24` | `auto-fixable` | `rakshak-pwa` runs Nginx as `UID 0`; `web` Dockerfile omits `public/` & `HEALTHCHECK`; `.dockerignore` misses `.env.*`/`*.tfstate*`; `deploy-gcp.yml` references non-existent `infra/docker/*.Dockerfile` & installs unverified `.deb`; `/health` leaks raw DB/AI error strings |

---

## 4. Detailed Findings & Surgical Remediations

---

### `SEC-01` — Downstream URL Path Traversal / Internal Route SSRF & Sandbox-Gate Bypass via Unvalidated `hfr_id`

- **Severity:** **HIGH**
- **`/gsd-audit-fix` Classification:** `auto-fixable` (isolated input validation + URL segment encoding in `routes/hospital.py` and `routes/common.py`; zero API contract change for valid HFR IDs)
- **Locations:**
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/hospital.py:21-24` (`tpl_heartbeat`)
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/hospital.py:31-37` (`pre_alert`)
  - `services/agent-orchestrator/src/chakadola_orchestrator/downstream.py:45-58` (`strict`)
- **Trust Boundary:** `TB-04 -> TB-03` (unauthenticated internet caller on public `:8080` gateway crossing into internal-only `chakadola-router` `:8082`)
- **Source Mechanics & Impact:**
  `tpl_heartbeat` (`hospital.py:23`) and `pre_alert` (`hospital.py:36`) interpolate FastAPI path parameter `hfr_id: str` directly into downstream `httpx` request paths (`f"/api/v1/hospitals/{hfr_id}/tpl-heartbeat"` and `f"/api/v1/hospitals/{hfr_id}/pre-alert"`) without format validation or percent-encoding. When URL-encoded path-traversal segments (`%2e%2e`) and query/fragment delimiters (`%3f` / `%23`) are supplied in `{hfr_id}`, Starlette decodes the path parameter before handler invocation and `httpx.AsyncClient(base_url=router_url)` normalizes dot-segments on the outbound request while truncating the trailing `/tpl-heartbeat` suffix into a query string.
  Even when `chakadola-router` (`:8082`) is network-isolated via Cloud Run `INGRESS_TRAFFIC_INTERNAL_ONLY`, any unauthenticated caller on `:8080` can reach internal `POST /internal/*` routes on `:8082` with an arbitrary JSON body (`content=await request.body()`), including:
  1. `POST /internal/merkle/append` — appending arbitrary node-signed `Ed25519` leaves into any incident's statutory RFC 6962 Merkle evidence log.
  2. `POST /internal/rah-veer/demo-emt-sign` — bypassing `agent-orchestrator`'s `live_mode` `403 SANDBOX_ONLY` check (`routes/pmrahat.py:100-101`).
  3. `POST /internal/incidents/{id}/release` — releasing active hospital trauma-bay and O-negative blood soft-locks (`T3_ER_SOFTLOCK_ADMITTED`).
- **Smallest Surgical Remediation:**
  1. Add `require_hfr_id(val: str) -> str` in `services/agent-orchestrator/src/chakadola_orchestrator/routes/common.py` enforcing `^IN[0-9A-Z_-]{4,30}$` (matching `VARCHAR(32)` in `db/migrations/0001_chakadola_core.sql:18` and seed HFR IDs such as `IN21100001` / `HFR-OD-SCB-001` via `^[A-Z0-9_-]{4,32}$`) and wrapping with `urllib.parse.quote(val, safe="")`.
  2. Call `safe_hfr = require_hfr_id(hfr_id)` at entry of `tpl_heartbeat` and `pre_alert` (`hospital.py:22, 32`).
  3. Add unit regression tests asserting `400 INVALID_HFR_ID` when `hfr_id` contains `/`, `..`, `?`, `#`, or whitespace.

---

### `SEC-02` — Caller-Controlled EMT Public Key & Unconditional Deterministic EMT Signing Key in `Rah-Veer` `mint()` (`₹25,000` PoA Forgery)

- **Severity:** **HIGH**
- **`/gsd-audit-fix` Classification:** `auto-fixable` for removing untrusted `emt_ed25519_pubkey_hex` override, gating `demo_emt_key` + `/internal/rah-veer/demo-emt-sign` to `sandbox_local`, binding `poa_token_id` domain context or `exp`/`jti` on `settlement_jwt`, and validating `handover_timestamp_utc` (`manual-only` only for external EMAS-108 MDM hardware key provisioning & CMO sign-off UI workflow)
- **Locations:**
  - `crates/chakadola-crypto/src/rah_veer.rs:49-51` (`claim_message`), `65-69` (`demo_emt_key`), `83` (`HandshakeRequest::emt_ed25519_pubkey_hex`), `141-154` (`mint`), `167` (`rah_veer_eligible: true`), `214-218` (`verify_claim`), `251-268` (`settlement_jwt`)
  - `crates/chakadola-router/src/routes/rah_veer.rs:25-60`, `111-130` (`demo_emt_sign`)
  - `crates/chakadola-router/src/routes/mod.rs:53-55`
- **Trust Boundary:** `TB-01 -> TB-03` (untrusted client/bystander request crossing into `chakadola-router` node-key signing & `MoRTH Rah-Veer` `₹25,000` PFMS attestation)
- **Source Mechanics & Impact:**
  1. **Untrusted Caller-Supplied `emt_ed25519_pubkey_hex` (`rah_veer.rs:83, 141-144`):** `HandshakeRequest` accepts an optional `emt_ed25519_pubkey_hex` directly from the untrusted JSON request body. `mint()` verifies `emt_ed25519_sig` against that caller-provided public key without checking any server-side `emt_unit_id -> VerifyingKey` allowlist, persists it inside `PoaToken` (`line 162`), signs the token with the CHAKADOLA `NodeKey` (`line 166`), and `verify_claim()` (`lines 214-218`) re-verifies against that stored caller key before issuing a node-signed `EdDSA` `settlement_jwt` for `reward_amount_inr: 25000`.
  2. **Unconditional Public Deterministic EMT Key (`rah_veer.rs:65-69`, `144`):** Even when `emt_ed25519_pubkey_hex` is omitted, `mint()` unconditionally falls back to `demo_emt_key(&req.emt_unit_id)`, which derives the EMT private seed from the public constant `SHA-256("CHAKADOLA-DEMO-EMT-v1|" + emt_unit_id)` regardless of `DPI_ADAPTER_MODE`. Similarly, `/internal/rah-veer/demo-emt-sign` on `:8082` (`routes/rah_veer.rs:111`) has no sandbox-mode gate.
  3. **Premature Eligibility & Missing Spatiotemporal Guards (`rah_veer.rs:132, 167`):** `mint()` hardcodes `rah_veer_eligible: true` immediately at handover without hospital casualty CMO confirmation (diverging from `THREAT_MODEL.md` Attack 1 and `db/migrations/0001_chakadola_core.sql:198` `rah_veer_eligible BOOLEAN NOT NULL DEFAULT FALSE`), and accepts arbitrary or omitted `handover_timestamp_utc` without enforcing RFC 3339 format or the documented `<= 120 s` skew / `<= 100 m` incident geohash proximity checks.
  4. **Timeless `settlement_jwt` & Unprefixed Claim Signature (`rah_veer.rs:49-51, 251-268`):** `settlement_jwt` omits `exp` and `jti` claims, and `claim_message(_poa_token_id, nonce)` discards `_poa_token_id` and signs raw `nonce` without a domain-separation prefix.
- **Smallest Surgical Remediation:**
  1. Remove caller-trusted `emt_ed25519_pubkey_hex` from external `HandshakeRequest` acceptance (or require it to match the server-side registered key for `emt_unit_id`), and gate `demo_emt_key()` fallback + `/internal/rah-veer/demo-emt-sign` strictly behind `DPI_ADAPTER_MODE == "sandbox_local"` in `chakadola-router`.
  2. Parse `handover_timestamp_utc` via `chrono::DateTime::parse_from_rfc3339` in `mint()` (rejecting malformed strings and enforcing bounded clock skew in live mode).
  3. Add `"exp": iat + 900` and `"jti": Uuid::new_v4()` to `settlement_jwt` (`rah_veer.rs:255-263`) without breaking existing claim consumers.

---

### `SEC-03` — Crown-Jewel `CHAKADOLA_NODE_ED25519_SEED_HEX` & Over-Privileged IAM Mounted Into All Containers + Public `ingestor` `/internal/*` Exposure + Silent All-Zero Key Fallback

- **Severity:** **HIGH**
- **`/gsd-audit-fix` Classification:** `auto-fixable` (declarative scoping in `infra/terraform-gcp/main.tf`, `docker-compose.yml`, and fail-closed env check in `crates/chakadola-crypto/src/node_key.rs`)
- **Locations:**
  - `infra/terraform-gcp/main.tf:18-25`, `48-54`, `142-159`, `164-170`
  - `docker-compose.yml:14-15`, `24`, `38-60`
  - `crates/chakadola-crypto/src/node_key.rs:43-50`
  - `crates/chakadola-ingestor/src/routes/mod.rs:28-39`; `crates/chakadola-router/src/routes/mod.rs:58-65`
- **Trust Boundary:** `TB-05 / TB-06` (public frontend/vision/ingest containers sharing cryptographic signing secrets and IAM identity with the statutory ledger signer)
- **Source Mechanics & Impact:**
  1. **Crown-Jewel Signing Key & Cloud SQL Exposed to All 6 Services (`main.tf:142-159`, `docker-compose.yml:14-15`):** `main.tf` iterates `for_each = local.services` and mounts Secret Manager secret `CHAKADOLA_NODE_ED25519_SEED_HEX`, the `/cloudsql` Unix socket volume, and a single shared service account (`roles/secretmanager.secretAccessor`, `roles/cloudsql.client`, `roles/storage.objectCreator`) into **every** container—including public `web` (`:3000`), `rakshak-pwa` (`:3001`), `ingestor` (`:8081`), and `vision` (`:8083`, which parses untrusted MP4 streams via FFmpeg/OpenCV). Only `chakadola-router` (`:8082`) signs statutory `BSA Sec 63` certificates, Merkle roots, and `Rah-Veer` `settlement_jwt`s (`THREAT_MODEL.md` §1 Crown Jewel #1).
  2. **Public Internet Exposure of `chakadola-ingestor` `/internal/*` Routes (`main.tf:20, 165` & `docker-compose.yml:40, 47, 54, 24`):** `main.tf:20` sets `ingestor = { port = 8081, ..., public = true }` (`INGRESS_TRAFFIC_ALL` + `allUsers` invoker), directly exposing unauthenticated `GET /internal/events` (raw telemetry ring buffer) and `POST /internal/incidents/fuse` (`FusionIndex::fuse_new`, which retires active crash incidents within 150 m) to the internet, alongside `CorsLayer::permissive()` (`ingestor/src/routes/mod.rs:39`, `router/src/routes/mod.rs:65`). In `docker-compose.yml`, `postgres:5432` (`chakadola:chakadola`), `router:8082`, `ingestor:8081`, and `vision:8083` bind `0.0.0.0` rather than `127.0.0.1`.
  3. **Silent All-Zero `Ed25519` Seed Fallback (`node_key.rs:43-50`):** `NodeKey::from_env()` catches missing, empty, or malformed `CHAKADOLA_NODE_ED25519_SEED_HEX` values and silently falls back to `Self::from_seed([0u8; 32])` (the publicly documented test vector key) regardless of `DPI_ADAPTER_MODE`. A secret-mount typo in production would cause the node to sign court-facing `BSA Sec 63` PDFs and `₹25,000` `settlement_jwt`s with a publicly known private key.
- **Smallest Surgical Remediation:**
  1. In `infra/terraform-gcp/main.tf` and `docker-compose.yml`, mount `CHAKADOLA_NODE_ED25519_SEED_HEX` **only** into `router`; mount `/cloudsql` + `DATABASE_URL` **only** into `orchestrator`; set `ingestor.public = false` in `main.tf` (routing public `/api/v1/ingest/*` exclusively through `orchestrator`); bind internal ports in `docker-compose.yml` to `127.0.0.1:...`; replace `CorsLayer::permissive()` on `ingestor` and `router` with restrictive origin layers.
  2. In `crates/chakadola-crypto/src/node_key.rs:43-50`, check `std::env::var("DPI_ADAPTER_MODE")`: when set to anything other than `"sandbox_local"` (and not running under `#[cfg(test)]`), panic/abort startup if `CHAKADOLA_NODE_ED25519_SEED_HEX` is unset, malformed, or equal to `[0u8; 32]`.

---

### `SEC-04` — Unbounded Raw TCP `:9140` Line Allocation (`BufReader::lines()` Without `take()` or Timeout)

- **Severity:** **HIGH**
- **`/gsd-audit-fix` Classification:** `auto-fixable` (self-contained bounded framing + timeout + concurrency semaphore in `crates/chakadola-ingestor/src/tcp.rs`)
- **Locations:**
  - `crates/chakadola-ingestor/src/tcp.rs:10-47`
- **Trust Boundary:** `TB-02 -> TB-03` (untrusted AIS-140 TCP client on `:9140` crossing into `chakadola-ingestor` Tokio heap)
- **Source Mechanics & Impact:**
  `tcp::handle` (`tcp.rs:28, 30`) wraps the raw `TcpStream` reader in `BufReader::new(r).lines()` and awaits `lines.next_line().await?`. Tokio's `Lines::next_line` dynamically grows an internal `String` buffer in RAM until `\n` (`0x0A`) or EOF arrives; the length check `if line.len() > MAX_LINE` (`1024`, `tcp.rs:35`) executes **only after** the entire line has already been allocated in heap memory. Furthermore, `tcp::serve` (`tcp.rs:11-23`) spawns unbounded `tokio::spawn` tasks with no connection semaphore and no read/idle timeout. A peer holding connections open or streaming bytes without `\n` can exhaust container memory (`OOMKilled`) and take down crash ingestion (`F-02`).
- **Smallest Surgical Remediation:**
  Replace unbounded `lines.next_line()` in `crates/chakadola-ingestor/src/tcp.rs` with a bounded per-line reader (`(&mut buf_reader).take((MAX_LINE + 2) as u64).read_until(b'\n', &mut buf)` draining/closing the socket immediately when `buf.len() > MAX_LINE + 1` without `\n`), wrap each frame read in `tokio::time::timeout(Duration::from_secs(15), ...)`, and gate `listener.accept()` with an `Arc<Semaphore>` (e.g., `512` max concurrent AIS-140 sessions). Add an integration test in `crates/chakadola-ingestor/tests/http_and_tcp.rs` verifying oversized newline-free frames return `AIS140_FRAME_TOO_LONG` and close cleanly without unbounded growth.

---

### `SEC-05` — Unbounded Multipart / Request Body Buffering, Unredacted `/tmp` Disk Spill (`DPDP Sec 7(f)`), & IMU / Video Frame Allocation Bombs

- **Severity:** **HIGH**
- **`/gsd-audit-fix` Classification:** `auto-fixable` (bounded chunked body reader, in-memory multipart parsing without disk spooling, `sample_hz` & array bounds, and frame dimension caps)
- **Locations:**
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/vision_ml.py:91-96`, `161-167`, `541-546`
  - `services/agent-orchestrator/src/chakadola_orchestrator/models.py:34-36` (`TriageVoiceRequest`)
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/ingest.py:59, 77`, `hospital.py:24, 37, 48`, `audit.py:63`, `pmrahat.py:52`
  - `services/vision-moi/src/vision_moi/app.py:34-39`, `112-120`, `144-158`
  - `services/vision-moi/src/vision_moi/video_io.py:21-48`, `63-71`
  - `services/vision-moi/src/vision_moi/imu.py:24-32`
- **Trust Boundary:** `TB-01 / TB-02 -> TB-04` (untrusted HTTP multipart/JSON callers crossing into Python FastAPI/Starlette memory and container filesystem)
- **Source Mechanics & Impact:**
  1. **Full RAM Buffering Before `MAX_UPLOAD` Check:** `vision_ml.py:161` executes `raw_body = await request.body()` *before* checking `len(raw_body) > MAX_VISION_UPLOAD_BYTES` (`64 MB` at line 164), and `vision-moi/app.py:116, 148` calls `data = await upload.read()` *before* `len(data) > MAX_UPLOAD`. A multi-gigabyte chunked HTTP upload is buffered completely into Python heap before `413` can fire. Similarly, JSON proxy routes (`ingest.py:59,77`, `hospital.py:24,37,48`, `audit.py:63`, `pmrahat.py:52`) call `await request.body()` with no size cap, and `TriageVoiceRequest` (`models.py:35`) places `max_length=1000` on `transcript` while leaving `audio_opus_base64: str | None` completely unbounded (`base64.b64decode` on multi-hundred-MB strings in `triage_service.py:42`).
  2. **`DPDP Sec 7(f)` Unredacted Video Spill to `/tmp` Disk (`vision-moi/app.py:112, 144` & `video_io.py:63-71`):** Starlette's `await request.form()` instantiates `UploadFile` backed by `SpooledTemporaryFile(max_size=1024 * 1024)`, which **automatically writes every uploaded video larger than `1 MB` (unredacted faces and license plates!) to the container's `/tmp` disk** before `app.py:116` or `privacy.py` ever runs. Additionally, `video_io.py:63-64` falls back to `tempfile.mkstemp(dir=None)` (disk `/tmp`) whenever `/dev/shm` is absent. This directly violates the `DPDP Sec 7(f)` invariant (`CLAUDE.md` & `app.py:158`: *"zero unredacted frames to disk"*).
  3. **IMU `sample_hz` Near-Zero Allocation / Event-Loop Freeze Bomb (`vision-moi/app.py:38`, `imu.py:29-31`, `vision_ml.py:95, 541-546`):** Both `IMURequest` and `IMUClassifyRequest` validate `sample_hz: float = Field(50.0, gt=0.0, le=2000.0)` with no practical lower bound (`ge=10.0`), no `max_length` on `accel`/`gyro`/`audio_rms`, and no `math.isfinite` check on axis floats. Supplying `4` samples with `sample_hz = 1e-9` sets `duration_s = 3e9`, causing `imu.py:30-31` (`np.arange(0.0, 3e9, 0.02)`) to attempt a multi-terabyte allocation in `vision-moi` and `vision_ml.py:541-546` (`for idx in range(n_out)` synchronously on the `asyncio` event loop) to freeze `agent-orchestrator` from a tiny JSON body.
  4. **Video Decompression / Aspect-Ratio Resize Bomb (`video_io.py:37-43`):** `_read_all()` decodes up to `MAX_FRAMES = 450` frames at arbitrary container resolution (`8K+`) before resizing, and computes `int(round(f.shape[0] * 640 / f.shape[1]))` without capping output height or guarding `f.shape[1] == 0`. A crafted narrow-width stream (e.g., `1 x 4096`) expands each frame to `640 x 2,621,440 x 3` (`~5 GB` per frame).
- **Smallest Surgical Remediation:**
  1. Add a reusable `read_bounded_body(request, max_bytes)` async helper using `async for chunk in request.stream():` that aborts with `413` the instant cumulative bytes exceed `max_bytes` (`64 MiB` on `/vision/inspect`, `/analyze`, `/inspect`; `256 KiB` on JSON proxy routes), and add `Field(default=None, max_length=524_288)` on `TriageVoiceRequest.audio_opus_base64`.
  2. In `vision-moi/app.py`, read the bounded raw body via `request.stream()` and extract the multipart `file` slice directly in memory (or mount `/tmp` as `tmpfs` in `docker-compose.yml` + `main.tf` AND parse in-RAM) so `SpooledTemporaryFile` never writes unredacted video bytes to persistent block storage; in `video_io.py:63`, raise an error rather than writing to non-tmpfs disk if in-memory `IStreamReader` fails and `/dev/shm` is unavailable.
  3. Tighten `sample_hz` in both `vision-moi/app.py:38` and `vision_ml.py:95` to `Field(default=50.0, ge=10.0, le=2000.0)`, bound `accel`/`gyro` (`min_length=4, max_length=12_000`) and `audio_rms` (`max_length=12_000`), and reject non-finite (`NaN`/`Inf`) samples.
  4. In `video_io.py:22-43`, reject streams whose `CAP_PROP_FRAME_WIDTH > 4096` or `CAP_PROP_FRAME_HEIGHT > 4096` prior to `cap.read()`, guard `f.shape[0] > 0 and f.shape[1] > 0`, and clamp resized height to `min(1080, max(1, ...))`.

---

### `SEC-06` — End-to-End `CHK1` 2G SMS Wire-Format Mismatch Breaks Rural Dead-Zone SOS (`F-03` / `R-07`) + `FusionIndex` Timestamp Eviction & Overflow

- **Severity:** **HIGH** (Life-Safety Reliability Defect + Incident Deduplication Integrity)
- **`/gsd-audit-fix` Classification:** `auto-fixable` (align `apps/rakshak-pwa/src/sos/smsCodec.ts` with `crates/chakadola-ingestor/src/sms_codec.rs` and harden `fusion.rs` timestamp arithmetic)
- **Locations:**
  - `apps/rakshak-pwa/src/sos/smsCodec.ts:5, 17-24, 52-64`
  - `apps/rakshak-pwa/src/sos/cascade.ts:38-58`
  - `crates/chakadola-ingestor/src/sms_codec.rs:62-112`
  - `crates/chakadola-ingestor/src/routes/ingest.rs:79-99`
  - `crates/chakadola-ingestor/src/fusion.rs:58-76`
- **Trust Boundary:** `TB-01 -> TB-03` (`Rakshak` offline PWA 2G SMS fallback crossing into `chakadola-ingestor` `API-03` & `FusionIndex`)
- **Source Mechanics & Impact:**
  1. **100% Rejection of PWA-Generated `CHK1` SMS Frames (`R-07` Rural Dead-Zone Failure):**
     - `apps/rakshak-pwa/src/sos/smsCodec.ts:59` encodes **7** pipe-delimited fields (`CHK1|lat|lon|peak_g|flags|unix_ts|crc16`, omitting `tcn_pct`), defines 6 flag bits (`0x01..0x20`, up to `0x3F` at lines 17–22), and clamps `peak_g` up to `999.9` (`line 56`).
     - `crates/chakadola-ingestor/src/sms_codec.rs:84, 100` requires **8** pipe-delimited fields (`f.len() != 7` before CRC: `CHK1|lat|lon|peak_g|tcn_pct|flags|unix_ts|crc16`), rejects `flags > 0b111` (`0x07`), and rejects `peak_g > 200.0`.
     - Because each side was unit-tested only against its own local codec, **every 2G GSM fallback SMS generated by `rakshak-pwa` is rejected by `chakadola-ingestor` with `400 CHK1_SMS_DECODE_ERROR`**.
  2. **`FusionIndex` Timestamp Poisoning & Signed `i64` Overflow (`sms_codec.rs:103`, `ingest.rs:97`, `fusion.rs:58-76`):**
     - `sms_codec::decode` parses arbitrary `i64` `unix_ts` with no clock-skew check against `now_ms()`.
     - In `fusion.rs:69`, `self.incidents.retain(|i| ts_ms - i.last_ts_ms <= RETENTION_MS)` uses caller-controlled `ts_ms` as the retention reference clock. A single SMS with a far-future `unix_ts` causes `ts_ms - i.last_ts_ms` to exceed `RETENTION_MS` (`600_000 ms`) for **every real active crash incident**, wiping the in-memory deduplication table (`R-05` multi-sensor quorum failure) while leaving an un-evictable future entry (`now_ms - future_ts < 0 <= RETENTION_MS`).
     - Conversely, extreme negative `unix_ts` (`i64::MIN`) causes signed `ts_ms - i.last_ts_ms` / `.abs()` (`fusion.rs:60, 69, 73`) to overflow in debug builds or wrap in release builds, and `FusionIndex.incidents` has no upper capacity bound.
- **Smallest Surgical Remediation:**
  1. Update `apps/rakshak-pwa/src/sos/smsCodec.ts` (and `cascade.ts` + PWA unit tests) to emit the canonical 8-field `CHK1|lat|lon|peak_g|tcn_pct|flags|unix_ts|crc16` format with `peak_g` clamped to `0..200`, and widen `sms_codec.rs` reserved flag mask (`0..=0x3F`) so PWA telemetry flags (`FLAG_BYSTANDER`, `FLAG_OFFLINE_QUEUED`, `FLAG_MANUAL_SOS`) are accepted cleanly by both endpoints.
  2. In `crates/chakadola-ingestor/src/routes/ingest.rs:97`, clamp or reject `unix_ts` values outside `|now_s - unix_ts| <= 300` (falling back to server `now_ms()` when skewed so rural devices with drifted clocks still trigger rescue without corrupting `FusionIndex`), replace `(ts_ms - i.last_ts_ms).abs()` with `ts_ms.abs_diff(i.last_ts_ms)` and `ts_ms.saturating_sub(i.last_ts_ms)` in `fusion.rs`, and cap `FusionIndex.incidents` at `4_096` entries (evicting oldest `last_ts_ms` first).

---

### `SEC-07` — `DPI_ADAPTER_MODE=production_nic` Silent Sandbox Downgrade, Ungated `/simulator/chaos`, Unlogged Hospital Diversion Merkle Events, & Unauthenticated Privileged State Mutations

- **Severity:** **HIGH**
- **`/gsd-audit-fix` Classification:**
  - **`SEC-07a` (`auto-fixable`):** Fix `config.py:68-69` `production_nic` downgrade and add `live_mode` `403 SANDBOX_ONLY` gate on `/api/v1/simulator/chaos` and `/api/v1/simulator/replay`.
  - **`SEC-07b` (`manual-only`):** Role-scoped authentication (`OIDC`/`JWT` + mTLS/HMAC) for `SHO` (`API-11`), `Hospital TPL` (`API-07`), `ATCS` (`API-15`), and `/internal/*` routes requires external IdP / Parichay / ABDM issuer configuration and coordinated client credential wiring.
  - **`SEC-07c` (`auto-fixable`):** Append `LedgerEventType::HospitalDiversionLogged` to `state.ledger` in `crates/chakadola-router/src/routes/hospitals.rs:101-106`.
- **Locations:**
  - `services/agent-orchestrator/src/chakadola_orchestrator/config.py:62-69`
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/hospital.py:20-42, 100-107`
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/pmrahat.py:100-102, 117-142`
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/ingest.py:100-107`, `110-119`
  - `crates/chakadola-router/src/routes/hospitals.rs:64-115`
  - `crates/chakadola-crypto/src/event_type.rs:24` (`HospitalDiversionLogged`)
- **Trust Boundary:** `TB-04 / TB-06` (public `:8080` callers invoking privileged police, hospital, traffic-signal, and sandbox-simulator state mutations)
- **Source Mechanics & Impact:**
  1. **`production_nic` Silently Downgrades to `sandbox_local` (`config.py:68-69`):** Both `.env.example:11` and `infra/terraform-gcp/variables.tf:20` document `production_nic` as the production setting for `DPI_ADAPTER_MODE`. Yet `Settings.from_env()` (`config.py:68-69`) executes:
     `if mode not in ("sandbox_local", "hybrid_live_ai"): mode = "sandbox_local"`, setting `settings.live_mode` (`dpi_adapter_mode == "hybrid_live_ai"`, `line 30`) to `False`! Deploying with `DPI_ADAPTER_MODE=production_nic` silently re-opens `/api/v1/rah-veer/demo-emt-sign` and `/api/v1/simulator/clock/advance` (allowing anyone to fast-forward the statutory `PM-RAHAT` 24-hour clock by up to `+720h` and auto-escalate pending cases to District Collector override). Furthermore, `/api/v1/simulator/chaos` (`hospital.py:100`, which toggles hospital CT scanners offline) and `/api/v1/simulator/replay` (`ingest.py:110`) do not check `ctx.settings.live_mode` at all.
  2. **Missing Role Authentication on Privileged Endpoints (`SEC-07b`, `manual-only`):** `POST /api/v1/pm-rahat/{case_id}/police-approve` (`pmrahat.py:117`, unlocking `₹1,50,000` `PM-RAHAT` cashless cover for any caller supplying a string matching `^OD-POL-SHO-[A-Z]{3}-\d{2,4}$`), `POST /api/v1/hospitals/{hfr_id}/tpl-heartbeat` (`hospital.py:20`), `POST /api/v1/corridor/preempt` (`audit.py:61`), and `POST /internal/incidents/upsert` (`ingest.py:100`) have no bearer token, HMAC, or client-certificate verification in application code.
  3. **Unlogged `HospitalDiversionLogged` Statutory Merkle Leaf (`hospitals.rs:101-106`):** `THREAT_MODEL.md` (Attack 4) relies on logging `HOSPITAL_DIVERSION_LOGGED` into the tamper-evident Merkle ledger whenever a hospital drops capability (`CT_DOWN`, `VENT_FULL`). While `chakadola-router/src/routes/hospitals.rs:104` returns `"diversion_logged": diversion` in JSON, it never calls `state.ledger.lock()...append(..., LedgerEventType::HospitalDiversionLogged, ...)`, leaving `LedgerEventType::HospitalDiversionLogged` (`event_type.rs:24`) unused dead code.
- **Smallest Surgical Remediation:**
  1. (**`auto-fixable`**) In `config.py:30, 68-69`, accept `"production_nic"` in `VALID_DPI_MODES = ("sandbox_local", "hybrid_live_ai", "production_nic")` and define `live_mode` as `self.dpi_adapter_mode != "sandbox_local"`. Add `if ctx.settings.live_mode: raise ProblemError(403, "SANDBOX_ONLY", ...)` to `chaos` (`hospital.py:102`) and `replay` (`ingest.py:112`).
  2. (**`auto-fixable`**) In `crates/chakadola-router/src/routes/hospitals.rs:101`, when `diversion` is `true` for any active incident targeting `hfr_id` (or on a system diversion stream), append `LedgerEventType::HospitalDiversionLogged` to `state.ledger`.
  3. (**`manual-only`**) Design and wire role-scoped JWT/OIDC verification middleware (`SHO`, `CMO/HOSPITAL`, `EMAS_108`, `INTERNAL_SERVICE_HMAC`) across `:8080` privileged mutation routes and `/internal/*` before live highway cutover.

---

### `SEC-08` — Good Samaritan PII Exposure & Cross-Incident `Ed25519` Key Reuse (`R-06` / `DPDP Sec 7(f)` Gaps)

- **Severity:** **MEDIUM**
- **`/gsd-audit-fix` Classification:** `auto-fixable` (regex hardening in `triage_service.py` & `pmrahat.py`, RFC 3339 validation on `handover_timestamp_utc`, and per-incident non-exportable `CryptoKey` rotation in `apps/rakshak-pwa/src/crypto/keystore.ts`)
- **Locations:**
  - `services/agent-orchestrator/src/chakadola_orchestrator/triage_service.py:18-31, 61-66, 90`
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/reads.py:57-64`
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/pmrahat.py:22-47`
  - `crates/chakadola-crypto/src/pii.rs:19-45`; `rah_veer.rs:79, 98, 164`
  - `apps/rakshak-pwa/src/crypto/keystore.ts:9, 22-28`
- **Trust Boundary:** `TB-01 -> TB-04 -> TB-05` (panicked bystander voice/PWA inputs crossing into PostgreSQL `triage_assessments` / `good_samaritan_poa_tokens` and public incident read views)
- **Source Mechanics & Impact:**
  1. **Incomplete Transcript PII Redaction on `/triage/voice` (`triage_service.py:18-31`):**
     - `_DIGITS = re.compile(r"\d{6,}")` misses standard 4-4-4 spaced or hyphenated 12-digit Aadhaar numbers (e.g., `XXXX XXXX XXXX`, where each group has only 4 digits!).
     - `_NAME` (`line 21`) matches `\s+\S+` (a single token), leaving surnames/patronymics unredacted when a panicked bystander states their full name, and performs zero residential address marker redaction (`house no`, `village`, `ward`, `ps:`, `pin`).
     - The resulting `transcript_redacted` is persisted to PostgreSQL `triage_assessments` (`line 66`) and returned on unauthenticated `GET /api/v1/incidents/{incident_id}` (`reads.py:57-64`).
  2. **Covert PII Channel in `Rah-Veer` `handover_timestamp_utc` & CamelCase Keys (`pmrahat.py:22-47`, `rah_veer.rs:79, 98`):**
     - `PII_KEYS` (`pmrahat.py:23`) requires `(^|_)(name|phone|...)($|_)`, which does not split camelCase keys (`bystanderName`, `aadhaarNo`, `mobileNo`) because `_` is absent before uppercase boundaries (unlike Rust's `split_ident` in `crates/chakadola-crypto/src/pii.rs:47`, though Rust only inspects keys and never inspects string values).
     - `PII_VALUES` (`pmrahat.py:28`) checks `\b\d{4}\s\d{4}\s\d{4}\b` (missing contiguous 12-digit `\b\d{12}\b` or hyphenated `\d{4}-\d{4}-\d{4}`), and `rah_veer.rs:98, 164` stores `handover_timestamp_utc` verbatim without checking that it is an RFC 3339 timestamp.
  3. **Global Static Key Reuse in `rakshak-pwa` Breaks Unlinkability & Fails on Second Rescue (`keystore.ts:9, 22-28`):**
     - `keystore.ts:9` uses a single fixed IndexedDB key ID (`KEY_ID = 'rahveer-ed25519-v1'`) across all incidents rather than keying by `incidentId`. A registered `Rakshak` assisting at two crashes produces the exact same `ephemeral_pubkey_hash` (`SHA-256(pk_B)`), making them linkable across `eDAR` records **and** triggering a PostgreSQL `UNIQUE` constraint failure on `good_samaritan_poa_tokens.ephemeral_pubkey_hash CHAR(64) NOT NULL UNIQUE` (`db/migrations/0001_chakadola_core.sql:194`) on their second rescue!
     - Additionally, `keystore.ts:26` persists raw `secretKey: Uint8Array` bytes via `@noble/ed25519` into IndexedDB instead of preferring a non-exportable WebCrypto `CryptoKey` (`extractable: false`, `THREAT_MODEL.md:90`) when `crypto.subtle` supports `Ed25519` (with `@noble/ed25519` kept only as a fallback for older WebViews).
- **Smallest Surgical Remediation:**
  1. Expand `triage_service.py:18-30` to redact spaced/hyphenated 12-digit Aadhaar (`\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b`), multi-word names (`(?:\s+[^\s,.;:!?\d]+){1,3}`), and address markers (`house no`, `h.no`, `flat no`, `village`, `po:`, `ps:`, `dist:`, `pin`).
  2. In `pmrahat.py:22-30`, split camelCase keys before `PII_KEYS` matching (matching Rust `pii::split_ident`), add contiguous/hyphenated 12-digit Aadhaar regexes to `PII_VALUES`, and enforce strict RFC 3339 timestamp format on `handover_timestamp_utc` in both Python and `rah_veer.rs`.
  3. Scope `getOrCreateIdentity(incidentId?: string)` in `apps/rakshak-pwa/src/crypto/keystore.ts` to `'rahveer-ed25519-v1:' + (incidentId || 'default')` so every incident generates an unlinkable ephemeral keypair, and use non-exportable `crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign'])` when supported (`apps/web/src/components/audit/ed25519.ts:103` should likewise set `extractable = false`).

---

### `SEC-09` — Cross-Origin `postMessage('*')` `incidentId` Leak + Missing `frame-ancestors` & HTTP Security Headers (`:3000`, `:3001`, `:8080`)

- **Severity:** **MEDIUM**
- **`/gsd-audit-fix` Classification:** `auto-fixable` (targeted config & origin checks across `App.tsx`, `BystanderView.tsx`, `nginx.conf`, `next.config.ts`, and `agent-orchestrator/app.py`)
- **Locations:**
  - `apps/rakshak-pwa/src/App.tsx:96-107`
  - `apps/web/src/components/bystander/BystanderView.tsx:88-105`
  - `apps/rakshak-pwa/nginx.conf:1-24`
  - `apps/web/next.config.ts:12-21`
  - `services/agent-orchestrator/src/chakadola_orchestrator/app.py:48-56`
- **Trust Boundary:** `TB-01 / TB-06` (cross-origin browser frame boundary between `:3000` `/bystander` console stage, `:3001` `rakshak-pwa`, and untrusted third-party web pages)
- **Source Mechanics & Impact:**
  1. **Cross-Origin `incidentId` Leak via `postMessage('*')` + Missing `frame-ancestors`:** When loaded with `?embed=1`, `apps/rakshak-pwa/src/App.tsx:97` executes `window.parent?.postMessage({ type: 'chakadola:pwa-ready', incidentId: incident.id }, '*')`. Because `apps/rakshak-pwa/nginx.conf` sets neither `Content-Security-Policy: frame-ancestors` nor `X-Frame-Options`, any third-party webpage visited by a bystander can embed `http://localhost:3001/?embed=1` (or the production PWA origin) in a hidden `<iframe>` and read the bystander's active `incidentId` from `sessionStorage`. Furthermore, neither `App.tsx:98` nor `BystanderView.tsx:88, 100` validates `e.origin` / `e.source` or restricts `targetOrigin`.
  2. **Missing Baseline HTTP Security Headers:** `apps/web/next.config.ts`, `apps/rakshak-pwa/nginx.conf`, and `services/agent-orchestrator/src/chakadola_orchestrator/app.py` omit `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` (plus `frame-ancestors 'none'` on `:3000` and `:8080`).
- **Smallest Surgical Remediation:**
  1. **Preserve `/bystander` Hardware Stage While Locking Framing (`nginx.conf`):** Add HTTP security headers to `apps/rakshak-pwa/nginx.conf` with `Content-Security-Policy: frame-ancestors 'self' http://localhost:3000 http://127.0.0.1:3000;` (plus production console origin when deployed), `X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`. *(Important Nginx pitfall: because `nginx.conf:10-21` defines `add_header Cache-Control ...` inside nested `location` blocks, Nginx drops parent `server`-level `add_header` directives in those locations unless the security headers are repeated or included in every `location` block that uses `add_header`!)*
  2. **Origin-Check `postMessage` (`App.tsx` & `BystanderView.tsx`):**
     - In `BystanderView.tsx:88-105`, derive `const pwaOrigin = new URL(pwaBaseUrl()).origin;`, pass `pwaOrigin` instead of `"*"` in `postMessage(..., pwaOrigin)`, and check `e.origin === pwaOrigin && e.source === iframeRef.current?.contentWindow` in `onMessage`.
     - In `apps/rakshak-pwa/src/App.tsx:96-107`, validate `e.origin` against an explicit console origin allowlist (`VITE_CONSOLE_ORIGIN` + `http://localhost:3000` / `http://127.0.0.1:3000` + `window.location.origin`) and avoid broadcasting `incidentId` to `"*"` (either send `{ type: 'chakadola:pwa-ready' }` without `incidentId`—since `BystanderView.tsx:90` never reads `incidentId` from the message—or post strictly to the validated `parentOrigin`).
  3. Add `headers()` in `apps/web/next.config.ts` (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`) and a lightweight HTTP middleware on `agent-orchestrator/app.py` setting `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store` on `/api/*`.

---

### `SEC-10` — Coordinate Validation Gaps, Unclamped Haversine `asin` Domain Error, Idempotency Key Collision, & Missing PostGIS `DEFAULT` Partition

- **Severity:** **MEDIUM**
- **`/gsd-audit-fix` Classification:** `auto-fixable` (isolated numeric bounds, `min(1.0, a)` clamping, composite idempotency key hashing, leaf-hash removal, and additive SQL `DEFAULT` partition)
- **Locations:**
  - `crates/chakadola-router/src/routes/rakshak.rs:35-67`, `routes/blood.rs:42-78`, `routes/corridor.rs:111-125`
  - `services/agent-orchestrator/src/chakadola_orchestrator/models.py:87-94` (`UpsertIncident`)
  - `services/agent-orchestrator/src/chakadola_orchestrator/seed.py:15-16`; `pmrahat_rules.py:62-63`
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/common.py:34-45`; `pmrahat_service.py:91`
  - `db/migrations/0001_chakadola_core.sql:77-80`
- **Trust Boundary:** `TB-03 / TB-04 / TB-05` (API callers & telemetry inserts crossing into spatial math, idempotency cache, and partitioned PostgreSQL tables)
- **Source Mechanics & Impact:**
  1. **Missing `lat`/`lon` Bounds on 3 Router Endpoints & `UpsertIncident`:** Unlike `routing.rs:58`, `rakshak::nearest` (`rakshak.rs:38`), `blood::search` (`blood.rs:45`), and `corridor::lookahead_route` (`corridor.rs:114`) do not validate `(-90.0..=90.0)` / `(-180.0..=180.0)` or finiteness (`1e308 * 110.574` overflows `f64` to `Inf` inside `spatial::to_xy`). Likewise, `UpsertIncident` (`models.py:87-94`) accepts unvalidated `incident_id: str` and unbounded `lat: float`, `lon: float`.
  2. **Unclamped `math.asin(math.sqrt(a))` Domain Error (`seed.py:16`, `pmrahat_rules.py:63`):** Floating-point rounding on near-antipodal coordinates produces `a = 1.0000000000000002`, raising uncaught `ValueError: math domain error` (`500 Internal Server Error`) unless clamped via `min(1.0, max(0.0, a))`.
  3. **Idempotency Cache Resource Collision & Unbounded Growth (`routes/common.py:34-45`, `pmrahat_service.py:91`):** `idem_lookup(ctx, "api11", idempotency_key)` keys solely on `(scope, key)` without binding `case_id` or a SHA-256 hash of the request payload—reusing the same `Idempotency-Key` header across two different `case_id`s returns the first case's response without approving the second—and `ctx.repo.idempotency` has no max-size eviction (`collections.OrderedDict` / LRU). Also in `pmrahat_service.py:91`, when `repo.save_case` fails after `_append_leaf`, `ctx.repo.local_leaves[inc["incident_id"]].pop()` removes the last element blindly rather than removing the specific failed leaf under concurrent requests.
  4. **Hardcoded 2-Month Partition Window on `ais140_packet_logs` (`0001_chakadola_core.sql:77-80`):** Only `ais140_packet_logs_2026_12` and `ais140_packet_logs_2027_01` exist, with no `DEFAULT` partition; any AIS-140 packet timestamped outside Dec 2026–Jan 2027 fails PostgreSQL insertion (`no partition of relation "ais140_packet_logs" found for row`).
- **Smallest Surgical Remediation:**
  1. Add `(-90.0..=90.0)` / `(-180.0..=180.0)` coordinate validation to `rakshak.rs`, `blood.rs`, `corridor.rs`, and `Field(..., ge=-90, le=90)` / `Field(..., ge=-180, le=180)` + `require_uuid` on `UpsertIncident`.
  2. Replace `math.asin(math.sqrt(a))` with `math.asin(math.sqrt(min(1.0, max(0.0, a))))` in `seed.py:16` and `pmrahat_rules.py:63`.
  3. Include `(scope, resource_id, body_sha256, key)` in `idem_lookup`/`idem_store` (returning `409 IDEMPOTENCY_KEY_CONFLICT` if the same key is replayed with a different resource/body), cap `ctx.repo.idempotency` at `4_096` entries, and remove the exact `leaf` reference on rollback in `pmrahat_service.py:91`.
  4. Add `CREATE TABLE IF NOT EXISTS ais140_packet_logs_default PARTITION OF ais140_packet_logs DEFAULT;` to a new migration (or `0001_chakadola_core.sql` before first production bootstrap).

---

### `SEC-11` — Container, `.dockerignore`, CI/CD & Health-Endpoint Hardening Defects

- **Severity:** **LOW** (Defense-in-Depth & Deployment Reliability)
- **`/gsd-audit-fix` Classification:** `auto-fixable`
- **Locations:**
  - `apps/rakshak-pwa/Dockerfile:11, 19-23`
  - `apps/web/Dockerfile:12, 35-38`
  - `.dockerignore:1-13`
  - `services/vision-moi/Dockerfile:27`
  - `services/agent-orchestrator/src/chakadola_orchestrator/routes/reads.py:24-26`
  - `.github/workflows/deploy-gcp.yml:76, 99-101`
  - `.github/workflows/security-audit.yml:24-31`
- **Trust Boundary:** `TB-05 / TB-06` (build/CI supply chain, container runtime privilege, and unauthenticated operational metadata)
- **Source Mechanics & Impact:**
  1. **Root Container & Unfrozen Install in `rakshak-pwa` (`apps/rakshak-pwa/Dockerfile:11, 19`):** Unlike the other 5 Dockerfiles (which create non-root users `ingestor`, `router`, `vision`, `orchestrator`, `web`), `apps/rakshak-pwa/Dockerfile` uses `nginx:1.27-alpine` running master as `root` (`UID 0`) instead of `nginxinc/nginx-unprivileged:1.27-alpine`, and line 11 passes `--no-frozen-lockfile --config.strict-dep-builds=false` instead of `--frozen-lockfile`.
  2. **Missing `public/` Assets & `HEALTHCHECK` in `apps/web/Dockerfile` (`lines 35-38`) + Incomplete `.dockerignore` (`line 13`):** Next.js `output: "standalone"` does not copy `apps/web/public` into `.next/standalone`, so `/favicon.svg`, `/og-image.png`, and `/brand/*` 404 inside Docker unless explicitly copied (`COPY --from=build --chown=web:web /repo/apps/web/public ./apps/web/public`), and `apps/web/Dockerfile` lacks a `HEALTHCHECK`. Also `.dockerignore` excludes `.env` (`line 13`) but **not** `.env.*`, `.env.local`, or `*.tfstate*`, risking accidental inclusion of local workstation env files during `COPY . .` (`apps/web/Dockerfile:12`). Meanwhile `services/vision-moi/Dockerfile:27` runs `urlopen('http://127.0.0.1:8083/health')` without `timeout=2`.
  3. **Broken Dockerfile Path & Unverified Binary Download in `.github/workflows/deploy-gcp.yml` (`lines 76, 99-101`):** `deploy-gcp.yml:76` passes `-f infra/docker/${{ matrix.service }}.Dockerfile` (a directory that does not exist; Dockerfiles live inside each crate/service/app directory), and lines 99–101 `curl` + `sudo apt-get install` `hurl_6.0.0_amd64.deb` from GitHub Releases with zero SHA-256 checksum verification inside a job holding `id-token: write` GCP Federation permissions. Additionally, `.github/workflows/security-audit.yml:24` uses floating `zricethezav/gitleaks:latest` instead of a pinned digest/tag and omits `pip-audit` Python dependency scanning (`MAP.md:29`).
  4. **Internal Error Detail Disclosure on `GET /health` (`reads.py:24, 26`):** `GET /health` returns raw `ctx.repo.pg.last_error` (`psycopg` exception message, which can contain internal hostnames, Cloud SQL socket paths, or database roles) and `ctx.live.last_error` to unauthenticated callers.
- **Smallest Surgical Remediation:**
  1. Switch `apps/rakshak-pwa/Dockerfile` runtime stage to `nginxinc/nginx-unprivileged:1.27-alpine` (listening on `:3001` as non-root `UID 101`) and use `pnpm install --frozen-lockfile`.
  2. Add `COPY --from=build --chown=web:web /repo/apps/web/public ./apps/web/public` and a `HEALTHCHECK` to `apps/web/Dockerfile`; add `.env.*`, `!.env.example`, and `*.tfstate*` to `.dockerignore`; add `timeout=2` to `services/vision-moi/Dockerfile:27`.
  3. Map each matrix service in `.github/workflows/deploy-gcp.yml` to its real Dockerfile path (`crates/chakadola-ingestor/Dockerfile`, etc.), verify `SHA256` before installing `hurl_6.0.0_amd64.deb`, pin `zricethezav/gitleaks` to a release tag/SHA in `security-audit.yml`, and add `uvx pip-audit` over `services/agent-orchestrator` and `services/vision-moi`.
  4. Sanitize `GET /health` in `reads.py:24-26` to return boolean readiness flags (`persistence_degraded: bool`, `live_ai_degraded: bool`) instead of raw exception strings while logging detailed errors server-side.

---

## 5. Recommended `/gsd-audit-fix` Wave Execution Order

To remediate all `auto-fixable` items safely with zero merge conflicts across crates, Python services, and frontend apps:

- **Wave 1 — Life-Safety Wire Compatibility & Memory/DoS Boundaries (`SEC-04`, `SEC-05`, `SEC-06`):**
  1. Align `CHK1` 8-field SMS codec across `apps/rakshak-pwa/src/sos/smsCodec.ts` and `crates/chakadola-ingestor/src/sms_codec.rs` + harden `FusionIndex` timestamp skew/saturating math (`SEC-06`).
  2. Add bounded `take()` + idle timeout + connection semaphore to `crates/chakadola-ingestor/src/tcp.rs` (`SEC-04`).
  3. Add streaming upload byte caps, in-RAM multipart slicing (eliminating `/tmp` unredacted video spills per `DPDP Sec 7(f)`), `sample_hz >= 10.0` + IMU array bounds, and video dimension caps in `services/vision-moi` & `services/agent-orchestrator` (`SEC-05`).
- **Wave 2 — Cryptographic Trust, Gateway Isolation & Mode Locking (`SEC-01`, `SEC-02`, `SEC-03`, `SEC-07a/c`):**
  1. Add `require_hfr_id()` validation + URL encoding in `routes/hospital.py` (`SEC-01`).
  2. Remove untrusted `emt_ed25519_pubkey_hex` override, gate `demo_emt_key` + `/internal/rah-veer/demo-emt-sign` to `sandbox_local`, add `exp`/`jti` to `settlement_jwt`, and fail closed in `NodeKey::from_env()` outside `sandbox_local` (`SEC-02`, `SEC-03`).
  3. Fix `DPI_ADAPTER_MODE=production_nic` in `config.py`, gate `/simulator/chaos` + `/simulator/replay`, and append `HospitalDiversionLogged` in `hospitals.rs` (`SEC-07a`, `SEC-07c`).
  4. Scope `CHAKADOLA_NODE_ED25519_SEED_HEX` strictly to `router` and `ingestor.public = false` in `infra/terraform-gcp/main.tf` & `docker-compose.yml` (`SEC-03`).
- **Wave 3 — Privacy (`R-06`), Browser Framing/Headers & Hardening (`SEC-08`, `SEC-09`, `SEC-10`, `SEC-11`):**
  1. Harden `/triage/voice` & `Rah-Veer` PII regexes + RFC 3339 `handover_timestamp_utc` + per-incident `rakshak-pwa` `Ed25519` key rotation (`SEC-08`).
  2. Add `frame-ancestors 'self' http://localhost:3000 http://127.0.0.1:3000` + security headers across `nginx.conf` (preserving `/bystander`!), `next.config.ts`, `agent-orchestrator/app.py`, and origin-lock `postMessage` (`SEC-09`).
  3. Apply coordinate/Haversine/idempotency/partition bounds (`SEC-10`) and Dockerfile/CI/health hardening (`SEC-11`).
- **Human Architectural Gate (`SEC-07b`, `manual-only`):**
  - Wire Parichay / ABDM / EMAS-108 OIDC JWT verification and internal service-to-service auth for `SHO` (`API-11`), `Hospital TPL` (`API-07`), `ATCS` (`API-15`), and `/internal/*` routes prior to live production cutover.
