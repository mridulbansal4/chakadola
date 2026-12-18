# ADR-0000: MADR Architecture Decision Record Template — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Distributed Systems Architect · Status: Accepted v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../../MAP.md) · [PROJECT_BRIEF](../../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [TECH_STACK](../TECH_STACK.md) · [ADR-0001](./ADR-0001-rust-python-polyglot-hotpath.md)

---

## Status & Metadata
- **ADR ID:** `ADR-XXXX`
- **Status:** `Proposed | Accepted | Deprecated | Superseded by ADR-YYYY`
- **Date:** `YYYY-MM-DD`
- **Deciders:** CHAKADOLA Core Engineering & Clinical Advisory Group
- **Mapped Features / Models / Risks:** `F-xx`, `E-xx`, `API-xx`, `M-xx`, `R-xx`

---

## Context and Problem Statement
Describe the technical, clinical, statutory (e.g., `PM-RAHAT` Gazette `S.O. 2489(E)`, `DPDP Act 2023`, `BSA 2023 Section 63`), or highway-infrastructure constraint forcing an architectural choice, including measurable SLOs (p99 latency, offline survival, ₹ unit cost).

## Decision Drivers
- **Life-Safety & Zero Clinical Hallucination (`R-01`, `R-02`)**
- **Sub-Second Tail Latency & Rural Dead-Zone Resilience (`R-07`)**
- **Indian Sovereign DPI Interoperability & Residency (`asia-south1`)**
- **1-Command Offline Judge Reproducibility (`CoERS Rule 03`, `R-10`)**

## Considered Options
1. **Option A** — Summary
2. **Option B** — Summary
3. **Option C** — Summary

## Decision Outcome
Chosen option: **Option X**, because `<concrete quantitative & statutory justification>`.

### Consequences
- **Good:** Measurable benefits.
- **Bad / Trade-offs:** Operational or complexity cost accepted and how it is mitigated.

## Verification & Compliance Check
Concrete `hurl`, `oha`, `cargo nextest`, `Playwright`, or `Promptfoo` assertion verifying this ADR remains enforced in CI (`Rustyard 0.18.0`).
