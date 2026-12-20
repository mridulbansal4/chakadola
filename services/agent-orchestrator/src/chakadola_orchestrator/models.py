"""Pydantic request models mirroring api/openapi.yaml (additive optional fields are documented deviations)."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Lang = Literal["or", "ta", "hi", "en"]


class KinematicMOIEvidenceInput(BaseModel):
    camera_or_sensor_id: str = Field(max_length=64)
    captured_at_utc: str
    ntp_synced: bool
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    chainage_nh: str
    delta_v_kmh: float = Field(ge=0, le=300)
    peak_g: float = Field(ge=0, le=150)
    rollover_flag: bool = False
    ejection_flag: bool = False
    fire_smoke_flag: bool = False
    entrapment_flag: bool = False
    offending_vrn_anpr: str | None = None
    faces_plates_redacted_in_ram: Literal[True] = True
    redacted_clip_gcs_uri: str
    sha256_digest: str = Field(min_length=64, max_length=64, pattern=r"^[0-9a-fA-F]{64}$")

    @field_validator("captured_at_utc")
    @classmethod
    def _validate_captured_iso(cls, v: str) -> str:
        s = v.strip()
        datetime.fromisoformat(s.replace("Z", "+00:00"))
        return s


class VoiceTriageTurnRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    current_fsm_node: str
    language_code: Lang
    button_override: Literal["YES", "NO", "REPEAT"] | None = None
    audio_opus_base64: str | None = Field(default=None, max_length=524_288)
    transcript: str | None = Field(default=None, max_length=4000)  # additive: text ASR result from client

    @field_validator("button_override", mode="before")
    @classmethod
    def _bool_to_answer(cls, v: object) -> object:
        """openapi enum is [true, false, "REPEAT", null]; also accept YES/NO strings."""
        if v is True:
            return "YES"
        if v is False:
            return "NO"
        return v


class RouteRequest(BaseModel):
    ambulance_unit_id: str | None = None
    force_recompute: bool = False


class RakshakDispatchRequest(BaseModel):
    radius_meters: int = Field(default=1500, ge=250, le=5000)
    max_responders: int = Field(default=3, ge=1, le=10)
    preferred_languages: list[Lang] = Field(default_factory=lambda: ["or", "hi"])


class PreAuthRequest(BaseModel):
    incident_id: str
    receiving_hfr_id: str
    tms_patient_reg_id: str = Field(min_length=1, max_length=48)
    life_threatening_48h_window: bool = True

    @field_validator("tms_patient_reg_id")
    @classmethod
    def _strip_tms(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("tms_patient_reg_id must not be blank")
        return s


class PoliceApproveRequest(BaseModel):
    sho_officer_id: str = Field(min_length=3, max_length=48)
    edar_victim_id: str = Field(min_length=1, max_length=48)
    verification_note: str | None = Field(default=None, max_length=500)

    @field_validator("sho_officer_id", "edar_victim_id")
    @classmethod
    def _strip_nonblank(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("identifier must not be blank")
        return s


class ReplayRequest(BaseModel):
    scenario_id: str = "NH16_TANGI_NIGHT_2W_TBI_CT_DOWN"
    cadp_clip_id: str = "B"
    clip_id: str | None = None  # additive: explicit A..F
    monte_carlo_iterations: int = Field(default=500, ge=1, le=2000)
    chaos: dict[str, Any] | None = None  # additive: {"ct_down": [...], "cut_4g": true, "airway_pitstop": true}
    language_code: Lang = "or"


class ChaosRequest(BaseModel):
    hfr_id: str
    ct_functional: bool


class UpsertIncident(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    incident_id: str = Field(min_length=1, max_length=64)
    lat: float = Field(ge=-90.0, le=90.0)
    lon: float = Field(ge=-180.0, le=180.0)
    trigger_source: str = Field(min_length=1, max_length=64)
    chainage_nh: str | None = Field(default=None, max_length=128)
    moi: dict | None = None


TriageVoiceRequest = VoiceTriageTurnRequest


class ClockAdvance(BaseModel):
    hours: float = Field(default=0.0, ge=0, le=24 * 30)
    minutes: float = Field(default=0.0, ge=0, le=60 * 24)
