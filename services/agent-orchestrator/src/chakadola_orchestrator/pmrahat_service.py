"""API-10 / API-11 PM-RAHAT (S.O. 2489(E)) service layer over PMRahatComplianceGraph."""

from __future__ import annotations

import uuid
from typing import Any

from .context import AppContext
from .merkle_local import merkle_append
from .pmrahat_graph import check_approval
from .problem import ProblemError, downstream_unavailable, not_found

PUBLIC_CASE_KEYS = ("case_id", "incident_id", "tms_patient_reg_id", "edar_victim_id", "jurisdiction_ps_code",
                    "mvaf_account_bucket", "vahan_insurer_code", "deadline_24h_48h_utc", "police_verified_at",
                    "cap_inr", "case_status")


def public_case(case: dict[str, Any], ctx: AppContext | None = None) -> dict[str, Any]:
    out = {k: case.get(k) for k in PUBLIC_CASE_KEYS}
    out.update({k: v for k, v in case.items() if k not in out})
    inc = ctx.repo.incidents.get(case["incident_id"]) if ctx else None
    if inc:
        out["trigger_sources"] = inc["trigger_sources"]
        out["merkle_root_hash"] = inc["merkle_root_hash"]
        out["chainage_nh"] = inc["chainage_nh"]
    return out


async def create_case(ctx: AppContext, body: dict[str, Any]) -> dict[str, Any]:
    inc = ctx.repo.incidents.get(body["incident_id"])
    if inc is None:
        raise not_found("incident", body["incident_id"])
    existing = ctx.repo.case_for_incident(inc["incident_id"])
    if existing:
        return public_case(await refresh(ctx, existing), ctx)
    hosp = ctx.seed.hospital(body["receiving_hfr_id"])
    if hosp is None or not hosp.get("pm_rahat_empanelled", True):
        raise ProblemError(422, "HOSPITAL_NOT_EMPANELLED", "Receiving hospital not PM-RAHAT empanelled",
                           f"{body['receiving_hfr_id']} is unknown or not empanelled (S.O. 2489(E)).")
    inputs = {
        "case_id": str(uuid.uuid4()), "incident_id": inc["incident_id"],
        "tms_patient_reg_id": body["tms_patient_reg_id"], "receiving_hfr_id": hosp["hfr_id"],
        "trigger_sources": inc["trigger_sources"], "offending_vrn": inc.get("_vrn"),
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
    if ticked.get("case_status") != case.get("case_status") or ticked.get("escalations") != case.get("escalations"):
        await ctx.repo.save_case(ticked)
        if ticked["case_status"] != case.get("case_status"):
            await ctx.bus.emit("pmrahat.case_updated", ticked["incident_id"], public_case(ticked, ctx))
    elif case["case_id"] not in ctx.repo.cases:
        await ctx.repo.save_case(ticked)
    return ticked


async def approve_case(ctx: AppContext, case_id: str, body: dict[str, Any], allow_unsigned: bool = False) -> dict:
    case = ctx.repo.cases.get(case_id)
    if case is None:
        raise not_found("pm-rahat case", case_id)
    case = await refresh(ctx, case)
    if case.get("police_verified_at"):
        return public_case(case, ctx)
    now = ctx.clock.now()
    err = check_approval(case, body, now)
    if err:
        status = 403 if err["error"] == "PS_JURISDICTION_LOCK" else 422
        raise ProblemError(status, err["error"], "S.O. 2489(E) approval precondition unmet",
                           f"Police approval rejected: {err['error']}",
                           **{k: v for k, v in err.items() if k != "error"})
    leaf = await merkle_append(ctx.ds, ctx.repo, case["incident_id"], "T4_EDAR_POLICE_VERIFIED", {
        "case_id": case_id, "edar_victim_id": body["edar_victim_id"], "sho_officer_id": body["sho_officer_id"],
        "approved_at": now.isoformat(), "tms_patient_reg_id": case["tms_patient_reg_id"]})
    if leaf["source"] != "router_crypto_ed25519" and not allow_unsigned:
        try:
            ctx.repo.local_leaves.remove(leaf)  # remove exact unsigned approval leaf under concurrency
        except ValueError:
            pass
        raise downstream_unavailable("router")
    sig = {k: leaf.get(k) for k in ("leaf_index", "payload_sha256", "new_root_hash", "ed25519_node_sig", "source")}
    out = ctx.pmrahat.approve(case_id, {**body, "approval_signature": sig}, now)
    case = out["case"]
    await ctx.repo.save_case(case)
    inc = ctx.repo.incidents.get(case["incident_id"])
    if inc:
        inc["merkle_root_hash"] = leaf["new_root_hash"]
        inc["status"] = "PM_RAHAT_VERIFIED"
        await ctx.repo.save_incident(inc)
    await ctx.bus.emit("merkle.appended", case["incident_id"], sig)
    await ctx.bus.emit("pmrahat.case_updated", case["incident_id"], public_case(case, ctx))
    return public_case(case, ctx)


async def list_cases(ctx: AppContext) -> list[dict[str, Any]]:
    return [public_case(await refresh(ctx, c), ctx) for c in list(ctx.repo.cases.values())]
