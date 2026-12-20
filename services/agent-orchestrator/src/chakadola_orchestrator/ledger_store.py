"""Durable copies of router-owned evidence (E-12 Merkle leaves, E-10 PoA tokens, E-14 signal leases).

The router/crypto service keeps the live RFC 6962 trees in memory and signs them; this module mirrors every
leaf into the append-only `merkle_audit_leaves` table (its WORM trigger forbids UPDATE/DELETE), so the audit
trail survives restarts. Mirroring is best-effort and idempotent: leaves are de-duplicated by `new_root_hash`.
"""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from .downstream import DownstreamDown

if TYPE_CHECKING:
    from .context import AppContext
    from .persistence import PostgresSink

log = logging.getLogger(__name__)


class LedgerStore:
    def __init__(self) -> None:
        self.persisted_roots: set[str] = set()
        self.lock = asyncio.Lock()
        self.incident_locks: dict[str, asyncio.Lock] = {}

    async def sync_incident(self, ctx: AppContext, incident_id: str | None) -> int:
        """Copy any router leaves for `incident_id` not yet stored. Returns the number written."""
        pg = ctx.repo.pg
        if not incident_id or pg is None or not pg.ok:
            return 0
        try:
            out = await ctx.ds.json("router", "GET", "/internal/merkle/leaves", params={"incident_id": incident_id})
        except (DownstreamDown, ValueError):
            return 0
        leaves = out if isinstance(out, list) else (out.get("leaves", []) if isinstance(out, dict) else [])
        written = 0
        async with self.lock:
            for leaf in sorted(leaves, key=lambda x: int(x.get("leaf_index", 0))):
                root = str(leaf.get("new_root_hash", ""))
                if len(root) != 64 or root in self.persisted_roots or root in ctx.repo.mirrored_roots:
                    continue
                await insert_leaf(pg, leaf)
                self.persisted_roots.add(root)
                written += 1
        return written

    async def ensure_router_leaves(self, ctx: AppContext, incident_id: str) -> bool:
        """Replay persisted E-12 leaves into router (:8082) when router restarted in-memory (P0-07)."""
        inc_lock = self.incident_locks.setdefault(incident_id, asyncio.Lock())
        async with inc_lock:
            try:
                out = await ctx.ds.json("router", "GET", "/internal/merkle/leaves", params={"incident_id": incident_id})
                existing = out if isinstance(out, list) else (out.get("leaves", []) if isinstance(out, dict) else [])
                if any(isinstance(x, dict) and x.get("incident_id") == incident_id for x in existing):
                    return True
            except (DownstreamDown, ValueError):
                return False

            to_replay: list[dict[str, Any]] = []
            seen_keys: set[tuple[str, str]] = set()
            pg = ctx.repo.pg
            if pg is not None and pg.ok:
                db_rows = await pg.fetch(
                    """SELECT leaf_index, event_type, payload_sha256, prev_root_hash, new_root_hash,
                              ed25519_node_sig, created_at_utc
                       FROM merkle_audit_leaves WHERE incident_id = %s ORDER BY leaf_index ASC""",
                    (incident_id,),
                )
                for r in db_rows:
                    created = r[6].isoformat() if hasattr(r[6], "isoformat") else str(r[6] or "")
                    key = (str(r[1]), str(r[2]))
                    if key not in seen_keys:
                        seen_keys.add(key)
                        to_replay.append({
                            "leaf_index": int(r[0]), "incident_id": incident_id, "event_type": str(r[1]),
                            "payload_sha256": str(r[2]), "prev_root_hash": str(r[3]), "new_root_hash": str(r[4]),
                            "ed25519_node_sig": str(r[5] or ""), "created_at_utc": created,
                        })

            for lf in ctx.repo.leaves_for(incident_id):
                key = (str(lf.get("event_type", "")), str(lf.get("payload_sha256", "")))
                if key[0] and key not in seen_keys:
                    seen_keys.add(key)
                    to_replay.append(lf)

            if not to_replay and incident_id in ctx.repo.incidents:
                inc = ctx.repo.incidents[incident_id]
                to_replay.append({
                    "event_type": "T0_CRASH_DETECTED",
                    "payload": {
                        "incident_id": incident_id, "lat": inc["lat"], "lon": inc["lon"],
                        "detected_at_utc": inc["detected_at_utc"], "rehydrated": True,
                    },
                })
                rt = (ctx.repo.routes.get(incident_id) or [None])[-1]
                if rt:
                    to_replay.append({
                        "event_type": "T2_108_DISPATCHED",
                        "payload": {
                            "decision_id": rt["decision_id"], "selected_optimal_hfr": rt["selected_optimal_hfr"],
                            "stabilize_pitstop_hfr": rt.get("stabilize_pitstop_hfr"), "rehydrated": True,
                        },
                    })
                case = ctx.repo.case_for_incident(incident_id)
                if case and case.get("police_verified_at"):
                    to_replay.append({
                        "event_type": "T4_EDAR_POLICE_VERIFIED",
                        "payload": {
                            "case_id": case["case_id"], "edar_victim_id": case.get("edar_victim_id"),
                            "verified_at": case["police_verified_at"], "rehydrated": True,
                        },
                    })

            if not to_replay:
                return False

            replayed_any = False
            last_root: str | None = None
            for item in to_replay:
                payload = item.get("payload") or {
                    "rehydrated_from_merkle_audit_leaves": True,
                    "incident_id": incident_id,
                    "event_type": item["event_type"],
                    "original_payload_sha256": item.get("payload_sha256"),
                    "original_created_at_utc": str(item.get("created_at_utc") or ""),
                }
                try:
                    leaf = await ctx.ds.json(
                        "router", "POST", "/internal/merkle/append",
                        json={"incident_id": incident_id, "event_type": item["event_type"], "payload": payload},
                    )
                except (DownstreamDown, ValueError):
                    break
                if isinstance(leaf, dict) and leaf.get("new_root_hash"):
                    root = str(leaf["new_root_hash"])
                    self.persisted_roots.add(root)
                    ctx.repo.mirrored_roots.add(root)
                    last_root = root
                    replayed_any = True
            if last_root and incident_id in ctx.repo.incidents:
                ctx.repo.incidents[incident_id]["merkle_root_hash"] = last_root
            return replayed_any

    async def load(self, pg: PostgresSink) -> None:
        rows = await pg.fetch("SELECT new_root_hash FROM merkle_audit_leaves", ())
        self.persisted_roots = {r[0] for r in rows}


async def insert_leaf(pg: PostgresSink, leaf: dict[str, Any]) -> None:
    await pg.exec(
        """INSERT INTO merkle_audit_leaves (incident_id, event_type, payload_sha256, prev_root_hash, new_root_hash,
             ed25519_node_sig, bsa_sec63_cert_uri, created_at_utc) VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
        (leaf["incident_id"], leaf["event_type"], leaf["payload_sha256"], leaf["prev_root_hash"],
         leaf["new_root_hash"], str(leaf.get("ed25519_node_sig") or "")[:128], leaf.get("bsa_sec63_cert_uri"),
         leaf.get("created_at_utc") or datetime.now(UTC).isoformat()),
    )


async def insert_poa(pg: PostgresSink, tok: dict[str, Any]) -> None:
    """E-10: zero-PII by construction — only SHA-256(pk_B), the EMT unit, geohash7 and signatures."""
    await pg.exec(
        """INSERT INTO good_samaritan_poa_tokens (poa_token_id, incident_id, ephemeral_pubkey_hash, emt_unit_id,
             handover_geohash7, emt_ed25519_sig, rah_veer_eligible, claimed_via_pfms)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (poa_token_id) DO NOTHING""",
        (tok["poa_token_id"], tok["incident_id"], tok["ephemeral_pubkey_hash"], tok["emt_unit_id"],
         tok["handover_geohash7"], tok["emt_ed25519_sig"], bool(tok.get("rah_veer_eligible")),
         bool(tok.get("claimed_via_pfms"))),
    )


async def mark_claimed(pg: PostgresSink, poa_token_id: str) -> None:
    await pg.exec("UPDATE good_samaritan_poa_tokens SET claimed_via_pfms = TRUE, rah_veer_eligible = TRUE "
                  "WHERE poa_token_id = %s", (poa_token_id,))


async def insert_lease(pg: PostgresSink, lease: dict[str, Any]) -> None:
    await pg.exec(
        """INSERT INTO green_corridor_signal_leases (lease_id, ambulance_id, junction_id, phase_requested,
             granted_at, ttl_seconds) VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (lease_id) DO NOTHING""",
        (lease["lease_id"], lease["ambulance_id"], str(lease["junction_id"])[:32], str(lease["phase_requested"])[:24],
         lease.get("granted_at") or datetime.now(UTC).isoformat(), int(lease.get("ttl_seconds") or 45)),
    )


def _as_dict(val: Any) -> dict[str, Any]:
    if isinstance(val, dict):
        return val
    if isinstance(val, str):
        try:
            parsed = json.loads(val)
            return parsed if isinstance(parsed, dict) else {}
        except ValueError:
            return {}
    return {}


async def reload_recent(ctx: AppContext, limit: int = 200) -> int:
    """Rehydrate incidents, routing_decisions, triage_assessments, leaves & PM-RAHAT cases after restart."""
    pg = ctx.repo.pg
    if pg is None or not pg.ok:
        return 0
    rows = await pg.fetch(
        """SELECT incident_id::text, detected_at_utc, ntp_synced,
                  ST_Y(geom_point::geometry), ST_X(geom_point::geometry),
                  chainage_nh, trigger_sources, moi_vector, predicted_iss_tier, status, merkle_root_hash
           FROM crash_incidents ORDER BY detected_at_utc DESC LIMIT %s""", (limit,))
    for r in rows:
        if r[0] in ctx.repo.incidents:
            continue
        ctx.repo.incidents[r[0]] = {
            "incident_id": r[0], "detected_at_utc": r[1].isoformat(), "ntp_synced": r[2], "lat": r[3], "lon": r[4],
            "chainage_nh": r[5], "trigger_sources": list(r[6] or []), "moi_vector": _as_dict(r[7]),
            "predicted_iss_tier": r[8], "status": r[9], "merkle_root_hash": r[10], "_vrn": None,
            "_rehydrated": True}

    route_rows = await pg.fetch(
        """SELECT decision_id::text, incident_id::text, euclidean_nearest_hfr, selected_optimal_hfr,
                  stabilize_pitstop_hfr, survival_prob_euclidean::float8, survival_prob_chakadola::float8,
                  bypass_reasons, soft_lock_expires_at, decided_at_utc
           FROM routing_decisions ORDER BY decided_at_utc ASC""", ())
    for rd in route_rows:
        iid = rd[1]
        if iid not in ctx.repo.incidents:
            continue
        existing_ids = {d.get("decision_id") for d in ctx.repo.routes.get(iid, [])}
        if rd[0] in existing_ids:
            continue
        ctx.repo.routes.setdefault(iid, []).append({
            "decision_id": rd[0], "incident_id": iid, "euclidean_nearest_hfr": rd[2], "selected_optimal_hfr": rd[3],
            "stabilize_pitstop_hfr": rd[4], "survival_prob_euclidean": float(rd[5]),
            "survival_prob_chakadola": float(rd[6]), "bypass_reasons": list(rd[7] or []),
            "soft_lock_expires_at": rd[8].isoformat() if hasattr(rd[8], "isoformat") else str(rd[8]),
            "decided_at_utc": rd[9].isoformat() if hasattr(rd[9], "isoformat") else str(rd[9]),
            "solver_source": "rehydrated_from_postgres", "_rehydrated": True,
        })

    triage_rows = await pg.fetch(
        """SELECT triage_id::text, incident_id::text, airway_status, hemorrhage_severe,
                  gcs_proxy_unconscious, entrapped, shock_index_est::float8, syndromic_vector,
                  language_code, transcript_redacted, assessed_at_utc
           FROM triage_assessments ORDER BY assessed_at_utc ASC""", ())
    for tr in triage_rows:
        iid = tr[1]
        if iid not in ctx.repo.incidents:
            continue
        existing_tids = {t.get("triage_id") for t in ctx.repo.triage.get(iid, [])}
        if tr[0] in existing_tids:
            continue
        sv = _as_dict(tr[7])
        sev = {
            "p_tbi": float(sv.get("tbi", 0.3)), "p_hemorrhage": float(sv.get("bleed", 0.3)),
            "p_spine": float(sv.get("spine", 0.2)),
            "iss_hat": round(
                4.0 + 14.0 * float(sv.get("tbi", 0.0)) + 12.0 * float(sv.get("bleed", 0.0))
                + 8.0 * float(sv.get("airway", 0.0)) + 6.0 * float(sv.get("spine", 0.0))
                + 4.0 * float(sv.get("entrap", 0.0)), 1
            ),
            "airway_compromised": tr[2] in ("COMPROMISED", "OBSTRUCTED"),
            "entrapped": bool(tr[5]),
        }
        ctx.repo.triage.setdefault(iid, []).append({
            "triage_id": tr[0], "incident_id": iid, "airway_status": tr[2], "hemorrhage_severe": bool(tr[3]),
            "gcs_proxy_unconscious": bool(tr[4]), "entrapped": bool(tr[5]), "shock_index_est": float(tr[6]),
            "syndromic_vector": sv, "language_code": tr[8], "transcript_redacted": tr[9], "severity": sev,
            "fsm_node": "DONE",
            "assessed_at_utc": tr[10].isoformat() if hasattr(tr[10], "isoformat") else str(tr[10]),
            "_rehydrated": True,
        })

    leaf_rows = await pg.fetch(
        """SELECT leaf_index, incident_id::text, event_type, payload_sha256, prev_root_hash,
                  new_root_hash, ed25519_node_sig, bsa_sec63_cert_uri, created_at_utc
           FROM merkle_audit_leaves ORDER BY leaf_index ASC""", ())
    known_roots = {str(x.get("new_root_hash", "")) for x in ctx.repo.local_leaves}
    for lf in leaf_rows:
        if lf[1] not in ctx.repo.incidents or str(lf[5]) in known_roots:
            continue
        known_roots.add(str(lf[5]))
        ctx.repo.local_leaves.append({
            "leaf_index": int(lf[0]), "incident_id": lf[1], "event_type": lf[2], "payload_sha256": lf[3],
            "prev_root_hash": lf[4], "new_root_hash": lf[5], "ed25519_node_sig": lf[6] or "",
            "bsa_sec63_cert_uri": lf[7],
            "created_at_utc": lf[8].isoformat() if hasattr(lf[8], "isoformat") else str(lf[8]),
            "source": "rehydrated_from_postgres",
        })

    cases = await pg.fetch(
        """SELECT case_id::text, incident_id::text, tms_patient_reg_id, edar_victim_id, jurisdiction_ps_code,
                  mvaf_account_bucket, vahan_insurer_code, deadline_24h_48h_utc, police_verified_at, cap_inr,
                  case_status FROM pm_rahat_preauth_cases""", ())
    for c in cases:
        if c[0] in ctx.repo.cases or c[1] not in ctx.repo.incidents:
            continue
        inc = ctx.repo.incidents[c[1]]
        detected = datetime.fromisoformat(inc["detected_at_utc"])
        window = round((c[7] - detected).total_seconds() / 3600) or 24
        ctx.repo.cases[c[0]] = {
            "case_id": c[0], "incident_id": c[1], "tms_patient_reg_id": c[2], "edar_victim_id": c[3],
            "jurisdiction_ps_code": c[4], "mvaf_account_bucket": c[5], "vahan_insurer_code": c[6],
            "deadline_24h_48h_utc": c[7].isoformat(), "police_verified_at": c[8].isoformat() if c[8] else None,
            "cap_inr": c[9], "case_status": c[10], "window_hours": 48 if window > 36 else 24,
            "crash_detected_at_utc": inc["detected_at_utc"], "created_at_utc": inc["detected_at_utc"],
            "trigger_sources": inc["trigger_sources"], "merkle_root_hash": inc["merkle_root_hash"],
            "chainage_nh": inc["chainage_nh"], "lat": inc["lat"], "lon": inc["lon"], "status": c[10],
            "clauses_applied": [], "escalations": [], "quorum_met": True, "inter_ps_transfer": None,
            "approval_signature": None, "approved_by_sho": None, "sho_officer_id": None,
            "provisional_auto_bundle_status": "REHYDRATED_FROM_POSTGRES", "deadline_lapsed": False,
            "elapsed_unverified_hours": 0.0, "_rehydrated": True}
    log.warning(
        "rehydrated %d incidents, %d routes, %d triage rows, %d leaves, and %d PM-RAHAT cases from Postgres",
        len(rows), len(route_rows), len(triage_rows), len(leaf_rows), len(cases),
    )
    return len(rows)
