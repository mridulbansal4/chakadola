"""Repository: in-memory read model (always) + optional Postgres write-through (DATABASE_URL, psycopg 3).

Postgres writes follow db/migrations/0001_chakadola_core.sql exactly (no schema changes). A failed DB write is
logged and never breaks the emergency path. Router-owned E-10/E-12/E-14 rows are mirrored by ledger_store.py.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from collections import OrderedDict
from datetime import datetime, timedelta
from typing import Any

log = logging.getLogger(__name__)
DPDP_PURGE_DAYS = 30
PG_FAILURE_COOLDOWN_S = 5.0


class Repository:
    def __init__(self) -> None:
        self.incidents: dict[str, dict[str, Any]] = {}
        self.evidence: dict[str, list[dict[str, Any]]] = {}
        self.triage: dict[str, list[dict[str, Any]]] = {}
        self.routes: dict[str, list[dict[str, Any]]] = {}
        self.cases: dict[str, dict[str, Any]] = {}
        self.poa_tokens: dict[str, dict[str, Any]] = {}
        self.dpdp_logs: dict[str, dict[str, Any]] = {}
        self.local_leaves: list[dict[str, Any]] = []
        self.replays: dict[str, dict[str, Any]] = {}
        self.idempotency: OrderedDict[str, tuple[str, str, str, int, Any]] = OrderedDict()
        self.pg: PostgresSink | None = None
        self.mirrored_roots: set[str] = set()  # E-12 roots written by merkle_append (shared with LedgerStore)

    @property
    def backend(self) -> str:
        return "postgres" if self.pg and self.pg.ok else "memory"

    def case_for_incident(self, incident_id: str) -> dict[str, Any] | None:
        return next((c for c in self.cases.values() if c["incident_id"] == incident_id), None)

    def leaves_for(self, incident_id: str) -> list[dict[str, Any]]:
        rows = [x for x in self.local_leaves if x.get("incident_id") == incident_id]
        return sorted(rows, key=lambda x: int(x.get("leaf_index", 0)))

    async def save_incident(self, inc: dict[str, Any]) -> None:
        self.incidents[inc["incident_id"]] = inc
        if self.pg:
            await self.pg.upsert_incident(inc)

    async def add_evidence(self, ev: dict[str, Any]) -> None:
        self.evidence.setdefault(ev["incident_id"], []).append(ev)
        if self.pg:
            await self.pg.insert_evidence(ev)

    async def add_triage(self, row: dict[str, Any]) -> None:
        self.triage.setdefault(row["incident_id"], []).append(row)
        if self.pg:
            await self.pg.insert_triage(row)

    async def add_route(self, row: dict[str, Any]) -> None:
        self.routes.setdefault(row["incident_id"], []).append(row)
        if self.pg:
            await self.pg.insert_route(row)

    async def save_case(self, case: dict[str, Any]) -> None:
        self.cases[case["case_id"]] = case
        if self.pg:
            await self.pg.upsert_case(case)

    async def log_dpdp(self, incident_id: str, now: datetime, log_id: str) -> dict[str, Any]:
        if incident_id in self.dpdp_logs:
            return self.dpdp_logs[incident_id]
        row = {"log_id": log_id, "incident_id": incident_id, "legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY",
               "invoked_at": now, "abdm_consent_artefact_id": None,
               "auto_purge_scheduled_at": now + timedelta(days=DPDP_PURGE_DAYS)}
        self.dpdp_logs[incident_id] = row
        if self.pg:
            await self.pg.insert_dpdp(row)
        return row


class PostgresSink:
    def __init__(self, url: str) -> None:
        self.url = url
        self.ok = False
        self.last_error: str | None = None
        self._cooldown_until: float = 0.0
        self.merkle_leaf_is_always_identity: bool = True

    def _connect_sync(self) -> None:
        import psycopg

        with psycopg.connect(self.url, connect_timeout=2) as conn:
            conn.execute("SELECT 1 FROM crash_incidents LIMIT 1")
            row = conn.execute(
                """SELECT identity_generation FROM information_schema.columns
                   WHERE table_name = 'merkle_audit_leaves' AND column_name = 'leaf_index'"""
            ).fetchone()
            self.merkle_leaf_is_always_identity = bool(row and row[0] == "ALWAYS")

    def _exec_sync(self, sql: str, params: tuple[Any, ...]) -> None:
        import psycopg

        with psycopg.connect(self.url, connect_timeout=2) as conn:
            conn.execute(sql, params)
            conn.commit()

    async def connect(self) -> bool:
        # sync psycopg in a worker thread: portable (async psycopg cannot use Windows' ProactorEventLoop)
        try:
            await asyncio.to_thread(self._connect_sync)
            self.ok = True
            self.last_error = None
            self._cooldown_until = 0.0
        except Exception as exc:  # noqa: BLE001 - any failure => memory mode
            self.ok = False
            self.last_error = f"{type(exc).__name__}: {exc}"[:300]
        return self.ok

    def _fetch_sync(self, sql: str, params: tuple[Any, ...]) -> list[tuple[Any, ...]]:
        import psycopg

        with psycopg.connect(self.url, connect_timeout=2) as conn:
            return list(conn.execute(sql, params).fetchall())

    async def fetch(self, sql: str, params: tuple[Any, ...]) -> list[tuple[Any, ...]]:
        if not self.ok or time.monotonic() < self._cooldown_until:
            return []
        try:
            rows = await asyncio.to_thread(self._fetch_sync, sql, params)
            self.last_error = None
            return rows
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"{type(exc).__name__}: {exc}"[:300]
            self._cooldown_until = time.monotonic() + PG_FAILURE_COOLDOWN_S
            log.warning("postgres read failed (circuit open %.0fs): %s", PG_FAILURE_COOLDOWN_S, self.last_error)
            return []

    async def exec(self, sql: str, params: tuple[Any, ...]) -> None:
        """Public best-effort write (used by ledger_store for router-owned E-10/E-12/E-14)."""
        await self._exec(sql, params)

    async def _exec(self, sql: str, params: tuple[Any, ...]) -> None:
        if not self.ok or time.monotonic() < self._cooldown_until:
            return
        try:
            await asyncio.to_thread(self._exec_sync, sql, params)
            self.last_error = None
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"{type(exc).__name__}: {exc}"[:300]
            self._cooldown_until = time.monotonic() + PG_FAILURE_COOLDOWN_S
            log.warning("postgres write failed (continuing in-memory): %s", self.last_error)

    async def upsert_incident(self, i: dict[str, Any]) -> None:
        await self._exec(
            """INSERT INTO crash_incidents (incident_id, detected_at_utc, ntp_synced, geom_point, chainage_nh,
                 trigger_sources, moi_vector, predicted_iss_tier, status, merkle_root_hash)
               VALUES (%s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s, %s, %s::jsonb, %s, %s, %s)
               ON CONFLICT (incident_id) DO UPDATE SET trigger_sources = EXCLUDED.trigger_sources,
                 moi_vector = EXCLUDED.moi_vector, predicted_iss_tier = EXCLUDED.predicted_iss_tier,
                 status = EXCLUDED.status, merkle_root_hash = EXCLUDED.merkle_root_hash, updated_at_utc = NOW()""",
            (i["incident_id"], i["detected_at_utc"], i["ntp_synced"], i["lon"], i["lat"], i["chainage_nh"][:64],
             i["trigger_sources"], json.dumps(i.get("moi_vector") or {}), i["predicted_iss_tier"], i["status"],
             i["merkle_root_hash"]),
        )

    async def insert_evidence(self, e: dict[str, Any]) -> None:
        # offending VRN is RESTRICTED_ENCRYPTED (BYTEA AES-GCM); without a KMS key in sandbox we store NULL.
        await self._exec(
            """INSERT INTO kinematic_moi_evidence (evidence_id, incident_id, camera_or_sensor_id, delta_v_kmh, peak_g,
                 rollover_flag, ejection_flag, fire_smoke_flag, entrapment_flag, offending_vrn_anpr,
                 redacted_clip_gcs_uri, sha256_digest, captured_at_utc)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,NULL,%s,%s,COALESCE(%s::timestamptz, NOW()))
               ON CONFLICT (sha256_digest) DO NOTHING""",
            (e["evidence_id"], e["incident_id"], e["camera_or_sensor_id"][:64], e["delta_v_kmh"], e["peak_g"],
             e["rollover_flag"], e["ejection_flag"], e["fire_smoke_flag"], e["entrapment_flag"],
             e["redacted_clip_gcs_uri"], e["sha256_digest"], e.get("captured_at_utc")),
        )

    async def insert_triage(self, t: dict[str, Any]) -> None:
        await self._exec(
            """INSERT INTO triage_assessments (triage_id, incident_id, airway_status, hemorrhage_severe,
                 gcs_proxy_unconscious, entrapped, shock_index_est, syndromic_vector, language_code,
                 transcript_redacted, assessed_at_utc)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,COALESCE(%s::timestamptz, NOW()))""",
            (t["triage_id"], t["incident_id"], t["airway_status"], t["hemorrhage_severe"], t["gcs_proxy_unconscious"],
             t["entrapped"], t["shock_index_est"], json.dumps(t["syndromic_vector"]), t["language_code"],
             t.get("transcript_redacted"), t.get("assessed_at_utc")),
        )

    async def insert_route(self, r: dict[str, Any]) -> None:
        await self._exec(
            """INSERT INTO routing_decisions (decision_id, incident_id, euclidean_nearest_hfr, selected_optimal_hfr,
                 stabilize_pitstop_hfr, survival_prob_euclidean, survival_prob_chakadola, bypass_reasons,
                 soft_lock_expires_at) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (r["decision_id"], r["incident_id"], r["euclidean_nearest_hfr"], r["selected_optimal_hfr"],
             r.get("stabilize_pitstop_hfr"), r["survival_prob_euclidean"], r["survival_prob_chakadola"],
             list(r.get("bypass_reasons") or []), r["soft_lock_expires_at"]),
        )

    async def upsert_case(self, c: dict[str, Any]) -> None:
        await self._exec(
            """INSERT INTO pm_rahat_preauth_cases (case_id, incident_id, tms_patient_reg_id, edar_victim_id,
                 jurisdiction_ps_code, mvaf_account_bucket, vahan_insurer_code, deadline_24h_48h_utc,
                 police_verified_at, cap_inr, case_status) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (case_id) DO UPDATE SET edar_victim_id = EXCLUDED.edar_victim_id,
                 police_verified_at = EXCLUDED.police_verified_at, case_status = EXCLUDED.case_status""",
            (c["case_id"], c["incident_id"], c["tms_patient_reg_id"], c.get("edar_victim_id"),
             c["jurisdiction_ps_code"], c["mvaf_account_bucket"], c.get("vahan_insurer_code"),
             c["deadline_24h_48h_utc"], c.get("police_verified_at"), c["cap_inr"], c["case_status"]),
        )

    async def insert_dpdp(self, d: dict[str, Any]) -> None:
        await self._exec(
            """INSERT INTO dpdp_emergency_logs (log_id, incident_id, legal_basis, invoked_at, auto_purge_scheduled_at)
               VALUES (%s,%s,%s,%s,%s)""",
            (d["log_id"], d["incident_id"], d["legal_basis"], d["invoked_at"], d["auto_purge_scheduled_at"]),
        )
