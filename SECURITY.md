# Security Policy — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (`ଚକାଡୋଳା`) · Owner: Security & Statutory Compliance Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [SECURITY_ARCHITECTURE](./docs/06-security-compliance/SECURITY_ARCHITECTURE.md) · [THREAT_MODEL](./docs/06-security-compliance/THREAT_MODEL.md) · [PRIVACY](./docs/06-security-compliance/PRIVACY.md) · [RUNBOOK](./docs/05-ops/RUNBOOK.md)

## 1. Supported Versions

| Version | Scope | Security Updates |
| :--- | :--- | :--- |
| **`1.0.x` (`main`)** | CoERS Road Safety Hackathon 2027 & Odisha NH-16 Pilot Baseline | Active (`SEV-1` immediate hotfix) |
| **`< 1.0.0`** | Early prototypes | Unsupported |

## 2. Reporting a Vulnerability & CERT-In / DPDP Escalation SLAs

Because CHAKADOLA orchestrates life-critical emergency trauma dispatch (`108` / `CoERS TPL`), statutory cashless hospital pre-authorization (`PM-RAHAT` `S.O. 2489(E)`), and Good Samaritan cryptographic unlinkability (`MV Act Section 134A`), security findings are triaged on mission-critical SLAs:

- **Do NOT open a public GitHub issue for security vulnerabilities.**
- Report privately via GitHub Security Advisories (`Security -> Report a vulnerability`) or encrypted email to the project security maintainers documented in [`docs/05-ops/RUNBOOK.md`](./docs/05-ops/RUNBOOK.md).

| Severity | Examples | Triage Ack SLA | Patch / Mitigation SLA | Statutory Reporting Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **Critical (`SEV-1`)** | Bystander `Ed25519` PII deanonymization, ATLS clinical prompt bypass, `PM-RAHAT` Merkle forgery, RCE/SSRF | **`< 1 hour`** | **`< 4 hours`** | **CERT-In `< 6 hours`** (Apr 2022 Directions) + **DPDP Board `< 72 hours`** if personal data affected |
| **High (`SEV-2`)** | Auth bypass on ER `TPL` heartbeat, `AIS-140` packet spoofing bypass | **`< 4 hours`** | **`< 24 hours`** | CERT-In `< 6 hours` if exploited |
| **Medium / Low** | Rate-limit drift, non-sensitive dependency CVE | **`< 24 hours`** | **`< 7 days`** | Logged in quarterly audit |

## 3. Core Cryptographic & Privacy Guarantees
- **On-Edge Visual Redaction:** Uninvolved faces and license plates are blurred in volatile RAM prior to disk/GCS persistence.
- **Zero-PII Good Samaritan Protection:** `eDAR` receives only `SHA-256(pk_B)` of an ephemeral device-held `Ed25519` public key.
- **Court-Grade Integrity:** Every crash-to-admission state transition is chained in an `RFC 6962` `SHA-256` Merkle tree stored on GCP `asia-south1` Object-Lock WORM storage (`BSA 2023 Section 63(4)(c)` compliant).
