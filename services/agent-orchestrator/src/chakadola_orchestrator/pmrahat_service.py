"""API-10 / API-11 PM-RAHAT (S.O. 2489(E)) service layer over PMRahatComplianceGraph."""

from __future__ import annotations

import asyncio
import re
import uuid
from datetime import UTC, datetime
from typing import Any

from .context import AppContext
from .merkle_local import merkle_append
from .pmrahat_graph import check_approval
from .problem import ProblemError, downstream_unavailable, not_found

_HFR_FMT_RE = re.compile(r"^[A-Z0-9_-]{4,32}$")

PUBLIC_CASE_KEYS = ("case_id", "incident_id", "tms_patient_reg_id", "edar_victim_id", "jurisdiction_ps_code",
                    "mvaf_account_bucket", "vahan_insurer_code", "deadline_24h_48h_utc", "police_verified_at",
                    "cap_inr", "case_status")


def _parse_utc(ts: Any) -> datetime:
    if isinstance(ts, str) and ts:
        try:
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)
        except ValueError:
            pass
    return datetime.min.replace(tzinfo=UTC)


def public_case(case: dict[str, Any], ctx: AppContext | None = None) -> dict[str, Any]:
    out = {k: case.get(k) for k in PUBLIC_CASE_KEYS}
    out.update({k: v for k, v in case.items() if k not in out and not k.startswith("_")})
    out["edar_bystander_pii_bytes"] = 0
    if ctx is not None:
        inc = ctx.repo.incidents.get(case["incident_id"])
        if inc:
            out["trigger_sources"] = inc["trigger_sources"]
            out["merkle_root_hash"] = inc["merkle_root_hash"]
            out["chainage_nh"] = inc["chainage_nh"]
        poa_map = getattr(ctx.repo, "poa_tokens", {})
        out["poa_pubkey_hashes"] = [
            t["ephemeral_pubkey_hash"]
            for t in poa_map.values()
            if t.get("incident_id") == case["incident_id"] and t.get("ephemeral_pubkey_hash")
        ]
    return out


async def create_case(ctx: AppContext, body: dict[str, Any]) -> dict[str, Any]:
    iid = str(body["incident_id"])
    lock = ctx.ledger.incident_locks.setdefault(f"pmr_inc:{iid}", asyncio.Lock())
    async with lock:
        inc = ctx.repo.incidents.get(iid)
        if inc is None:
            raise not_found("incident", iid)
        if inc.get("status") == "CANCELLED_FALSE_ALARM":
            raise ProblemError(
                422, "INCIDENT_CANCELLED_FALSE_ALARM", "Incident cancelled",
                "Cannot open PM-RAHAT pre-authorization for a cancelled false-alarm incident.",
            )
        existing = ctx.repo.case_for_incident(inc["incident_id"])
        if existing:
            return public_case(await refresh(ctx, existing), ctx)
        raw_hfr = str(body.get("receiving_hfr_id") or "").strip()
        if not _HFR_FMT_RE.fullmatch(raw_hfr):
            raise ProblemError(
                400, "INVALID_HFR_ID", "Invalid facility identifier",
                "receiving_hfr_id must match ^[A-Z0-9_-]{4,32}$.",
            )
        hosp = ctx.seed.hospital(raw_hfr)
        if hosp is None or not hosp.get("pm_rahat_empanelled", True):
            raise ProblemError(
                422, "HOSPITAL_NOT_EMPANELLED", "Receiving hospital not PM-RAHAT empanelled",
                f"{raw_hfr} is unknown or not empanelled (S.O. 2489(E)).",
            )
        tms_id = str(body["tms_patient_reg_id"]).strip()
        for other in ctx.repo.cases.values():
            if other.get("tms_patient_reg_id") == tms_id and other.get("incident_id") != inc["incident_id"]:
                raise ProblemError(
                    409, "DUPLICATE_TMS_REGISTRATION", "Duplicate TMS 2.0 patient registration",
                    f"tms_patient_reg_id {tms_id} is already bound to another incident.",
                )
        moi_vec = inc.get("moi_vector") or {}
        ais_meta = moi_vec.get("ais140") if isinstance(moi_vec, dict) else None
        vrn = (
            inc.get("_vrn")
            or (moi_vec.get("offending_vrn_anpr") if isinstance(moi_vec, dict) else None)
            or (ais_meta.get("vrn") if isinstance(ais_meta, dict) else None)
        )
        inputs = {
            "case_id": str(uuid.uuid4()), "incident_id": inc["incident_id"],
            "tms_patient_reg_id": tms_id, "receiving_hfr_id": hosp["hfr_id"],
            "trigger_sources": inc["trigger_sources"], "offending_vrn": vrn,
            "crash_detected_at": inc["detected_at_utc"], "lat": inc["lat"], "lon": inc["lon"],
            "hospital_lat": hosp["lat"], "hospital_lon": hosp["lon"],
            "life_threatening_48h_window": body.get("life_threatening_48h_window", True),
        }
        out = ctx.pmrahat.create(inputs, ctx.clock.now())
        case = out["case"]
        if not case["quorum_met"]:
            raise ProblemError(
                422, "INSUFFICIENT_ENTROPY_QUORUM", "Physical entropy quorum unmet (R-05)",
                f"Only {len(case['orthogonal_sources'])} orthogonal physical crash source(s) "
                f"{case['orthogonal_sources']}; >=2 required before provisional PM-RAHAT bundling.",
                provisional_auto_bundle_status=case["provisional_auto_bundle_status"],
            )
        case = await refresh(ctx, case)
        await ctx.bus.emit("pmrahat.case_updated", inc["incident_id"], public_case(case, ctx))
        return public_case(case, ctx)


async def refresh(ctx: AppContext, case: dict[str, Any]) -> dict[str, Any]:
    ticked = ctx.pmrahat.tick(case["case_id"], ctx.clock.now(), known_case=case)
    prev_sig = (case.get("case_status"), case.get("escalations"), case.get("deadline_lapsed"))
    next_sig = (ticked.get("case_status"), ticked.get("escalations"), ticked.get("deadline_lapsed"))
    if next_sig != prev_sig:
        await ctx.repo.save_case(ticked)
        await ctx.bus.emit("pmrahat.case_updated", ticked["incident_id"], public_case(ticked, ctx))
    elif case["case_id"] not in ctx.repo.cases:
        await ctx.repo.save_case(ticked)
    return ticked


async def approve_case(ctx: AppContext, case_id: str, body: dict[str, Any], allow_unsigned: bool = False) -> dict:
    lock = ctx.ledger.incident_locks.setdefault(f"pmr_case:{case_id}", asyncio.Lock())
    async with lock:
        case = ctx.repo.cases.get(case_id)
        if case is None:
            raise not_found("pm-rahat case", case_id)
        case = await refresh(ctx, case)
        if case.get("police_verified_at"):
            return public_case(case, ctx)
        sho_id = str(body["sho_officer_id"]).strip().upper()
        edar_id = str(body["edar_victim_id"]).strip()
        note = body.get("verification_note")
        if isinstance(note, str):
            note = note.strip() or None
        for other in ctx.repo.cases.values():
            if other["case_id"] != case_id and other.get("edar_victim_id") == edar_id:
                raise ProblemError(
                    409, "DUPLICATE_EDAR_VICTIM_ID", "Duplicate eDAR victim identifier",
                    f"edar_victim_id {edar_id} is already bound to another PM-RAHAT case.",
                )
        norm_body = {**body, "sho_officer_id": sho_id, "edar_victim_id": edar_id, "verification_note": note}
        now = ctx.clock.now()
        err = check_approval(case, norm_body, now)
        if err:
            if err["error"] == "PS_JURISDICTION_LOCK":
                xfer = case.get("inter_ps_transfer")
                xfer_hint = (
                    f"; inter-PS handoff to {xfer['to_ps_code']} unlocks at {xfer['handoff_lock_until_utc']}"
                    if xfer
                    else ""
                )
                detail = (
                    f"Gazette S.O. 2489(E) Clause 6.8 jurisdiction lock: crash-site PS {case['jurisdiction_ps_code']} "
                    f"restricts approval to district(s) {err.get('allowed_districts', [])} for SHO {sho_id}{xfer_hint}."
                )
                status = 403
            else:
                detail = f"Police approval rejected under Gazette S.O. 2489(E): {err['error']}."
                status = 422
            raise ProblemError(
                status, err["error"], "S.O. 2489(E) approval precondition unmet", detail,
                **{k: v for k, v in err.items() if k != "error"},
            )
        leaf_payload: dict[str, Any] = {
            "case_id": case_id,
            "edar_victim_id": edar_id,
            "sho_officer_id": sho_id,
            "approved_at": now.isoformat(),
            "tms_patient_reg_id": case["tms_patient_reg_id"],
            "jurisdiction_ps_code": case["jurisdiction_ps_code"],
            "mvaf_account_bucket": case["mvaf_account_bucket"],
        }
        if note is not None:
            leaf_payload["verification_note"] = note
        leaf = await merkle_append(ctx.ds, ctx.repo, case["incident_id"], "T4_EDAR_POLICE_VERIFIED", leaf_payload)
        if leaf["source"] != "router_crypto_ed25519" and not allow_unsigned:
            try:
                ctx.repo.local_leaves.remove(leaf)  # remove exact unsigned approval leaf under concurrency
            except ValueError:
                pass
            raise downstream_unavailable("router")
        sig = {k: leaf.get(k) for k in ("leaf_index", "payload_sha256", "new_root_hash", "ed25519_node_sig", "source")}
        out = ctx.pmrahat.approve(case_id, {**norm_body, "approval_signature": sig}, now)
        case = out["case"]
        await ctx.repo.save_case(case)
        inc = ctx.repo.incidents.get(case["incident_id"])
        if inc:
            inc["merkle_root_hash"] = leaf["new_root_hash"]
            inc["status"] = "PM_RAHAT_VERIFIED"
            await ctx.repo.save_incident(inc)
            await ctx.bus.emit(
                "incident.updated",
                case["incident_id"],
                {"status": inc["status"], "merkle_root_hash": inc["merkle_root_hash"]},
            )
        await ctx.bus.emit("merkle.appended", case["incident_id"], sig)
        await ctx.bus.emit("pmrahat.case_updated", case["incident_id"], public_case(case, ctx))
        return public_case(case, ctx)


async def list_cases(ctx: AppContext) -> list[dict[str, Any]]:
    refreshed = [public_case(await refresh(ctx, c), ctx) for c in list(ctx.repo.cases.values())]
    refreshed.sort(key=lambda c: _parse_utc(c.get("crash_detected_at_utc")), reverse=True)
    return refreshed
