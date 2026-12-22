# Security Policy - CHAKADOLA (`ଚକାଡୋଳା`)

CHAKADOLA coordinates emergency trauma dispatch (`108` / `CoERS TPL`), statutory cashless hospital pre-authorization (`PM-RAHAT` `S.O. 2489(E)`), and Good Samaritan cryptographic unlinkability (`MV Act Section 134A`). Security reports are handled under mission-critical response SLAs aligned with Indian statutory requirements.

Related references: [`SECURITY_ARCHITECTURE.md`](./docs/06-security-compliance/SECURITY_ARCHITECTURE.md) · [`THREAT_MODEL.md`](./docs/06-security-compliance/THREAT_MODEL.md) · [`PRIVACY.md`](./docs/06-security-compliance/PRIVACY.md) · [`COMPLIANCE.md`](./docs/06-security-compliance/COMPLIANCE.md) · [`RUNBOOK.md`](./docs/05-ops/RUNBOOK.md)

---

## 1. Supported Versions

| Version | Branch / Scope | Security Support |
| :--- | :--- | :--- |
| **`1.0.x`** | `main` (active release baseline) | Supported - immediate hotfix for `SEV-1` / `SEV-2` |
| **`< 1.0.0`** | Historical prototypes | Unsupported |

---

## 2. Reporting a Vulnerability

**Do NOT open a public GitHub issue, pull request, or discussion for suspected security vulnerabilities, PII leaks, or cryptographic flaws.**

Submit privately via **GitHub Security Advisories**:
- `https://github.com/mridulbansal4/chakadola/security/advisories/new`

Include in your report:
1. Affected component (`crates/*`, `services/*`, `apps/*`, `db/*`, or `infra/*`) and runtime mode (`sandbox_local`, `hybrid_live_ai`, or `production_nic`).
2. Minimal reproduction steps or proof-of-concept using **synthetic test data only** (never real patient or bystander PII).
3. Impact assessment (clinical safety, bystander deanonymization, Merkle forgery, or availability).

---

## 3. Response & Statutory Escalation SLAs

| Severity | Representative Examples | Initial Ack | Mitigation / Patch Target | Statutory Escalation Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **Critical (`SEV-1`)** | Bystander `Ed25519` PII deanonymization, ATLS clinical lock bypass (`R-01`), Merkle root/signature forgery, RCE/SSRF | `< 1 hour` | `< 4 hours` | **CERT-In `< 6 hours`** (Apr 2022 Directions) · **DPDP Board `< 72 hours`** if personal data affected |
| **High (`SEV-2`)** | Auth bypass on ER `TPL` heartbeat (`API-07`), `PM-RAHAT` Clause 6.8 lock bypass, `AIS-140` DoS/spoofing bypass | `< 4 hours` | `< 24 hours` | **CERT-In `< 6 hours`** if actively exploited |
| **Medium (`SEV-3`)** | Rate-limit drift, non-sensitive dependency CVE, header hardening gap | `< 24 hours` | `< 7 days` | Tracked in release audit |
| **Low (`SEV-4`)** | Documentation mismatch, minor hardening suggestion | `< 3 days` | Next minor release | Tracked in issue backlog |

---

## 4. Security & Privacy Architecture Invariants

- **Fail-Closed Production Mode:** `DPI_ADAPTER_MODE=production_nic` and `hybrid_live_ai` panic on startup if the `Ed25519` signing seed is unset or zero, and disable sandbox replay endpoints. Deterministic seeds are permitted exclusively in `sandbox_local`.
- **Zero-PII Good Samaritan Tokens (`Sec 134A`):** `eDAR` records only `SHA-256(pk_B)`. Claim signing uses domain-separated `CHK-RAHVEER-CLAIM-v1|` envelopes; requests containing personal identity fields are rejected with HTTP `422` (`31/31` red-team checks passing).
- **In-RAM Visual Redaction (`DPDP Sec 7(f)`):** Uninvolved faces and license plates are blurred in volatile memory prior to encoding or storage, ensuring zero unredacted `/tmp` disk spills.
- **Tamper-Evident Evidence Chain (`BSA 2023 Sec 63`):** Incident events (`T0 → T4`) form an `RFC 6962` `SHA-256` Merkle tree protected by an append-only PostgreSQL trigger blocking `UPDATE`, `DELETE`, and `TRUNCATE`, paired with GCP `asia-south1` Object-Lock WORM bucket policies in production.
- **Clock Synchronization:** Production deployments synchronize against **NIC NTP (`samay1.nic.in`)** for `CERT-In` log correlation and `BSA Section 63` admissibility.
- **Clinical Guardrail (`R-01`):** Outbound first-aid audio/text is strictly enum-locked to verified catalog nodes, preventing prompt-injection attacks from generating harmful medical advice.

---

## 5. Automated Supply-Chain & Security Controls

GitHub Actions workflows under [`.github/workflows/`](./.github/workflows/) continuously enforce:
- **`security-audit.yml`:** Secret scanning (`Gitleaks`), `cargo-audit`, `pip-audit`, and `pnpm audit`.
- **`ai-evals.yml`:** Clinical zero-hallucination, `PM-RAHAT` statutory clause accuracy, and `Rah-Veer` PII boundary red-team gates.
- **`ci.yml`:** Strict Rust compiler lints (`-D warnings`), Python `ruff`, OpenAPI 3.1 contract validation, and WCAG 2.2 AA accessibility audits.
- **`dependabot.yml`:** Weekly dependency updates for Cargo, npm, pip, and monthly updates for GitHub Actions and Docker.

---

## 6. Safe Harbor

Good-faith security research performed against your own local `sandbox_local` deployment (without accessing real citizen data, degrading live public services, or causing physical harm) is welcomed and appreciated.
