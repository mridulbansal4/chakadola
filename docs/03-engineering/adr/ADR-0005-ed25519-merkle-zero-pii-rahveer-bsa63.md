# ADR-0005: RFC 6962 `SHA-256` Merkle Ledger + `Ed25519` Zero-PII `Rah-Veer` & `BSA 2023 Section 63` Proofs (No Gas-Fee Blockchain)
> Project: **CHAKADOLA** · Owner: Principal Cryptography, Privacy & Legal-Tech Architect · Status: Accepted v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../../MAP.md) · [PROJECT_BRIEF](../../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [DATA_MODEL](../DATA_MODEL.md) · [COMPLIANCE](../../06-security-compliance/COMPLIANCE.md) · [PRIVACY](../../06-security-compliance/PRIVACY.md)

---

## Status & Metadata
- **ADR ID:** `ADR-0005`
- **Status:** `Accepted`
- **Date:** `2026-12-18`
- **Deciders:** Cryptography Architect, Legal/DPDP Compliance Lead
- **Mapped IDs:** `F-07`, `F-08`, `F-09`, `E-10`, `E-12`, `API-12`, `API-13`, `API-14`, `R-05`, `R-06`

---

## Context and Problem Statement
CHAKADOLA must solve two high-stakes trust and privacy problems simultaneously:
1. **Defeating Staged-Accident Fraud & Admitting Digital Crash Proofs in Court (`F-09`, `R-05`):** NHA's National Anti-Fraud Unit (`NAFU` for ₹1.5L `PM-RAHAT`), Police SHOs (`eDAR`), and Motor Accident Claims Tribunals (`MACT`) require tamper-evident proof that `T0 Crash -> T1 Rakshak -> T2 108 -> T3 ER -> T4 Police Sign-Off` occurred at real physical coordinates and timestamps, certified under **Section 63(4)(c) of the Bharatiya Sakshya Adhiniyam (BSA), 2023** (which replaced Section 65B of the Indian Evidence Act).
2. **Eliminating the `Rah-Veer` Clause 7.1 Bystander PII Trap (`F-08`, `R-06`):** MoRTH's April 2025 `Rah-Veer` scheme offers ₹25,000 to Good Samaritans, yet Clause 7.1's police-letterhead form records the bystander's full name, phone, and address - deterring `33%` of Indian bystanders who fear police station summonses or blame.

## Decision Drivers
- Sub-millisecond signing on ₹8,000 offline smartphones and Rust Cloud Run nodes with **`₹0` per-transaction fee**.
- Direct statutory compliance with **Indian `BSA 2023 Section 63` (Schedule Part A & Part B hash disclosure)** and **`DPDP Act 2023` data minimization**.
- Explicit `PROJECT_BRIEF.md` Non-Goal #3: *Strictly NOT a cryptocurrency or gas-fee blockchain.*

## Considered Options
1. **Public EVM / L2 Blockchain (`Polygon` / `Ethereum` Smart Contracts):** Incurs gas fees, RPC outages, wallet seed-phrase UX friction for rural dhaba owners, `2–12s` block finality, and adds **zero extra legal admissibility** under Indian `BSA 2023 Section 63` beyond a standard cryptographic `SHA-256` hash + digital signature!
2. **Permissioned `Hyperledger Fabric` Cluster:** Demands `4+` persistent orderer/peer VMs (`₹35,000+/month` idle cost), breaking scale-to-zero Cloud Run economics and 1-command laptop `docker compose` simplicity.
3. **Certificate-Transparency-Grade `RFC 6962` `SHA-256` Append-Only Merkle Tree (`rs_merkle 1.4`) + `Ed25519` (`ed25519-dalek 2.1` / `tweetnacl`) Zero-PII Handshake + `Typst` `BSA 2023 Section 63` Statutory PDF Generator.**

## Decision Outcome
Chosen option: **Option 3 (`RFC 6962` `SHA-256` Merkle Ledger + `Ed25519` Zero-PII `Rah-Veer` PoA + `Typst` `BSA Sec 63` PDF)**.

1. **Zero-PII `Rah-Veer` Proof-of-Assistance (`E-10`):**
   - Bystander's browser (`apps/rakshak-pwa`) generates an ephemeral `Ed25519` keypair `(pk_B, sk_B)` locally offline.
   - At ambulance handover, the `108` EMT tablet scans the bystander's signed QR `{incident_id, pk_B, geohash7, ts_utc}` and counter-signs with `sk_EMT` (`API-12`).
   - Only `ephemeral_pubkey_hash = SHA-256(pk_B)` is written to `eDAR` (`0` name, `0` phone, `0` address exposed to police!). Once the hospital CMO certifies major trauma on `TMS 2.0`, the bystander proves ownership of `sk_B` directly to the District Magistrate / `PFMS` DBT portal (`API-13`) to claim ₹25,000.
2. **Tamper-Evident `RFC 6962` Audit Ledger & `BSA 2023 Sec 63` Certificate (`E-12`):**
   - `crates/chakadola-crypto` hashes every lifecycle event into an append-only `SHA-256` Merkle tree (`<0.3 ms`), anchored periodically to an immutable GCS Object-Lock WORM bucket, and renders a court-ready **BSA 2023 Section 63 Part A & Part B PDF** via `Typst` in `<15 ms` (`API-14`).

### Consequences
- **Good:** `₹0` gas cost, `<0.3 ms` latency, works 100% offline during QR handover, directly satisfies Indian courtroom & NAFU statutory formats.
- **Bad / Trade-offs:** If a bystander factory-resets their phone before claiming ₹25,000, `sk_B` could be lost - mitigated by allowing an optional 1-tap encrypted local `.poa` passkey/PDF download at handover.

## Verification & Compliance Check
- `just verify-merkle` (`cargo nextest -p chakadola-crypto`) mutates 1 byte in a historical `E-12` payload and asserts `RFC 6962` inclusion verification fails (`Err(TamperedLeafDigest)`) and `PostgreSQL` trigger `trg_immutable_merkle_leaves` blocks `UPDATE/DELETE`.
