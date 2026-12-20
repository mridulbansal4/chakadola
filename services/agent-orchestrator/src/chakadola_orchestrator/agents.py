"""CrashVerificationAgent (R-05 quorum) + ERPreArrivalCopilot (structured-field-only MIST brief)."""

from __future__ import annotations

import json
import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from .live_ai import LiveAI
from .pmrahat_rules import orthogonal_sources


class VerifiedSceneReport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_true_road_crash: bool
    rejection_reason: Literal["NONE", "NORMAL_STOPPED_TRAFFIC", "CONSTRUCTION_OR_LOADING", "CAMERA_GLARE_ARTIFACT",
                              "ANIMAL_OR_DEBRIS_ONLY"]
    crash_mechanism: Literal["REAR_END_HIGH_ENERGY", "HEAD_ON_COLLISION", "TWO_WHEELER_EJECTION_SKID",
                             "ROLLOVER_RUN_OFF_ROAD", "PEDESTRIAN_STRUCK", "UNDERRIDE_HEAVY_TRUCK", "NON_CRASH"]
    cabin_or_ditch_entrapment: bool
    active_fire_smoke_or_fuel_spill: bool
    scene_confidence: float = Field(ge=0.0, le=1.0)


def _mechanism(moi: dict[str, Any]) -> str:
    if moi.get("rollover_flag"):
        return "ROLLOVER_RUN_OFF_ROAD"
    if moi.get("ejection_flag") or moi.get("rider_ejection_flag"):
        return "TWO_WHEELER_EJECTION_SKID"
    if float(moi.get("delta_v_kmh") or 0) >= 15:
        return "REAR_END_HIGH_ENERGY"
    return "NON_CRASH"


class CrashVerificationAgent:
    """Sandbox: deterministic rules. Live: Gemini enum-JSON opinion, but the >=2-source quorum is never waived."""

    def __init__(self, live: LiveAI) -> None:
        self.live = live

    async def verify(self, trigger_sources: list[str], moi: dict[str, Any]) -> dict[str, Any]:
        cats = orthogonal_sources(trigger_sources)
        plausible = (float(moi.get("delta_v_kmh") or 0) >= 15 or float(moi.get("peak_g") or 0) >= 4
                     or any(moi.get(k) for k in ("ejection_flag", "rider_ejection_flag", "rollover_flag")))
        mech = _mechanism(moi) if plausible else "NON_CRASH"
        report = VerifiedSceneReport(
            is_true_road_crash=plausible, rejection_reason="NONE" if plausible else "NORMAL_STOPPED_TRAFFIC",
            crash_mechanism=mech,  # type: ignore[arg-type]
            cabin_or_ditch_entrapment=bool(moi.get("entrapment_flag")),
            active_fire_smoke_or_fuel_spill=bool(moi.get("fire_smoke_flag")),
            scene_confidence=round(min(0.99, 0.5 + 0.2 * len(cats) + (0.1 if plausible else -0.3)), 2),
        )
        served_by = "sandbox_rules_v1"
        if self.live.enabled():
            text = await self.live.json_task("ADK-SCENE-VERIFY-01@v1.4.0: verify crash from kinematics JSON only.",
                                             json.dumps(moi, default=str), VerifiedSceneReport)
            if text:
                try:
                    report = VerifiedSceneReport.model_validate_json(text)
                    served_by = "hybrid_live_ai:gemini"
                except ValueError:
                    pass
        verified = report.is_true_road_crash and len(cats) >= 2
        return {"verified": verified, "quorum_sources": cats, "quorum_met": len(cats) >= 2,
                "scene_report": report.model_dump(), "served_by": served_by}


class ERPreArrivalCopilot:
    """15-second MIST brief for the receiving CMO built ONLY from structured fields (no free medical advice)."""

    def __init__(self, live: LiveAI | None = None) -> None:
        self.live = live

    def brief(self, incident: dict[str, Any], triage: dict[str, Any] | None, route: dict[str, Any] | None) -> dict:
        moi = incident.get("moi_vector") or {}
        t = triage or {}
        sv = t.get("syndromic_vector") or {}
        flags: list[str] = []
        if moi.get("ejection_flag") or moi.get("rider_ejection_flag"):
            flags.append("ejection")
        for k in ("rollover_flag", "entrapment_flag", "fire_smoke_flag"):
            if moi.get(k):
                flags.append(k.replace("_flag", ""))
        m = (f"M: {moi.get('delta_v_kmh', 'n/a')} km/h delta-v, {', '.join(flags) or 'no ejection/rollover'}, "
             f"{incident.get('chainage_nh', '')}.")
        ranked = sorted(sv.items(), key=lambda kv: -kv[1])[:3]
        i = "I: suspected " + (", ".join(f"{k} {v:.2f}" for k, v in ranked) if ranked else "pending triage") + "."
        s = (f"S: airway {t.get('airway_status', 'UNKNOWN')}, severe bleed {t.get('hemorrhage_severe', 'unknown')}, "
             f"unresponsive {t.get('gcs_proxy_unconscious', 'unknown')}, SI est {t.get('shock_index_est', 'n/a')}. "
             "Uninstrumented bystander triage; no measured vitals.")
        if route:
            pit = route.get("stabilize_pitstop_hfr")
            tr = (f"T: to {route.get('selected_optimal_hfr')}" + (f" via airway pit-stop {pit}" if pit else "")
                  + f", ETA {route.get('chakadola_eta_min', 'n/a')} min.")
        else:
            tr = "T: routing pending."
        text = " ".join([m, i, s, tr])
        words = text.split()
        if len(words) > 75:
            text = " ".join(words[:75])
        return {"mist_er_brief": text, "word_count": min(len(words), 75), "audience": "CMO_P03_ONLY",
                "served_by": "template_v1_structured_fields_only", "estimated_read_seconds": 15,
                "numbers_grounded": _numbers_grounded(text, [incident, t, route or {}])}


def _collect_numeric_tokens(obj: Any, acc: set[str]) -> None:
    if isinstance(obj, bool) or obj is None:
        return
    if isinstance(obj, int | float):
        acc.update({str(obj), f"{float(obj):.1f}", f"{float(obj):.2f}", f"{float(obj):.3f}"})
    elif isinstance(obj, str):
        acc.update(re.findall(r"\d+(?:\.\d+)?", obj))
    elif isinstance(obj, dict):
        for v in obj.values():
            _collect_numeric_tokens(v, acc)
    elif isinstance(obj, list | tuple):
        for v in obj:
            _collect_numeric_tokens(v, acc)


def _numbers_grounded(text: str, sources: list[dict[str, Any]]) -> bool:
    blob = json.dumps(sources, default=str)
    allowed: set[str] = set()
    _collect_numeric_tokens(sources, allowed)
    return all(n in blob or n in allowed for n in re.findall(r"\d+(?:\.\d+)?", text))
