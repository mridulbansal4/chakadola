"""API-10 / API-11 PM-RAHAT (S.O. 2489(E)) service layer over PMRahatComplianceGraph."""

from __future__ import annotations

import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from .clock import iso
from .context import AppContext
from .downstream import DownstreamDown
from .merkle_local import merkle_append
from .pmrahat_graph import check_approval
from .pmrahat_rules import DC_ESCALATION_H, INTER_PS_HANDOFF_H, MAX_DAYS, ps_by_code, sho_district, sho_ps_code
from .problem import ProblemError, downstream_unavailable, not_found
from .routing_service import release_ambulances_async

_HFR_FMT_RE = re.compile(r"^[A-Z0-9_-]{4,32}$")

PUBLIC_CASE_KEYS = (
    "case_id", "incident_id", "receiving_hfr_id", "tms_patient_reg_id", "edar_victim_id",
    "sho_officer_id", "jurisdiction_ps_code", "mvaf_account_bucket", "vahan_insurer_code",
    "vrn", "deadline_24h_48h_utc", "police_verified_at", "cap_inr", "case_status",
)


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
    if isinstance(out.get("vahan_result"), str):
        out["vahan_result"] = {"status": out["vahan_result"], "bucket": out.get("mvaf_account_bucket")}
    out["edar_bystander_pii_bytes"] = 0
    if ctx is not None:
        inc = ctx.repo.incidents.get(case["incident_id"])
        if inc:
            out["trigger_sources"] = inc["trigger_sources"]
            out["merkle_root_hash"] = inc["merkle_root_hash"]
            out["chainage_nh"] = inc["chainage_nh"]
            if not out.get("vrn") and inc.get("_vrn"):
                out["vrn"] = inc["_vrn"]
        poa_map = getattr(ctx.repo, "poa_tokens", {})
        out["poa_pubkey_hashes"] = [
            t["ephemeral_pubkey_hash"]
            for t in poa_map.values()
            if t.get("incident_id") == case["incident_id"] and t.get("ephemeral_pubkey_hash")
        ]
    return out


async def create_case(ctx: AppContext, body: dict[str, Any]) -> dict[str, Any]:
    iid = str(body["incident_id"])
    if iid not in ctx.repo.incidents:
        raise not_found("incident", iid)
    raw_hfr = str(body.get("receiving_hfr_id") or "").strip()
    if not _HFR_FMT_RE.fullmatch(raw_hfr):
        raise ProblemError(
            400, "INVALID_HFR_ID", "Invalid facility identifier",
            "receiving_hfr_id must match ^[A-Z0-9_-]{4,32}$.",
        )
    tms_id = str(body["tms_patient_reg_id"]).strip()

    async with ctx.ledger.get_lock("pmr_registry"):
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
            if existing.get("tms_patient_reg_id") == tms_id and existing.get("receiving_hfr_id") == raw_hfr:
                return public_case(await refresh(ctx, existing), ctx)
            raise ProblemError(
                409, "DUPLICATE_INCIDENT_PREAUTH", "Conflicting PM-RAHAT pre-authorization for incident",
                f"Incident {iid} already has PM-RAHAT case {existing['case_id']} bound to "
                f"{existing.get('tms_patient_reg_id')}.",
            )
        hosp = ctx.seed.hospital(raw_hfr)
        if hosp is None or not hosp.get("pm_rahat_empanelled", True):
            raise ProblemError(
                422, "HOSPITAL_NOT_EMPANELLED", "Receiving hospital not PM-RAHAT empanelled",
                f"{raw_hfr} is unknown or not empanelled (S.O. 2489(E)).",
            )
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
            "live_mode": ctx.settings.live_mode,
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
        case = await refresh(ctx, case, emit_sse=False)
    await ctx.bus.emit("pmrahat.case_updated", inc["incident_id"], public_case(case, ctx))
    return public_case(case, ctx)


async def refresh(ctx: AppContext, case: dict[str, Any], *, emit_sse: bool = True) -> dict[str, Any]:
    ticked = ctx.pmrahat.tick(case["case_id"], ctx.clock.now(), known_case=case)
    prev_sig = (case.get("case_status"), case.get("escalations"), case.get("deadline_lapsed"))
    next_sig = (ticked.get("case_status"), ticked.get("escalations"), ticked.get("deadline_lapsed"))
    if next_sig != prev_sig:
        await ctx.repo.save_case(ticked)
        if emit_sse:
            await ctx.bus.emit("pmrahat.case_updated", ticked["incident_id"], public_case(ticked, ctx))
    elif case["case_id"] not in ctx.repo.cases:
        await ctx.repo.save_case(ticked)
    else:
        ctx.repo.cases[ticked["case_id"]] = ticked
    return ticked


async def approve_case(ctx: AppContext, case_id: str, body: dict[str, Any], allow_unsigned: bool = False) -> dict:
    if case_id not in ctx.repo.cases:
        raise not_found("pm-rahat case", case_id)
    sho_id = str(body["sho_officer_id"]).strip().upper()
    edar_id = str(body["edar_victim_id"]).strip()
    note = body.get("verification_note")
    if isinstance(note, str):
        note = note.strip() or None

    async with ctx.ledger.get_lock("pmr_registry"):
        case = ctx.repo.cases.get(case_id)
        if case is None:
            raise not_found("pm-rahat case", case_id)
        case = await refresh(ctx, case)
        if case.get("police_verified_at"):
            prev_sho = case.get("sho_officer_id") or case.get("approved_by_sho")
            if case.get("edar_victim_id") == edar_id and prev_sho == sho_id:
                return public_case(case, ctx)
            raise ProblemError(
                409, "CASE_ALREADY_VERIFIED", "PM-RAHAT case already verified",
                f"Case {case_id} is already verified under edar_victim_id={case.get('edar_victim_id')}.",
            )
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
        explicit_ps = sho_ps_code(sho_id)
        xfer = case.get("inter_ps_transfer")
        approving_ps = explicit_ps or case["jurisdiction_ps_code"]
        if not explicit_ps and xfer and now >= _parse_utc(xfer["handoff_lock_until_utc"]):
            lock_ps = ps_by_code(case["jurisdiction_ps_code"])
            if lock_ps and sho_district(sho_id) != lock_ps.district_code:
                approving_ps = xfer["to_ps_code"]
        leaf_payload: dict[str, Any] = {
            "case_id": case_id,
            "edar_victim_id": edar_id,
            "sho_officer_id": sho_id,
            "approved_at": now.isoformat(),
            "tms_patient_reg_id": case["tms_patient_reg_id"],
            "jurisdiction_ps_code": case["jurisdiction_ps_code"],
            "approving_ps_code": approving_ps,
            "mvaf_account_bucket": case["mvaf_account_bucket"],
        }
        if note is not None:
            leaf_payload["verification_note"] = note
        try:
            leaf = await merkle_append(
                ctx.ds, ctx.repo, case["incident_id"], "T4_EDAR_POLICE_VERIFIED",
                leaf_payload, allow_unsigned=allow_unsigned,
            )
        except DownstreamDown as exc:
            raise downstream_unavailable("router") from exc
        if leaf["source"] != "router_crypto_ed25519" and not allow_unsigned:
            raise downstream_unavailable("router")
        sig = {k: leaf.get(k) for k in ("leaf_index", "payload_sha256", "new_root_hash", "ed25519_node_sig", "source")}
        out = ctx.pmrahat.approve(case_id, {**norm_body, "approval_signature": sig}, now, known_case=case)
        case = out["case"]
        await ctx.repo.save_case(case)
        inc = ctx.repo.incidents.get(case["incident_id"])
        if inc:
            inc["merkle_root_hash"] = leaf["new_root_hash"]
            inc["status"] = "PM_RAHAT_VERIFIED"
            await ctx.repo.save_incident(inc)
        await release_ambulances_async(ctx, case["incident_id"])
        try:
            await ctx.ds.request("router", "POST", f"/internal/incidents/{case['incident_id']}/release", json={})
        except DownstreamDown:
            pass
    if inc:
        await ctx.bus.emit(
            "incident.updated",
            case["incident_id"],
            {"status": inc["status"], "merkle_root_hash": inc["merkle_root_hash"]},
        )
    await ctx.bus.emit("merkle.appended", case["incident_id"], sig)
    await ctx.bus.emit("pmrahat.case_updated", case["incident_id"], public_case(case, ctx))
    return public_case(case, ctx)


async def list_cases(ctx: AppContext, *, emit_sse: bool = True) -> list[dict[str, Any]]:
    refreshed = [public_case(await refresh(ctx, c, emit_sse=emit_sse), ctx) for c in list(ctx.repo.cases.values())]
    refreshed.sort(key=lambda c: _parse_utc(c.get("crash_detected_at_utc")), reverse=True)
    return refreshed


async def rebase_sandbox_after_clock_reset(ctx: AppContext, now: datetime, cleared: timedelta) -> None:
    """Shift future-stamped sandbox incidents/cases back to `now` when statutory clock resets to 0h."""
    if cleared.total_seconds() <= 0:
        return
    for inc in list(ctx.repo.incidents.values()):
        det = _parse_utc(inc.get("detected_at_utc"))
        if det > now:
            rebased = max(det - cleared, now - timedelta(seconds=2))
            if rebased > now:
                rebased = now
            inc["detected_at_utc"] = iso(rebased)
            await ctx.repo.save_incident(inc)
    for cid, case in list(ctx.repo.cases.items()):
        t0 = _parse_utc(case.get("crash_detected_at_utc"))
        inc = ctx.repo.incidents.get(case["incident_id"])
        new_t0 = _parse_utc(inc["detected_at_utc"]) if inc else min(t0, now)
        if t0 > now or case.get("case_status") in ("DC_ESCALATED_T18H", "EXPIRED_UNVERIFIED"):
            win = int(case.get("window_hours") or 24)
            updated = dict(case)
            if t0 > now:
                t0 = new_t0
                updated["crash_detected_at_utc"] = iso(t0)
                updated["created_at_utc"] = iso(t0)
                updated["deadline_24h_48h_utc"] = iso(t0 + timedelta(hours=win))
                updated["dc_escalation_due_utc"] = iso(t0 + timedelta(hours=DC_ESCALATION_H[win]))
                updated["stabilization_cover_expires_utc"] = iso(t0 + timedelta(days=MAX_DAYS))
                if updated.get("inter_ps_transfer"):
                    updated["inter_ps_transfer"] = {
                        **updated["inter_ps_transfer"],
                        "handoff_lock_until_utc": iso(t0 + timedelta(hours=INTER_PS_HANDOFF_H)),
                    }
            if updated.get("police_verified_at") is None:
                elapsed_h = max(0.0, (now - t0).total_seconds() / 3600.0)
                updated["escalations"] = [
                    e for e in updated.get("escalations", []) if e.get("elapsed_h", 0) <= elapsed_h
                ]
                if not any(e.get("level") == "DC_ESCALATED_T18H_CLAUSE_7_9" for e in updated["escalations"]):
                    updated["case_status"] = "PROVISIONAL_STABILIZATION"
                    updated["clauses_applied"] = [x for x in updated.get("clauses_applied", ["6.3"]) if x != "7.9"]
                updated["deadline_lapsed"] = now > _parse_utc(updated["deadline_24h_48h_utc"])
                updated["elapsed_unverified_hours"] = round(elapsed_h, 3)
            ctx.pmrahat.adopt(updated, now)
            await ctx.repo.save_case(updated)
            ctx.repo.cases[cid] = updated
