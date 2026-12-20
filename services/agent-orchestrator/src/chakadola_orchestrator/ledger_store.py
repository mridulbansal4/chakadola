"""Durable copies of router-owned evidence (E-12 Merkle leaves, E-10 PoA tokens, E-14 signal leases).

The router/crypto service keeps the live RFC 6962 trees in memory and signs them; this module mirrors every
leaf into the append-only `merkle_audit_leaves` table (its WORM trigger forbids UPDATE/DELETE), so the audit
trail survives restarts. Mirroring is best-effort and idempotent: leaves are de-duplicated by `new_root_hash`.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import uuid
from collections import OrderedDict
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

from .clock import iso
from .downstream import DownstreamDown
from .pmrahat_rules import INTER_PS_HANDOFF_H, jurisdiction_ps, ps_by_code, vahan_lookup

if TYPE_CHECKING:
    from .context import AppContext
    from .persistence import PostgresSink

log = logging.getLogger(__name__)
MAX_INCIDENT_LOCKS = 1024


def diversion_stream_id(hfr_id: str) -> str:
    """Deterministic UUIDv5-style stream ID matching crates/chakadola-router/src/routes/hospitals.rs."""
    digest = hashlib.sha256(f"CHAKADOLA-DIVERSION-STREAM-v1|{hfr_id}".encode()).digest()
    b = bytearray(digest[:16])
    b[6] = (b[6] & 0x0F) | 0x50
    b[8] = (b[8] & 0x3F) | 0x80
    return str(uuid.UUID(bytes=bytes(b)))


class LedgerStore:
    def __init__(self) -> None:
        self.persisted_roots: set[str] = set()
        self.lock = asyncio.Lock()
        self.incident_locks: OrderedDict[str, asyncio.Lock] = OrderedDict()

    def get_lock(self, key: str) -> asyncio.Lock:
        lk = self.incident_locks.get(key)
        if lk is None:
            lk = asyncio.Lock()
            self.incident_locks[key] = lk
            while len(self.incident_locks) > MAX_INCIDENT_LOCKS:
                for old_k, old_lk in list(self.incident_locks.items()):
                    if not old_lk.locked():
                        self.incident_locks.pop(old_k, None)
                        break
                else:
                    break
        else:
            self.incident_locks.move_to_end(key)
        return lk

    async def sync_incident(self, ctx: AppContext, incident_id: str | None) -> int:
        """Copy any router leaves for `incident_id` not yet stored and refresh incident merkle_root_hash."""
        if not incident_id:
            return 0
        pg = ctx.repo.pg
        try:
            out = await ctx.ds.json("router", "GET", "/internal/merkle/leaves", params={"incident_id": incident_id})
        except (DownstreamDown, ValueError):
            return 0
        raw_leaves = out if isinstance(out, list) else (out.get("leaves", []) if isinstance(out, dict) else [])
        leaves = [
            lf for lf in raw_leaves
            if isinstance(lf, dict) and str(lf.get("incident_id") or "") == incident_id
        ]
        if not leaves:
            return 0
        ordered = sorted(leaves, key=lambda x: int(x.get("leaf_index", 0)))
        written = 0
        latest_root: str | None = None
        async with self.lock:
            known_local = {str(x.get("new_root_hash", "")) for x in ctx.repo.local_leaves}
            for leaf in ordered:
                root = str(leaf.get("new_root_hash", ""))
                if len(root) != 64:
                    continue
                latest_root = root
                if root not in known_local:
                    known_local.add(root)
                    ctx.repo.local_leaves.append({**leaf, "source": "router_crypto_ed25519"})
                if (
                    pg is not None
                    and pg.ok
                    and root not in self.persisted_roots
                    and root not in ctx.repo.mirrored_roots
                ):
                    if await insert_leaf(pg, leaf):
                        self.persisted_roots.add(root)
                        written += 1
        if latest_root and incident_id in ctx.repo.incidents:
            inc = ctx.repo.incidents[incident_id]
            if inc.get("merkle_root_hash") != latest_root:
                inc["merkle_root_hash"] = latest_root
                await ctx.repo.save_incident(inc)
        return written

    async def ensure_router_leaves(self, ctx: AppContext, incident_id: str) -> bool:
        """Replay persisted E-12 leaves into router (:8082) when router restarted in-memory (P0-07)."""
        inc_lock = self.get_lock(incident_id)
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
                for idx, r in enumerate(db_rows):
                    created = r[6].isoformat() if hasattr(r[6], "isoformat") else str(r[6] or "")
                    key = (str(r[1]), str(r[2]))
                    if key not in seen_keys:
                        seen_keys.add(key)
                        to_replay.append({
                            "leaf_index": idx, "incident_id": incident_id, "event_type": str(r[1]),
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

            # Prefer pre-hashed WORM rehydration endpoint on chakadola-router when available (#135/#143)
            prehashed = [
                {
                    "leaf_index": idx,
                    "incident_id": incident_id,
                    "event_type": item["event_type"],
                    "payload_sha256": item["payload_sha256"],
                    "prev_root_hash": item.get("prev_root_hash", "0" * 64),
                    "new_root_hash": item["new_root_hash"],
                    "ed25519_node_sig": str(item.get("ed25519_node_sig") or ""),
                    "created_at_utc": str(item.get("created_at_utc") or datetime.now(UTC).isoformat()),
                }
                for idx, item in enumerate(to_replay)
                if item.get("payload_sha256") and item.get("new_root_hash")
            ]
            if len(prehashed) == len(to_replay):
                try:
                    r_batch = await ctx.ds.request(
                        "router", "POST", "/internal/merkle/rehydrate",
                        json={"incident_id": incident_id, "leaves": prehashed},
                    )
                    if 200 <= r_batch.status_code < 300:
                        for ph in prehashed:
                            self.persisted_roots.add(ph["new_root_hash"])
                            ctx.repo.mirrored_roots.add(ph["new_root_hash"])
                        last_ph = prehashed[-1]["new_root_hash"]
                        if incident_id in ctx.repo.incidents:
                            ctx.repo.incidents[incident_id]["merkle_root_hash"] = last_ph
                        return True
                    if r_batch.status_code == 422:
                        ok_all = True
                        for ph in prehashed:
                            r_one = await ctx.ds.request("router", "POST", "/internal/merkle/rehydrate", json=ph)
                            if not (200 <= r_one.status_code < 300):
                                ok_all = False
                                break
                            self.persisted_roots.add(ph["new_root_hash"])
                            ctx.repo.mirrored_roots.add(ph["new_root_hash"])
                        if ok_all:
                            last_ph = prehashed[-1]["new_root_hash"]
                            if incident_id in ctx.repo.incidents:
                                ctx.repo.incidents[incident_id]["merkle_root_hash"] = last_ph
                            return True
                except DownstreamDown:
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

    async def ensure_router_poa(self, ctx: AppContext, poa_token_id: str | None) -> bool:
        """Rehydrate an E-10 PoA token into router (:8082) after a router restart so API-13 claim succeeds."""
        if not poa_token_id:
            return False
        tok = ctx.repo.poa_tokens.get(str(poa_token_id))
        if tok is None and ctx.repo.pg is not None and ctx.repo.pg.ok:
            rows = await ctx.repo.pg.fetch(
                """SELECT poa_token_id::text, incident_id::text, ephemeral_pubkey_hash, emt_unit_id,
                          handover_geohash7, handover_timestamp_utc, emt_ed25519_sig, node_ed25519_sig,
                          rah_veer_eligible, claimed_via_pfms, minted_at_utc
                   FROM good_samaritan_poa_tokens WHERE poa_token_id = %s""",
                (poa_token_id,),
            )
            if rows:
                pr = rows[0]
                tok = {
                    "poa_token_id": pr[0], "incident_id": pr[1], "ephemeral_pubkey_hash": pr[2],
                    "emt_unit_id": pr[3], "handover_geohash7": pr[4],
                    "handover_timestamp_utc": pr[5].isoformat() if hasattr(pr[5], "isoformat") else pr[5],
                    "emt_ed25519_sig": pr[6], "node_ed25519_sig": pr[7],
                    "rah_veer_eligible": bool(pr[8]), "claimed_via_pfms": bool(pr[9]),
                    "minted_at_utc": pr[10].isoformat() if hasattr(pr[10], "isoformat") else pr[10],
                }
                ctx.repo.poa_tokens[pr[0]] = tok
        if not tok:
            return False
        try:
            r = await ctx.ds.request("router", "POST", "/internal/rah-veer/rehydrate-poa", json=tok)
            return 200 <= r.status_code < 300
        except DownstreamDown:
            return False

    async def load(self, pg: PostgresSink) -> None:
        rows = await pg.fetch("SELECT new_root_hash FROM merkle_audit_leaves", ())
        self.persisted_roots = {r[0] for r in rows}


async def insert_leaf(pg: PostgresSink, leaf: dict[str, Any]) -> bool:
    created = leaf.get("created_at_utc") or datetime.now(UTC).isoformat()
    sig = str(leaf.get("ed25519_node_sig") or "")[:128]
    if not getattr(pg, "merkle_leaf_is_always_identity", False) and leaf.get("leaf_index") is not None:
        return await pg.exec(
            """INSERT INTO merkle_audit_leaves (leaf_index, incident_id, event_type, payload_sha256, prev_root_hash,
                 new_root_hash, ed25519_node_sig, bsa_sec63_cert_uri, created_at_utc)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING""",
            (int(leaf["leaf_index"]), leaf["incident_id"], leaf["event_type"], leaf["payload_sha256"],
             leaf["prev_root_hash"], leaf["new_root_hash"], sig, leaf.get("bsa_sec63_cert_uri"), created),
        )
    return await pg.exec(
        """INSERT INTO merkle_audit_leaves (incident_id, event_type, payload_sha256, prev_root_hash, new_root_hash,
             ed25519_node_sig, bsa_sec63_cert_uri, created_at_utc)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING""",
        (leaf["incident_id"], leaf["event_type"], leaf["payload_sha256"], leaf["prev_root_hash"],
         leaf["new_root_hash"], sig, leaf.get("bsa_sec63_cert_uri"), created),
    )


async def insert_poa(pg: PostgresSink, tok: dict[str, Any]) -> bool:
    """E-10: zero-PII by construction — only SHA-256(pk_B), the EMT unit, geohash7 and signatures."""
    return await pg.exec(
        """INSERT INTO good_samaritan_poa_tokens (poa_token_id, incident_id, ephemeral_pubkey_hash, emt_unit_id,
             handover_geohash7, handover_timestamp_utc, emt_ed25519_sig, node_ed25519_sig,
             rah_veer_eligible, claimed_via_pfms)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING""",
        (tok["poa_token_id"], tok["incident_id"], tok["ephemeral_pubkey_hash"], str(tok["emt_unit_id"])[:64],
         str(tok["handover_geohash7"])[:7], tok.get("handover_timestamp_utc"), tok["emt_ed25519_sig"],
         tok.get("node_ed25519_sig"), bool(tok.get("rah_veer_eligible")), bool(tok.get("claimed_via_pfms"))),
    )


async def mark_claimed(pg: PostgresSink, poa_token_id: str) -> bool:
    return await pg.exec(
        "UPDATE good_samaritan_poa_tokens SET claimed_via_pfms = TRUE, rah_veer_eligible = TRUE "
        "WHERE poa_token_id = %s",
        (poa_token_id,),
    )


async def insert_lease(pg: PostgresSink, lease: dict[str, Any], incident_id: str | None = None) -> bool:
    inc_val = incident_id or lease.get("incident_id")
    return await pg.exec(
        """INSERT INTO green_corridor_signal_leases (lease_id, incident_id, ambulance_id, junction_id,
             phase_requested, granted_at, ttl_seconds)
           VALUES (%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (lease_id) DO NOTHING""",
        (lease["lease_id"], inc_val, str(lease["ambulance_id"])[:64], str(lease["junction_id"])[:32],
         str(lease["phase_requested"])[:24], lease.get("granted_at") or datetime.now(UTC).isoformat(),
         int(lease.get("ttl_seconds") or 45)),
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
        moi_dict = dict(_as_dict(r[7]))
        vrn_hidden = moi_dict.pop("_vrn", None)
        ctx.repo.incidents[r[0]] = {
            "incident_id": r[0], "detected_at_utc": iso(r[1]) if hasattr(r[1], "isoformat") else str(r[1]),
            "ntp_synced": r[2], "lat": r[3], "lon": r[4],
            "chainage_nh": r[5], "trigger_sources": list(r[6] or []), "moi_vector": moi_dict,
            "predicted_iss_tier": r[8], "status": r[9], "merkle_root_hash": r[10], "_vrn": vrn_hidden,
            "_rehydrated": True}
        ctx.repo.synced_incidents.add(r[0])

    route_rows = await pg.fetch(
        """SELECT decision_id::text, incident_id::text, euclidean_nearest_hfr, selected_optimal_hfr,
                  stabilize_pitstop_hfr, survival_prob_euclidean::float8, survival_prob_chakadola::float8,
                  bypass_reasons, soft_lock_expires_at, decided_at_utc
           FROM routing_decisions ORDER BY decided_at_utc DESC LIMIT 2000""", ())
    for rd in reversed(route_rows):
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
           FROM triage_assessments ORDER BY assessed_at_utc DESC LIMIT 2000""", ())
    triage_touched: set[str] = set()
    for tr in reversed(triage_rows):
        iid = tr[1]
        if iid not in ctx.repo.incidents:
            continue
        existing_tids = {t.get("triage_id") for t in ctx.repo.triage.get(iid, [])}
        if tr[0] in existing_tids:
            continue
        sv = dict(_as_dict(tr[7]))
        persisted_node = str(sv.pop("_fsm_node", "DONE"))
        sev = {
            "p_tbi": float(sv.get("tbi", 0.3)), "p_hemorrhage": float(sv.get("bleed", 0.3)),
            "p_spine": float(sv.get("spine", 0.2)),
            "iss_hat": round(
                4.0 + 14.0 * float(sv.get("tbi", 0.0)) + 12.0 * float(sv.get("bleed", 0.0))
                + 8.0 * float(sv.get("airway", 0.0)) + 6.0 * float(sv.get("spine", 0.0))
                + 4.0 * float(sv.get("entrap", 0.0)), 1
            ),
            "airway_compromised": tr[2] in ("COMPROMISED", "OBSTRUCTED"),
            "hemorrhage_severe": bool(tr[3]),
            "entrapped": bool(tr[5]),
        }
        triage_doc = {
            "triage_id": tr[0], "incident_id": iid, "airway_status": tr[2], "hemorrhage_severe": bool(tr[3]),
            "gcs_proxy_unconscious": bool(tr[4]), "entrapped": bool(tr[5]), "shock_index_est": float(tr[6]),
            "syndromic_vector": sv, "language_code": tr[8], "transcript_redacted": tr[9], "severity": sev,
            "fsm_node": persisted_node,
            "assessed_at_utc": tr[10].isoformat() if hasattr(tr[10], "isoformat") else str(tr[10]),
            "_rehydrated": True,
        }
        ctx.repo.triage.setdefault(iid, []).append(triage_doc)
        triage_touched.add(iid)
    for iid in triage_touched:
        ctx.fsm.adopt(iid, ctx.repo.triage[iid][-1])

    ev_rows = await pg.fetch(
        """SELECT evidence_id::text, incident_id::text, camera_or_sensor_id, delta_v_kmh::float8, peak_g::float8,
                  rollover_flag, ejection_flag, fire_smoke_flag, entrapment_flag, redacted_clip_gcs_uri,
                  sha256_digest, captured_at_utc
           FROM kinematic_moi_evidence ORDER BY captured_at_utc DESC LIMIT 2000""", ())
    for ev in reversed(ev_rows):
        iid = ev[1]
        if iid not in ctx.repo.incidents:
            continue
        existing_eids = {x.get("evidence_id") for x in ctx.repo.evidence.get(iid, [])}
        if ev[0] in existing_eids:
            continue
        ctx.repo.evidence.setdefault(iid, []).append({
            "evidence_id": ev[0], "incident_id": iid, "camera_or_sensor_id": ev[2],
            "delta_v_kmh": float(ev[3]), "peak_g": float(ev[4]), "rollover_flag": bool(ev[5]),
            "ejection_flag": bool(ev[6]), "fire_smoke_flag": bool(ev[7]), "entrapment_flag": bool(ev[8]),
            "offending_vrn_anpr": None, "redacted_clip_gcs_uri": ev[9], "sha256_digest": ev[10],
            "captured_at_utc": ev[11].isoformat() if hasattr(ev[11], "isoformat") else str(ev[11]),
            "_rehydrated": True,
        })

    poa_rows = await pg.fetch(
        """SELECT poa_token_id::text, incident_id::text, ephemeral_pubkey_hash, emt_unit_id,
                  handover_geohash7, handover_timestamp_utc, emt_ed25519_sig, node_ed25519_sig,
                  rah_veer_eligible, claimed_via_pfms, minted_at_utc
           FROM good_samaritan_poa_tokens ORDER BY minted_at_utc DESC LIMIT 2000""", ())
    for pr in poa_rows:
        if pr[1] not in ctx.repo.incidents or pr[0] in ctx.repo.poa_tokens:
            continue
        if len(pr) >= 11:
            tok_doc = {
                "poa_token_id": pr[0], "incident_id": pr[1], "ephemeral_pubkey_hash": pr[2], "emt_unit_id": pr[3],
                "handover_geohash7": pr[4],
                "handover_timestamp_utc": pr[5].isoformat() if hasattr(pr[5], "isoformat") else pr[5],
                "emt_ed25519_sig": pr[6], "node_ed25519_sig": pr[7],
                "rah_veer_eligible": bool(pr[8]), "claimed_via_pfms": bool(pr[9]),
                "minted_at_utc": pr[10].isoformat() if hasattr(pr[10], "isoformat") else pr[10],
            }
        else:
            tok_doc = {
                "poa_token_id": pr[0], "incident_id": pr[1], "ephemeral_pubkey_hash": pr[2], "emt_unit_id": pr[3],
                "handover_geohash7": pr[4], "emt_ed25519_sig": pr[5], "rah_veer_eligible": bool(pr[6]),
                "claimed_via_pfms": bool(pr[7]),
            }
        ctx.repo.poa_tokens[pr[0]] = tok_doc
        try:
            await ctx.ds.request("router", "POST", "/internal/rah-veer/rehydrate-poa", json=tok_doc)
        except DownstreamDown:
            pass

    dpdp_rows = await pg.fetch(
        """SELECT log_id::text, incident_id::text, legal_basis, invoked_at, abdm_consent_artefact_id,
                  auto_purge_scheduled_at
           FROM dpdp_emergency_logs ORDER BY invoked_at DESC LIMIT 2000""", ())
    for dr in dpdp_rows:
        if dr[1] not in ctx.repo.incidents or dr[1] in ctx.repo.dpdp_logs:
            continue
        ctx.repo.dpdp_logs[dr[1]] = {
            "log_id": dr[0], "incident_id": dr[1], "legal_basis": dr[2], "invoked_at": dr[3],
            "abdm_consent_artefact_id": dr[4], "auto_purge_scheduled_at": dr[5],
        }

    leaf_rows = await pg.fetch(
        """SELECT leaf_index, incident_id::text, event_type, payload_sha256, prev_root_hash,
                  new_root_hash, ed25519_node_sig, bsa_sec63_cert_uri, created_at_utc
           FROM merkle_audit_leaves ORDER BY created_at_utc DESC, leaf_index DESC LIMIT 4000""", ())
    known_roots = {str(x.get("new_root_hash", "")) for x in ctx.repo.local_leaves}
    per_inc_counter: dict[str, int] = {}
    for existing_lf in ctx.repo.local_leaves:
        inc_k = str(existing_lf.get("incident_id") or "")
        if inc_k:
            per_inc_counter[inc_k] = per_inc_counter.get(inc_k, 0) + 1
    ordered_leaves = sorted(
        leaf_rows,
        key=lambda row: (row[8].isoformat() if hasattr(row[8], "isoformat") else str(row[8] or ""), int(row[0])),
    )
    for lf in ordered_leaves:
        if lf[1] not in ctx.repo.incidents or str(lf[5]) in known_roots:
            continue
        known_roots.add(str(lf[5]))
        inc_idx = per_inc_counter.get(lf[1], 0)
        per_inc_counter[lf[1]] = inc_idx + 1
        ctx.repo.local_leaves.append({
            "leaf_index": inc_idx, "incident_id": lf[1], "event_type": lf[2], "payload_sha256": lf[3],
            "prev_root_hash": lf[4], "new_root_hash": lf[5], "ed25519_node_sig": lf[6] or "",
            "bsa_sec63_cert_uri": lf[7],
            "created_at_utc": lf[8].isoformat() if hasattr(lf[8], "isoformat") else str(lf[8]),
            "source": "rehydrated_from_postgres",
        })

    cases = await pg.fetch(
        """SELECT case_id::text, incident_id::text, receiving_hfr_id, tms_patient_reg_id, edar_victim_id,
                  sho_officer_id, jurisdiction_ps_code, mvaf_account_bucket, vahan_insurer_code,
                  deadline_24h_48h_utc, police_verified_at, cap_inr, case_status
           FROM pm_rahat_preauth_cases ORDER BY deadline_24h_48h_utc DESC LIMIT 1000""", ())
    for c in cases:
        if c[0] in ctx.repo.cases or c[1] not in ctx.repo.incidents:
            continue
        if len(c) >= 13:
            cid, iid, rec_hfr, tms_id, edar_id, sho_id, ps_code, bucket, insurer, dl_dt, ver_dt, cap, status = c[:13]
        else:
            cid, iid, tms_id, edar_id, ps_code, bucket, insurer, dl_dt, ver_dt, cap, status = c[:11]
            rec_hfr, sho_id = None, None
        inc = ctx.repo.incidents[iid]
        detected = datetime.fromisoformat(inc["detected_at_utc"].replace("Z", "+00:00"))
        window = round((dl_dt - detected).total_seconds() / 3600) or 24
        win_h = 48 if window > 36 else 24
        crash_ps = ps_by_code(ps_code) or jurisdiction_ps(inc["lat"], inc["lon"])
        latest_rt = (ctx.repo.routes.get(iid) or [None])[-1]
        eff_hfr = rec_hfr or (latest_rt["selected_optimal_hfr"] if latest_rt else None)
        hosp = ctx.seed.hospital(eff_hfr) if eff_hfr else None
        hosp_ps = jurisdiction_ps(hosp["lat"], hosp["lon"]) if hosp else crash_ps
        inter_xfer = None
        if hosp_ps.ps_code != crash_ps.ps_code:
            inter_xfer = {
                "from_ps_code": crash_ps.ps_code, "to_ps_code": hosp_ps.ps_code,
                "inter_district": hosp_ps.district_code != crash_ps.district_code,
                "handoff_lock_until_utc": iso(detected + timedelta(hours=INTER_PS_HANDOFF_H)),
                "rule": "3h inter-PS/district transfer: crash-site PS holds verification lock for 3h, then hospital PS",
            }
        clauses = ["6.3", "6.8"] if ver_dt else (["6.3", "7.9"] if status == "DC_ESCALATED_T18H" else ["6.3"])
        vrn_val = inc.get("_vrn")
        vahan_res = vahan_lookup(vrn_val)["vahan_result"] if vrn_val else "REHYDRATED"
        ctx.repo.cases[cid] = {
            "case_id": cid, "incident_id": iid, "tms_patient_reg_id": tms_id, "edar_victim_id": edar_id,
            "jurisdiction_ps_code": ps_code, "mvaf_account_bucket": bucket, "vahan_insurer_code": insurer,
            "vrn": vrn_val, "vahan_result": vahan_res,
            "deadline_24h_48h_utc": iso(dl_dt) if hasattr(dl_dt, "isoformat") else str(dl_dt),
            "police_verified_at": iso(ver_dt) if ver_dt and hasattr(ver_dt, "isoformat") else (
                str(ver_dt) if ver_dt else None
            ),
            "cap_inr": cap, "case_status": status, "window_hours": win_h,
            "receiving_hfr_id": eff_hfr,
            "hospital_ps_code": hosp_ps.ps_code,
            "dc_escalation_due_utc": iso(detected + timedelta(hours=30.0 if win_h == 48 else 18.0)),
            "stabilization_cover_expires_utc": iso(detected + timedelta(days=7)),
            "crash_detected_at_utc": iso(detected), "created_at_utc": iso(detected),
            "trigger_sources": inc["trigger_sources"], "merkle_root_hash": inc["merkle_root_hash"],
            "chainage_nh": inc["chainage_nh"], "lat": inc["lat"], "lon": inc["lon"], "status": status,
            "clauses_applied": clauses, "escalations": [], "quorum_met": True, "inter_ps_transfer": inter_xfer,
            "approval_signature": None, "approved_by_sho": sho_id, "sho_officer_id": sho_id,
            "provisional_auto_bundle_status": "REHYDRATED_FROM_POSTGRES", "deadline_lapsed": False,
            "elapsed_unverified_hours": 0.0, "_rehydrated": True}
    log.warning(
        "rehydrated %d incidents, %d routes, %d triage rows, %d leaves, and %d PM-RAHAT cases from Postgres",
        len(rows), len(route_rows), len(triage_rows), len(leaf_rows), len(cases),
    )
    return len(rows)
