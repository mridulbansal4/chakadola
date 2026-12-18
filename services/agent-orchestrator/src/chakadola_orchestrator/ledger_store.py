"""Durable copies of router-owned evidence (E-12 Merkle leaves, E-10 PoA tokens, E-14 signal leases).

The router/crypto service keeps the live RFC 6962 trees in memory and signs them; this module mirrors every
leaf into the append-only `merkle_audit_leaves` table (its WORM trigger forbids UPDATE/DELETE), so the audit
trail survives restarts. Mirroring is best-effort and idempotent: leaves are de-duplicated by `new_root_hash`.
"""

from __future__ import annotations

import asyncio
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

    async def sync_incident(self, ctx: AppContext, incident_id: str | None) -> int:
        """Copy any router leaves for `incident_id` not yet stored. Returns the number written."""
        pg = ctx.repo.pg
        if not incident_id or pg is None or not pg.ok:
            return 0
        try:
            out = await ctx.ds.json("router", "GET", "/internal/merkle/leaves", params={"incident_id": incident_id})
        except (DownstreamDown, ValueError):
            return 0
        leaves = out.get("leaves", []) if isinstance(out, dict) else []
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


async def reload_recent(ctx: AppContext, limit: int = 200) -> int:
    """Rehydrate the in-memory read model (incidents + PM-RAHAT cases) after a restart."""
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
            "chainage_nh": r[5], "trigger_sources": list(r[6] or []), "moi_vector": r[7] or {},
            "predicted_iss_tier": r[8], "status": r[9], "merkle_root_hash": r[10], "_vrn": None,
            "_rehydrated": True}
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
    log.warning("rehydrated %d incidents and %d PM-RAHAT cases from Postgres", len(rows), len(cases))
    return len(rows)
