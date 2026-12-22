# ADR-0003: Dual-Store Cloud SQL (`PostgreSQL 16 + PostGIS 3.4`) System of Record + Firestore Realtime Operational Mirror
> Project: **CHAKADOLA** · Owner: Principal Data & Geospatial Systems Architect · Status: Accepted v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../../MAP.md) · [PROJECT_BRIEF](../../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [DATA_MODEL](../DATA_MODEL.md) · [ADR-0000](./ADR-0000-template.md) · [ADR-0006](./ADR-0006-gcp-mumbai-cloudrun-edge-offline-cascade.md)

---

## Status & Metadata
- **ADR ID:** `ADR-0003`
- **Status:** `Accepted`
- **Date:** `2026-12-18`
- **Deciders:** Principal Data Architect, Backend & Frontend Leads
- **Mapped IDs:** `E-01..E-14`, `F-04`, `F-06`, `F-07`, `F-09`, `F-10`, `API-05..API-11`, `API-18`

---

## Context and Problem Statement
CHAKADOLA requires both:
1. **Strict ACID Relational & Spatial Integrity:** Atomic trauma-bay + last-unit `O-Negative` blood soft-locks (`API-08`, avoiding two `108` ambulances racing for the same single ventilator), `ST_DWithin` GiST spatial joins across NH-16 hospitals and `Rakshaks`, monthly partitioned `AIS-140` logs (`E-03`), and an immutable append-only `MerkleAuditLeaf` chain (`E-12`).
2. **Low-Latency Multi-Screen Realtime Push (`<30 ms`):** Command consoles, ER Trauma Desks (`P-03`), `108` cab tablets (`P-02`), and Police SHO `eDAR` cards (`P-04`) need instant live synchronization without hammering transactional tables with `1 Hz` polling loops.

## Decision Drivers
- Zero race conditions on `HospitalFacilityTPL` (`E-05`) and `BloodStockSnapshot` (`E-06`) reservations.
- Sub-30ms UI state synchronization across fluctuating 4G ambulance links.
- Zero raw PII exposed in browser-subscribed real-time collections (`DPDP Act 2023`).
- 100% offline local Docker parity (`just demo`).

## Considered Options
1. **Firestore / NoSQL Document Store Only:** Effortless real-time UI listeners, but lacks PostGIS spatial operators, partitioned `AIS-140` relational joins, and row-level `FOR UPDATE SKIP LOCKED` clinical resource locking.
2. **PostgreSQL `16` + `PostGIS 3.4` Only (Client HTTP Polling):** Strong ACID + spatial guarantees, but `500+` concurrent tablets polling complex spatial joins every second degrades DB CPU during mass-casualty highway pileups.
3. **Dual-Store CQRS - Cloud SQL `PostgreSQL 16 + PostGIS 3.4` (ACID System of Record for `E-01..E-14`) + Firestore Sanitized Operational Mirror & Rust `API-18` SSE Bus.**

## Decision Outcome
Chosen option: **Option 3 (Cloud SQL `PostgreSQL 16 + PostGIS 3.4` + Firestore Sanitized Mirror / Rust SSE)**.

- **All writes** commit transactionally to PostgreSQL `16` + `PostGIS 3.4` first (`E-01..E-14`).
- Within the commit hook / outbox publisher, a **PII-stripped operational projection** (`live_incidents`, `live_hospitals`, `live_ambulances`) is pushed asynchronously to Firestore (`asia-south1`) and broadcast over `chakadola-ingestor`'s in-memory `TokioBroadcastBus` (`API-18`, `<5 ms`).
- In offline local `docker compose` mode (`just demo`), the projection adapter targets the local Firestore Emulator (`:8085`) + Redis (`:6379`) + `API-18` SSE seamlessly.

### Consequences
- **Good:** `0` double-booked ICU ventilators or blood units; `<30 ms` live dashboard reactivity; `0` PII in client-facing realtime documents.
- **Bad / Trade-offs:** Eventual consistency (`~15–35 ms`) between PostGIS commit and Firestore mirror - acceptable because authoritative clinical locks (`API-08`) and `PM-RAHAT` approvals (`API-11`) always read/write PostGIS directly.

## Verification & Compliance Check
- `cargo nextest` concurrency test spawns `20` parallel `API-08` soft-lock requests against a hospital with `1` free ventilator and asserts exactly `1` `201 Created` and `19` `409 CHKD_ERR_SOFTLOCK_CONFLICT` responses.
