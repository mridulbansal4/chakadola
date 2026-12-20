"""Repository: in-memory read model (always) + optional Postgres write-through (DATABASE_URL, psycopg 3).

Postgres writes follow db/migrations/0001_chakadola_core.sql exactly (no schema changes). A failed DB write is
logged and never breaks the emergency path. Router-owned E-10/E-12/E-14 rows are mirrored by ledger_store.py.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import queue
import re
import time
from collections import OrderedDict
from datetime import datetime, timedelta
from typing import Any

log = logging.getLogger(__name__)
DPDP_PURGE_DAYS = 30
PG_FAILURE_COOLDOWN_S = 5.0
PG_POOL_MAX = 8


def _clean_param(v: Any) -> Any:
    if isinstance(v, str):
        return v.replace("\x00", "")
    if isinstance(v, list):
        return [_clean_param(x) for x in v]
    return v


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
        self.idempotency: OrderedDict[str, tuple[str, str, str, int, Any, float]] = OrderedDict()
        self.pg: PostgresSink | None = None
        self.mirrored_roots: set[str] = set()  # E-12 roots written by merkle_append (shared with LedgerStore)
        self.synced_incidents: set[str] = set()

    @property
    def backend(self) -> str:
        return "postgres" if self.pg and self.pg.ok else "memory"

    def case_for_incident(self, incident_id: str) -> dict[str, Any] | None:
        return next((c for c in self.cases.values() if c["incident_id"] == incident_id), None)

    def leaves_for(self, incident_id: str) -> list[dict[str, Any]]:
        rows = [x for x in self.local_leaves if x.get("incident_id") == incident_id]
        return sorted(rows, key=lambda x: int(x.get("leaf_index", 0)))

    async def _ensure_parent_incident(self, incident_id: str) -> None:
        if self.pg and incident_id not in self.synced_incidents and incident_id in self.incidents:
            if await self.pg.upsert_incident(self.incidents[incident_id]):
                self.synced_incidents.add(incident_id)

    async def save_incident(self, inc: dict[str, Any]) -> None:
        self.incidents[inc["incident_id"]] = inc
        if self.pg and await self.pg.upsert_incident(inc):
            self.synced_incidents.add(inc["incident_id"])

    async def add_evidence(self, ev: dict[str, Any]) -> None:
        self.evidence.setdefault(ev["incident_id"], []).append(ev)
        if self.pg:
            await self._ensure_parent_incident(ev["incident_id"])
            await self.pg.insert_evidence(ev)

    async def add_triage(self, row: dict[str, Any]) -> None:
        self.triage.setdefault(row["incident_id"], []).append(row)
        if self.pg:
            await self._ensure_parent_incident(row["incident_id"])
            await self.pg.insert_triage(row)

    async def add_route(self, row: dict[str, Any]) -> None:
        self.routes.setdefault(row["incident_id"], []).append(row)
        if self.pg:
            await self._ensure_parent_incident(row["incident_id"])
            await self.pg.insert_route(row)

    async def save_case(self, case: dict[str, Any]) -> None:
        self.cases[case["case_id"]] = case
        if self.pg:
            await self._ensure_parent_incident(case["incident_id"])
            await self.pg.upsert_case(case)

    async def log_dpdp(self, incident_id: str, now: datetime, log_id: str) -> dict[str, Any]:
        if incident_id in self.dpdp_logs:
            return self.dpdp_logs[incident_id]
        row = {"log_id": log_id, "incident_id": incident_id, "legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY",
               "invoked_at": now, "abdm_consent_artefact_id": None,
               "auto_purge_scheduled_at": now + timedelta(days=DPDP_PURGE_DAYS)}
        self.dpdp_logs[incident_id] = row
        if self.pg:
            await self._ensure_parent_incident(incident_id)
            await self.pg.insert_dpdp(row)
        return row


class PostgresSink:
    def __init__(self, url: str) -> None:
        self.url = url
        self.ok = False
        self.last_error: str | None = None
        self._cooldown_until: float = 0.0
        self.merkle_leaf_is_always_identity: bool = False
        self._pool: queue.LifoQueue[Any] = queue.LifoQueue(maxsize=PG_POOL_MAX)

    def _open_conn(self) -> Any:
        import psycopg

        return psycopg.connect(self.url, connect_timeout=2)

    def _return_conn(self, conn: Any) -> None:
        if conn is None or getattr(conn, "closed", True) or getattr(conn, "broken", False):
            return
        try:
            self._pool.put_nowait(conn)
        except queue.Full:
            try:
                conn.close()
            except Exception:  # noqa: BLE001
                pass

    def _borrow_conn(self) -> Any:
        while True:
            try:
                conn = self._pool.get_nowait()
            except queue.Empty:
                return self._open_conn()
            if not getattr(conn, "closed", True) and not getattr(conn, "broken", False):
                return conn
            try:
                conn.close()
            except Exception:  # noqa: BLE001
                pass

    def close(self) -> None:
        while True:
            try:
                conn = self._pool.get_nowait()
                conn.close()
            except queue.Empty:
                break
            except Exception:  # noqa: BLE001
                pass

    def _connect_sync(self) -> None:
        conn = self._borrow_conn()
        try:
            conn.execute("SELECT 1 FROM crash_incidents LIMIT 1")
            row = conn.execute(
                """SELECT identity_generation FROM information_schema.columns
                   WHERE table_name = 'merkle_audit_leaves' AND column_name = 'leaf_index'"""
            ).fetchone()
            self.merkle_leaf_is_always_identity = bool(row and row[0] == "ALWAYS")
            conn.commit()
            self._return_conn(conn)
        except Exception:
            try:
                conn.close()
            except Exception:  # noqa: BLE001
                pass
            raise

    @staticmethod
    def _is_conn_error(exc: BaseException) -> bool:
        try:
            import psycopg

            return isinstance(exc, psycopg.OperationalError | psycopg.InterfaceError | OSError)
        except ImportError:
            return isinstance(exc, OSError)

    def _run_sync(self, sql: str, params: tuple[Any, ...], fetch_rows: bool) -> list[tuple[Any, ...]]:
        cleaned = tuple(_clean_param(p) for p in params)
        for attempt in range(2):
            conn = self._borrow_conn()
            try:
                cur = conn.execute(sql, cleaned)
                rows = list(cur.fetchall()) if fetch_rows else []
                if not fetch_rows:
                    conn.commit()
                self._return_conn(conn)
                return rows
            except Exception as exc:
                if self._is_conn_error(exc):
                    try:
                        conn.close()
                    except Exception:  # noqa: BLE001
                        pass
                    if attempt == 0:
                        continue
                    raise
                try:
                    conn.rollback()
                    self._return_conn(conn)
                except Exception:  # noqa: BLE001
                    try:
                        conn.close()
                    except Exception:  # noqa: BLE001
                        pass
                raise
        return []

    async def connect(self) -> bool:
        try:
            await asyncio.to_thread(self._connect_sync)
            self.ok = True
            self.last_error = None
            self._cooldown_until = 0.0
        except Exception as exc:  # noqa: BLE001 - any failure => memory mode with lazy retry
            self.ok = False
            self.last_error = f"{type(exc).__name__}: {exc}"[:300]
            self._cooldown_until = time.monotonic() + PG_FAILURE_COOLDOWN_S
        return self.ok

    async def _ensure_ready(self) -> bool:
        if time.monotonic() < self._cooldown_until:
            return False
        if not self.ok:
            return await self.connect()
        return True

    async def fetch(self, sql: str, params: tuple[Any, ...]) -> list[tuple[Any, ...]]:
        if not await self._ensure_ready():
            return []
        try:
            rows = await asyncio.to_thread(self._run_sync, sql, params, True)
            self.last_error = None
            return rows
        except Exception as exc:  # noqa: BLE001
            err_msg = f"{type(exc).__name__}: {exc}"[:300]
            if self._is_conn_error(exc):
                self.last_error = err_msg
                self._cooldown_until = time.monotonic() + PG_FAILURE_COOLDOWN_S
                log.warning("postgres connection lost (circuit open %.0fs): %s", PG_FAILURE_COOLDOWN_S, err_msg)
            else:
                log.warning("postgres query rejected (pool intact): %s", err_msg)
            return []

    async def exec(self, sql: str, params: tuple[Any, ...]) -> bool:
        """Public best-effort write (used by ledger_store for router-owned E-10/E-12/E-14)."""
        return await self._exec(sql, params)

    async def _exec(self, sql: str, params: tuple[Any, ...]) -> bool:
        if not await self._ensure_ready():
            return False
        try:
            await asyncio.to_thread(self._run_sync, sql, params, False)
            self.last_error = None
            return True
        except Exception as exc:  # noqa: BLE001
            err_msg = f"{type(exc).__name__}: {exc}"[:300]
            if self._is_conn_error(exc):
                self.last_error = err_msg
                self._cooldown_until = time.monotonic() + PG_FAILURE_COOLDOWN_S
                log.warning("postgres write connection lost (circuit open %.0fs): %s", PG_FAILURE_COOLDOWN_S, err_msg)
            else:
                log.warning("postgres constraint/data write rejected (pool intact): %s", err_msg)
            return False

    async def upsert_incident(self, i: dict[str, Any]) -> bool:
        moi_db = dict(i.get("moi_vector") or {})
        if i.get("_vrn"):
            moi_db["_vrn"] = str(i["_vrn"])
        return await self._exec(
            """INSERT INTO crash_incidents (incident_id, detected_at_utc, ntp_synced, geom_point, chainage_nh,
                 trigger_sources, moi_vector, predicted_iss_tier, status, merkle_root_hash)
               VALUES (%s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s, %s, %s::jsonb, %s, %s, %s)
               ON CONFLICT (incident_id) DO UPDATE SET trigger_sources = EXCLUDED.trigger_sources,
                 moi_vector = EXCLUDED.moi_vector, predicted_iss_tier = EXCLUDED.predicted_iss_tier,
                 status = EXCLUDED.status, merkle_root_hash = EXCLUDED.merkle_root_hash, updated_at_utc = NOW()""",
            (i["incident_id"], i["detected_at_utc"], bool(i.get("ntp_synced", True)), i["lon"], i["lat"],
             i["chainage_nh"][:64], i["trigger_sources"], json.dumps(moi_db), i["predicted_iss_tier"],
             i["status"], i["merkle_root_hash"]),
        )

    async def insert_evidence(self, e: dict[str, Any]) -> bool:
        vrn_bytes = hashlib.sha256(str(e["_vrn"]).encode()).digest() if e.get("_vrn") else None
        return await self._exec(
            """INSERT INTO kinematic_moi_evidence (evidence_id, incident_id, camera_or_sensor_id, delta_v_kmh, peak_g,
                 rollover_flag, ejection_flag, fire_smoke_flag, entrapment_flag, offending_vrn_anpr,
                 redacted_clip_gcs_uri, sha256_digest, captured_at_utc)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,COALESCE(%s::timestamptz, NOW()))
               ON CONFLICT (sha256_digest) DO NOTHING""",
            (e["evidence_id"], e["incident_id"], e["camera_or_sensor_id"][:64], e["delta_v_kmh"], e["peak_g"],
             e["rollover_flag"], e["ejection_flag"], e["fire_smoke_flag"], e["entrapment_flag"], vrn_bytes,
             e["redacted_clip_gcs_uri"], e["sha256_digest"], e.get("captured_at_utc")),
        )

    async def insert_ais140_packet(self, pkt: dict[str, Any], incident_id: str | None = None) -> bool:
        imei_raw = re.sub(r"\D", "", str(pkt.get("imei") or ""))
        imei = imei_raw[:15].ljust(15, "0") if imei_raw else "0" * 15
        ptype = str(pkt.get("packet_type") or "EPB").upper()
        if ptype not in ("PVT", "EPB", "ALT", "HBT"):
            ptype = "EPB"
        alert_id = max(1, min(32, int(pkt.get("alert_id") or 19)))
        lat = float(pkt.get("lat") or 0.0)
        lon = float(pkt.get("lon") or 0.0)
        if not (6.0 <= lat <= 38.0 and 68.0 <= lon <= 98.0):
            return False
        speed = max(0.0, min(999.99, float(pkt.get("speed_kmh") or 0.0)))
        cell_id = int(pkt.get("cell_id") or 0)
        lac = int(pkt.get("lac") or 0)
        raw_hash = str(
            pkt.get("raw_frame_hash") or hashlib.sha256(json.dumps(pkt, sort_keys=True).encode()).hexdigest()
        )
        vrn_cipher = hashlib.sha256(str(pkt.get("vrn") or "UNKNOWN").encode()).digest()
        return await self._exec(
            """INSERT INTO ais140_packet_logs (incident_id, imei, vrn, packet_type, alert_id, lat, lon,
                 speed_kmh, cell_id, lac, raw_frame_hash)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (incident_id, imei, vrn_cipher, ptype, alert_id, lat, lon, speed, cell_id, lac, raw_hash[:64]),
        )

    async def insert_triage(self, t: dict[str, Any]) -> bool:
        sv_db = {**t["syndromic_vector"], "_fsm_node": str(t.get("fsm_node") or "DONE")}
        return await self._exec(
            """INSERT INTO triage_assessments (triage_id, incident_id, airway_status, hemorrhage_severe,
                 gcs_proxy_unconscious, entrapped, shock_index_est, syndromic_vector, language_code,
                 transcript_redacted, assessed_at_utc)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,COALESCE(%s::timestamptz, NOW()))
               ON CONFLICT (triage_id) DO NOTHING""",
            (t["triage_id"], t["incident_id"], t["airway_status"], t["hemorrhage_severe"], t["gcs_proxy_unconscious"],
             t["entrapped"], t["shock_index_est"], json.dumps(sv_db), t["language_code"],
             t.get("transcript_redacted"), t.get("assessed_at_utc")),
        )

    async def insert_route(self, r: dict[str, Any]) -> bool:
        return await self._exec(
            """INSERT INTO routing_decisions (decision_id, incident_id, euclidean_nearest_hfr, selected_optimal_hfr,
                 stabilize_pitstop_hfr, survival_prob_euclidean, survival_prob_chakadola, bypass_reasons,
                 soft_lock_expires_at) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (decision_id) DO NOTHING""",
            (r["decision_id"], r["incident_id"], r["euclidean_nearest_hfr"], r["selected_optimal_hfr"],
             r.get("stabilize_pitstop_hfr"), r["survival_prob_euclidean"], r["survival_prob_chakadola"],
             list(r.get("bypass_reasons") or []), r["soft_lock_expires_at"]),
        )

    async def upsert_case(self, c: dict[str, Any]) -> bool:
        sho = c.get("sho_officer_id") or c.get("approved_by_sho")
        return await self._exec(
            """INSERT INTO pm_rahat_preauth_cases (case_id, incident_id, receiving_hfr_id, tms_patient_reg_id,
                 edar_victim_id, sho_officer_id, jurisdiction_ps_code, mvaf_account_bucket, vahan_insurer_code,
                 deadline_24h_48h_utc, police_verified_at, cap_inr, case_status)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (case_id) DO UPDATE SET
                 receiving_hfr_id = COALESCE(EXCLUDED.receiving_hfr_id, pm_rahat_preauth_cases.receiving_hfr_id),
                 edar_victim_id = COALESCE(EXCLUDED.edar_victim_id, pm_rahat_preauth_cases.edar_victim_id),
                 sho_officer_id = COALESCE(EXCLUDED.sho_officer_id, pm_rahat_preauth_cases.sho_officer_id),
                 police_verified_at = COALESCE(EXCLUDED.police_verified_at, pm_rahat_preauth_cases.police_verified_at),
                 case_status = EXCLUDED.case_status""",
            (c["case_id"], c["incident_id"], c.get("receiving_hfr_id"), c["tms_patient_reg_id"],
             c.get("edar_victim_id"), sho, c["jurisdiction_ps_code"], c["mvaf_account_bucket"],
             c.get("vahan_insurer_code"), c["deadline_24h_48h_utc"], c.get("police_verified_at"),
             c["cap_inr"], c["case_status"]),
        )

    async def insert_dpdp(self, d: dict[str, Any]) -> bool:
        return await self._exec(
            """INSERT INTO dpdp_emergency_logs (log_id, incident_id, legal_basis, invoked_at, auto_purge_scheduled_at)
               VALUES (%s,%s,%s,%s,%s) ON CONFLICT (incident_id) DO NOTHING""",
            (d["log_id"], d["incident_id"], d["legal_basis"], d["invoked_at"], d["auto_purge_scheduled_at"]),
        )

    async def update_hospital_tpl(self, hfr_id: str, fields: dict[str, Any]) -> bool:
        return await self._exec(
            """UPDATE hospital_facilities_tpl
               SET ct_functional = COALESCE(%s, ct_functional),
                   neurosurgeon_on_call = COALESCE(%s, neurosurgeon_on_call),
                   ortho_on_call = COALESCE(%s, ortho_on_call),
                   icu_ventilators_free = COALESCE(%s, icu_ventilators_free),
                   ot_available = COALESCE(%s, ot_available),
                   last_heartbeat_at = NOW()
               WHERE hfr_id = %s""",
            (fields.get("ct_functional"), fields.get("neurosurgeon_on_call"), fields.get("ortho_on_call"),
             fields.get("icu_ventilators_free"), fields.get("ot_available"), hfr_id),
        )

    async def update_ambulance_unit(self, amb: dict[str, Any]) -> bool:
        eta = amb.get("eta_seconds")
        eta_val = max(0, int(eta)) if eta is not None else None
        return await self._exec(
            """UPDATE ambulance_units
               SET status = %s,
                   assigned_incident_id = %s,
                   target_hfr_id = %s,
                   pitstop_hfr_id = %s,
                   eta_seconds = %s,
                   updated_at_utc = NOW()
               WHERE unit_id = %s""",
            (amb["status"], amb.get("assigned_incident_id"), amb.get("target_hfr_id"),
             amb.get("pitstop_hfr_id"), eta_val, amb["unit_id"]),
        )

    async def increment_rakshak_assists(self, rakshak_ids: list[str]) -> bool:
        if not rakshak_ids:
            return False
        return await self._exec(
            """UPDATE rakshak_responders
               SET completed_assists_count = completed_assists_count + 1
               WHERE rakshak_id = ANY(%s)""",
            (rakshak_ids,),
        )
