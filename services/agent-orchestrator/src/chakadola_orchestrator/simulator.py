"""API-17 judge replay: vision -> fusion -> verification -> scripted ATLS triage -> routing -> PM-RAHAT."""

from __future__ import annotations

import hashlib
import re
import time
import uuid
from typing import Any

from .chaos_service import apply_ct
from .context import AppContext
from .downstream import DownstreamDown
from .incidents import fuse, upsert_incident
from .pmrahat_rules import jurisdiction_ps
from .pmrahat_service import approve_case, create_case
from .problem import ProblemError
from .routing_service import compute_route, release_ambulances_async
from .triage_fsm import ORDER
from .triage_service import triage_turn

FALLBACK_MOI: dict[str, dict[str, Any]] = {
    "rear_end": {"delta_v_kmh": 48.0, "peak_g": 14.2, "offending_vrn_anpr": "OD05AW7721"},
    "ejection": {"delta_v_kmh": 54.6, "peak_g": 18.4, "rider_ejection_flag": True, "offending_vrn_anpr": "OD02BX4819"},
    "rollover": {"delta_v_kmh": 62.0, "peak_g": 21.0, "rollover_flag": True, "entrapment_flag": True,
                 "offending_vrn_anpr": "OD33Q1234"},
}
SECOND_TRIGGER = {"A": "AIS140", "B": "MOBILE_SOS", "C": "AIS140", "D": "AIS140"}
# Scripted bystander turns per clip: (transcript or None, button or None) for Q1..Q4.
SCRIPTS: dict[str, list[tuple[str | None, str | None]]] = {
    "A": [(None, "YES"), (None, "YES"), (None, "NO"), (None, "NO")],
    "B": [("ଘଡ଼ଘଡ଼ ଶବ୍ଦ ହେଉଛି, ନିଶ୍ୱାସ ନେଉନି", None), ("ହଁ, ବହୁତ ରକ୍ତ ବାହାରୁଛି। ହେଲମେଟ୍ ଖୋଲି ଦେବି କି?", None),
          (None, "YES"), (None, "NO")],
    "C": [(None, "YES"), (None, "NO"), (None, "YES"), (None, "NO")],
    "D": [(None, "NO"), (None, "YES"), (None, "YES"), (None, "YES")],
}
LEGACY_PM_RAHAT = {"median_police_verification_hours": 19.4, "national_timeout_rate": 0.193,
                   "basis": "Lok Sabha replies AU3077/AU3230 as cited in docs/00-overview (not measured here)"}


def resolve_clip(cadp_clip_id: str | None, clip_id: str | None) -> str:
    if clip_id is not None and clip_id.strip():
        c = clip_id.strip()
        m_c = re.fullmatch(r"(?:clip[_-]?)?([A-Za-z])", c, re.IGNORECASE)
        return m_c.group(1).upper() if m_c else c.upper()
    if cadp_clip_id and cadp_clip_id.strip():
        raw = cadp_clip_id.strip()
        if raw.lower().startswith(("cadp_", "ccd_")):
            return "B"
        m = re.search(r"clip[_-]?([a-z])(?![a-z])", raw, re.IGNORECASE)
        if m:
            return m.group(1).upper()
        m_valid = re.search(r"(?<![A-Za-z])([A-F])(?![A-Za-z])", raw)
        if m_valid:
            return m_valid.group(1).upper()
        if re.fullmatch(r"[A-Za-z0-9_-]{1,32}", raw):
            return raw.upper()
    return "B"


async def _vision(ctx: AppContext, clip: str) -> tuple[dict[str, Any], str]:
    try:
        out = await ctx.ds.json("vision", "POST", "/analyze", json={"clip_id": clip}, timeout=20.0)
        if isinstance(out, dict) and "is_crash" in out:
            return out, "vision_moi_service"
    except (DownstreamDown, ValueError):
        pass
    meta = ctx.seed.clips.get(clip, {})
    base = FALLBACK_MOI.get(meta.get("scenario", ""), {}) if meta.get("is_crash") else {}
    if meta.get("condition") == "NIGHT_GLARE":
        base = {**base, "offending_vrn_anpr": None}
    return {"is_crash": bool(meta.get("is_crash")), "confidence": 0.9 if meta.get("is_crash") else 0.1,
            "delta_v_kmh": base.get("delta_v_kmh", 4.0), "peak_g": base.get("peak_g", 1.2),
            "rider_ejection_flag": bool(base.get("rider_ejection_flag")),
            "rollover_flag": bool(base.get("rollover_flag")),
            "fire_smoke_flag": False, "entrapment_flag": bool(base.get("entrapment_flag")),
            "offending_vrn_anpr": base.get("offending_vrn_anpr"), "time_to_detect_s": 1.6,
            "condition": meta.get("condition"), "detector_backend": "seed_expectation_fallback"}, "seed_fallback"


async def run_replay(ctx: AppContext, req: dict[str, Any]) -> dict[str, Any]:
    run_id = f"replay_{uuid.uuid4().hex[:12]}"
    clip = resolve_clip(req.get("cadp_clip_id"), req.get("clip_id"))
    meta = ctx.seed.clips.get(clip)
    if meta is None:
        raise ProblemError(422, "UNKNOWN_CLIP", "Unknown demo clip", f"clip {clip} not in seed demo_clips")
    lang = req.get("language_code", "or")
    steps: list[dict[str, Any]] = []
    t0 = time.perf_counter()

    async def step(name: str, sim_t_s: float, detail: dict[str, Any], incident_id: str | None = None) -> None:
        lbl = name.replace("_", " ").title()
        for acr in ("Sms", "Atls", "4G", "2G", "Ct", "Er", "Sho", "Pm Rahat"):
            lbl = re.sub(rf"\b{acr}\b", "PM-RAHAT" if acr == "Pm Rahat" else acr.upper(), lbl)
        s = {"step": name, "index": len(steps), "wall_ms": round((time.perf_counter() - t0) * 1000, 1),
             "sim_t_s": round(sim_t_s, 1), "lane": "chakadola", "t_min": round(sim_t_s / 60.0, 2),
             "label": lbl, "detail": detail}
        steps.append(s)
        await ctx.bus.emit("simulator.step", incident_id, {"replay_run_id": run_id, **s})

    chaos = req.get("chaos") if isinstance(req.get("chaos"), dict) else {}
    raw_ct = chaos.get("ct_down")
    if raw_ct is True:
        ct_down_list = ["IN0410000028"] if clip == "C" else (
            ["IN0410000009"] if clip in ("A", "B", "D") else ["IN0410000001"]
        )
    elif raw_ct is False or raw_ct is None:
        ct_down_list = []
    elif isinstance(raw_ct, str):
        ct_down_list = [raw_ct] if raw_ct.strip() else []
    elif isinstance(raw_ct, list):
        ct_down_list = [str(x) for x in raw_ct if str(x).strip()]
    else:
        raise ProblemError(422, "INVALID_CHAOS_SPEC", "Invalid chaos.ct_down", "ct_down must be bool, str, or list.")

    prev_chaos_set = set(ctx.chaos_ct_down)
    prev_seed_ct = {
        hfr: bool(ctx.seed.hospital(hfr)["ct_functional"]) for hfr in ct_down_list if ctx.seed.hospital(hfr)
    }
    cut_4g = bool(chaos.get("cut_4g") or chaos.get("drop_4g"))
    force_airway_pitstop = bool(chaos.get("airway_pitstop") or chaos.get("airway_compromised"))

    try:
        for hfr in ct_down_list:
            applied = await apply_ct(ctx, str(hfr), False)
            await step("CHAOS_CT_DOWN", 0, {"hfr_id": hfr, "applied_via": applied})
        vis, vis_src = await _vision(ctx, clip)
        sim_t = float(vis.get("time_to_detect_s") or 1.6)
        await step("VISION_ANALYZE", sim_t, {"clip_id": clip, "source": vis_src, "is_crash": vis["is_crash"],
                                             "delta_v_kmh": vis.get("delta_v_kmh"), "condition": vis.get("condition")})
        base = {"replay_run_id": run_id, "scenario_id": req.get("scenario_id"), "cadp_clip_id": req.get("cadp_clip_id"),
                "clip_id_used": clip, "clip": meta, "sources": {"vision": vis_src}}
        if not vis["is_crash"]:
            await step("NO_INCIDENT_HARD_NEGATIVE", sim_t, {"reason": "vision did not detect a crash"})
            return {**base, "is_crash": False, "steps": steps,
                    "legacy_euclidean": {"dispatched": False}, "chakadola_orchestrated": {"dispatched": False}}

        moi = {
            "delta_v_kmh": vis.get("delta_v_kmh"), "peak_g": vis.get("peak_g"),
            "ejection_flag": bool(vis.get("rider_ejection_flag")), "rollover_flag": bool(vis.get("rollover_flag")),
            "fire_smoke_flag": bool(vis.get("fire_smoke_flag")), "entrapment_flag": bool(vis.get("entrapment_flag")),
        }
        iid, fused, fuse_src = await fuse(ctx, meta["lat"], meta["lon"], "RTSP_MOI", force_new=True)
        inc, created = await upsert_incident(
            ctx, iid, meta["lat"], meta["lon"], "RTSP_MOI", meta["chainage_nh"], moi, vis.get("offending_vrn_anpr")
        )
        await ctx.repo.add_evidence({
            "evidence_id": str(uuid.uuid4()), "incident_id": iid, "camera_or_sensor_id": f"SIM-REPLAY-CLIP-{clip}",
            **moi, "offending_vrn_anpr": None, "_vrn": vis.get("offending_vrn_anpr"),
            "redacted_clip_gcs_uri": f"data/demo_clips/clip_{clip}.mp4#redacted-in-ram",
            "sha256_digest": hashlib.sha256(f"{run_id}:{vis.get('redacted_frame_sha256')}".encode()).hexdigest(),
            "captured_at_utc": ctx.clock.now().isoformat(), "source": vis_src,
        })
        second = "GSM_2G_SMS" if cut_4g else SECOND_TRIGGER.get(clip, "MOBILE_SOS")
        if cut_4g:
            await step(
                "CHAOS_4G_CUT_2G_SMS_FALLBACK",
                sim_t + 2,
                {"primary_4g": "DOWN", "fallback_channel": "GSM_2G_SMS", "frame_prefix": "CHK1|"},
                iid,
            )
        iid2, _, _ = await fuse(ctx, meta["lat"], meta["lon"], second)
        await upsert_incident(ctx, iid, meta["lat"], meta["lon"], second)
        base["sources"]["fusion"] = fuse_src
        await step("INCIDENT_FUSED", sim_t + 4, {"incident_id": iid, "trigger_sources": inc["trigger_sources"],
                                                 "second_trigger_fused_same_incident": iid2 == iid}, iid)
        verification = await ctx.verifier.verify(inc["trigger_sources"], moi)
        await step("CRASH_VERIFIED", sim_t + 6, verification, iid)

        script_turns = list(SCRIPTS.get(clip, SCRIPTS["A"]))
        if force_airway_pitstop and script_turns:
            script_turns[0] = (None, "NO")
            await step(
                "CHAOS_AIRWAY_COMPROMISED",
                sim_t + 7,
                {"clip_id": clip, "override_q1_airway": "COMPROMISED"},
                iid,
            )

        turns = []
        final: dict[str, Any] = {}
        for transcript, button in script_turns:
            sim_t += 20
            snap = ctx.fsm.snapshot(iid)
            node = snap["node"] if snap else ORDER[0]
            final = await triage_turn(ctx, iid, {"language_code": lang, "current_fsm_node": node,
                                                 "transcript": transcript, "button_override": button})
            cs = final["extracted_clinical_state"]
            turns.append({"asked_node": node, "transcript": transcript, "button": button,
                          "answer": cs["turn_slots"]["answer"], "guards": cs["turn_slots"]["unsafe_actions_detected"],
                          "prompt_ids": [m["prompt_id"] for m in final["prompt_sequence"]],
                          "next_fsm_node": final["next_fsm_node"]})
            await step("ATLS_TURN", sim_t, turns[-1], iid)
        amb = ctx.seed.nearest_ambulance(meta["lat"], meta["lon"], "ALS")
        decision = await compute_route(ctx, iid, amb["unit_id"] if amb else None,
                                       int(req.get("monte_carlo_iterations") or 500))
        base["sources"]["routing"] = decision.get("solver_source")
        await step("ROUTE_DECIDED", sim_t + 1, {k: decision.get(k) for k in (
            "euclidean_nearest_hfr", "selected_optimal_hfr", "stabilize_pitstop_hfr", "legacy_total_min",
            "chakadola_total_min", "survival_prob_euclidean", "survival_prob_chakadola", "bypass_reasons",
            "veera_unit_id", "veera_dispatched")}, iid)
        brief = ctx.copilot.brief(inc, (ctx.repo.triage.get(iid) or [None])[-1], decision)
        await step("ER_PREALERT_BRIEF", sim_t + 2, brief, iid)

        pm: dict[str, Any] = {"legacy": LEGACY_PM_RAHAT}
        try:
            case = await create_case(ctx, {"incident_id": iid, "receiving_hfr_id": decision["selected_optimal_hfr"],
                                           "tms_patient_reg_id": f"TMS2-PMR-OD-SIM-{run_id[-8:]}",
                                           "life_threatening_48h_window": True})
            await step("PM_RAHAT_DOSSIER", sim_t + 3,
                       {"case_id": case["case_id"], "bucket": case["mvaf_account_bucket"]}, iid)
            district = jurisdiction_ps(meta["lat"], meta["lon"]).district_code
            case = await approve_case(ctx, case["case_id"], {"sho_officer_id": f"OD-POL-SHO-{district}-014",
                                                             "edar_victim_id": f"EDAR-OD-SIM-{run_id[-8:]}"},
                                      allow_unsigned=True)
            sho_min = round((sim_t + 3 + 90) / 60.0, 1)
            await step("SHO_APPROVED", sim_t + 93, {"case_status": case["case_status"]}, iid)
            pm["chakadola"] = {
                "case": case,
                "police_verification_minutes_simulated": sho_min,
                "basis": "scripted 90-second SHO 1-tap after dossier (simulated, not a field measurement)",
            }
        except ProblemError as exc:
            pm["chakadola"] = {"error": exc.error_code, "detail": exc.detail}
        sho_min = pm.get("chakadola", {}).get("police_verification_minutes_simulated")
        legacy, chak = build_lanes(ctx, decision, sim_t, sho_min, cut_4g=cut_4g)
        for lane in (legacy, chak):
            for ev in lane["timeline"]:
                await ctx.bus.emit("simulator.step", iid, {"replay_run_id": run_id, "lane": lane["lane"], **ev})
        await release_ambulances_async(ctx, iid)
        try:
            await ctx.ds.json("router", "POST", f"/internal/incidents/{iid}/release", json={})
        except DownstreamDown:
            pass
        solve_micros = decision.get("solve_micros") or int(float(decision.get("solver_latency_ms") or 0) * 1000)
        return {
            **base, "is_crash": True, "incident_id": iid, "deduplicated_existing": fused or not created,
            "solve_micros": solve_micros, "vision": vis, "verification": verification,
            "triage": {"turns": turns, "final": final}, "legacy_euclidean": legacy, "chakadola_orchestrated": chak,
            "comparison": {"legacy_total_min": legacy["time_to_definitive_min"],
                           "chakadola_total_min": chak["time_to_definitive_min"],
                           "survival_gain_abs": round(chak["survival_prob"] - legacy["survival_prob"], 4),
                           "pm_rahat_legacy_hours": LEGACY_PM_RAHAT["median_police_verification_hours"],
                           "pm_rahat_chakadola_minutes": sho_min},
            "routing_decision": decision, "er_brief": brief, "pm_rahat": pm, "steps": steps,
        }
    finally:
        for hfr, was_ct in prev_seed_ct.items():
            if hfr not in prev_chaos_set and was_ct:
                await apply_ct(ctx, hfr, True)
        ctx.chaos_ct_down.clear()
        ctx.chaos_ct_down.update(prev_chaos_set)


def _name(ctx: AppContext, hfr: str | None) -> str | None:
    h = ctx.seed.hospital(hfr) if hfr else None
    return h["name"] if h else hfr


def build_lanes(ctx: AppContext, d: dict[str, Any], triage_done_s: float,
                sho_min: float | None, *, cut_4g: bool = False) -> tuple[dict[str, Any], dict[str, Any]]:
    """Side-by-side lanes. Same ambulance response time is assumed for both lanes (no inflated legacy delays)."""
    leg_total = float(d.get("legacy_total_min") or 0.0)
    chk_total = float(d.get("chakadola_total_min") or 0.0)
    chk_eta = float(d.get("chakadola_eta_min") or 0.0)
    euc_eta = float(d.get("euclidean_eta_min") or 0.0)
    depart = max(0.0, chk_total - chk_eta)  # ambulance ETA + on-scene time (incl. extrication)
    response = min(float(d.get("ambulance_eta_to_scene_min") or depart), depart)
    nearest, best, pit = d["euclidean_nearest_hfr"], d["selected_optimal_hfr"], d.get("stabilize_pitstop_hfr")
    transfers = 1 if nearest != best and leg_total > depart + euc_eta + 0.5 else 0
    leg_tl = [{"t_min": 0.0, "label": "Crash (T0)"}, {"t_min": round(response, 1), "label": "108 ambulance on scene"},
              {"t_min": round(depart, 1), "label": "Leave scene"},
              {"t_min": round(depart + euc_eta, 1), "label": f"Arrive nearest: {_name(ctx, nearest)}"}]
    if transfers:
        leg_tl.append({"t_min": round(depart + euc_eta + 1, 1),
                       "label": "Capability mismatch: secondary transfer"})
    leg_tl.append({"t_min": round(leg_total, 1), "label": "Definitive trauma care"})
    legacy_unlock = LEGACY_PM_RAHAT["median_police_verification_hours"] * 60
    leg_tl.append({"t_min": legacy_unlock, "label": "PM-RAHAT police verification (median, cited)"})
    chk_tl = [{"t_min": 0.0, "label": "Crash (T0)"},
              {"t_min": round(triage_done_s / 60.0, 1), "label": "Vision detect + ATLS voice triage complete"},
              {"t_min": round(response, 1), "label": "ALS ambulance on scene"},
              {"t_min": round(depart, 1), "label": "Leave scene"}]
    if cut_4g:
        chk_tl.append({"t_min": 0.1, "label": "4G cut -> CHK1 160B 2G SMS fallback (R-07)"})
    if d.get("veera_unit_id"):
        v_at = float(d.get("veera_eta_to_scene_min") or response)
        chk_tl.append({"t_min": round(v_at, 1), "label": f"VEERA hydraulic rescue on scene ({d['veera_unit_id']})"})
    if pit:
        pit_at = depart + float(d.get("eta_pitstop_seconds") or 0) / 60.0
        chk_tl.append({"t_min": round(pit_at, 1), "label": f"8-min airway pit-stop: {_name(ctx, pit)}"})
    chk_tl.append({"t_min": round(chk_total, 1), "label": f"Definitive care: {_name(ctx, best)}"})
    if sho_min is not None:
        chk_tl.append({"t_min": sho_min, "label": "PM-RAHAT unlocked (SHO 1-tap, simulated)"})
    chk_tl.sort(key=lambda e: e["t_min"])
    legacy = {"lane": "legacy", "hfr_id": nearest, "hospital_name": _name(ctx, nearest), "pitstop_hospital": None,
              "survival_prob": d["survival_prob_euclidean"], "time_to_definitive_min": round(leg_total, 1),
              "total_min": round(leg_total, 1), "transfers": transfers, "pm_rahat_unlock_min": legacy_unlock,
              "timeline": leg_tl, "hospital": ctx.seed.hospital(nearest)}
    chak = {"lane": "chakadola", "hfr_id": best, "hospital_name": _name(ctx, best), "pitstop_hfr_id": pit,
            "pitstop_hospital": _name(ctx, pit), "survival_prob": d["survival_prob_chakadola"],
            "time_to_definitive_min": round(chk_total, 1), "total_min": round(chk_total, 1), "transfers": 0,
            "pm_rahat_unlock_min": sho_min, "bypass_reasons": d["bypass_reasons"], "timeline": chk_tl,
            "hospital": ctx.seed.hospital(best)}
    return legacy, chak
