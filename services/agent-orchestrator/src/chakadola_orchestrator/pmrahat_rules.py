"""Gazette S.O. 2489(E) (PM-RAHAT) deterministic rule tables: VAHAN sandbox, PS jurisdiction, MVAF, quorum.

Sandbox data is synthetic and keyed deterministically; production swaps in VAHAN/API Setu + PostGIS PS polygons.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass

from .seed import haversine_km

CAP_INR = 150000
MAX_DAYS = 7
STANDARD_WINDOW_H = 24
LIFE_THREATENING_WINDOW_H = 48
REMINDER_SHO_H = 2.0
ESCALATE_SDPO_H = 12.0
DC_ESCALATION_H = {24: 18.0, 48: 30.0}  # Clause 7.9 watchdog: 6h before 24h lock; 30h for 48h cases (PROMPTS.md 5.2)
INTER_PS_HANDOFF_H = 3.0
MIN_ORTHOGONAL_SOURCES = 2  # R-05 physical entropy quorum

VRN_RE = re.compile(r"^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$|^\d{2}BH\d{4}[A-Z]{1,2}$")

# Sandbox VAHAN table: VRN -> (status, insurer_code)
VAHAN_SANDBOX: dict[str, tuple[str, str | None]] = {
    "OD02BX4819": ("INSURED", "GIC-NIACL-190"),
    "OD05AW7721": ("INSURED", "GIC-ICICILOMBARD-115"),
    "OD33Q1234": ("UNINSURED", None),
    "OD02AB1234": ("INSURED", "GIC-UIIC-545"),
    "OD19C7788": ("UNINSURED", None),
    "TN09BX1001": ("INSURED", "GIC-BAJAJALLIANZ-113"),
}
_SANDBOX_INSURERS = ("GIC-NIACL-190", "GIC-UIIC-545", "GIC-ICICILOMBARD-115", "GIC-HDFCERGO-146")


@dataclass(frozen=True)
class PoliceStation:
    ps_code: str
    name: str
    district_code: str
    lat: float
    lon: float


POLICE_STATIONS: tuple[PoliceStation, ...] = (
    PoliceStation("OD-PS-KHD-BALUGAON", "Balugaon PS", "KHD", 19.7475, 85.2098),
    PoliceStation("OD-PS-KHD-TANGI", "Tangi PS", "KHD", 19.9300, 85.3950),
    PoliceStation("OD-PS-KHD-KHORDHA", "Khordha Town PS", "KHD", 20.1820, 85.6150),
    PoliceStation("OD-PS-KHD-JATNI", "Jatni PS", "KHD", 20.1600, 85.7050),
    PoliceStation("OD-PS-KHD-KHANDAGIRI", "Khandagiri PS (BBSR-CTC Commissionerate)", "KHD", 20.2560, 85.7800),
    PoliceStation("OD-PS-KHD-MANCHESWAR", "Mancheswar PS (BBSR-CTC Commissionerate)", "KHD", 20.3100, 85.8500),
    PoliceStation("OD-PS-CTC-PHULNAKHARA", "Phulnakhara PS", "CTC", 20.3695, 85.8800),
    PoliceStation("OD-PS-CTC-LALBAG", "Lalbag PS Cuttack", "CTC", 20.4700, 85.8750),
)


_haversine_km = haversine_km


def jurisdiction_ps(lat: float, lon: float) -> PoliceStation:
    """Sandbox stand-in for the PostGIS PS-polygon lookup: nearest PS centroid."""
    return min(POLICE_STATIONS, key=lambda ps: _haversine_km(lat, lon, ps.lat, ps.lon))


def ps_by_code(code: str) -> PoliceStation | None:
    return next((p for p in POLICE_STATIONS if p.ps_code == code), None)


def sho_district(sho_officer_id: str) -> str | None:
    cleaned = sho_officer_id.strip().upper()
    m = re.match(r"^OD-POL-SHO-([A-Z]{3})(?:-[A-Z]+)?-\d{1,4}$", cleaned)
    return m.group(1) if m else None


def sho_ps_code(sho_officer_id: str) -> str | None:
    """Extract station-level PS code when SHO ID includes station slug (e.g. OD-POL-SHO-KHD-TANGI-01)."""
    cleaned = sho_officer_id.strip().upper()
    m = re.match(r"^OD-POL-SHO-([A-Z]{3})-([A-Z]+)-\d{1,4}$", cleaned)
    if not m:
        return None
    candidate = f"OD-PS-{m.group(1)}-{m.group(2)}"
    return candidate if ps_by_code(candidate) else None


def normalise_vrn(vrn: str | None) -> str | None:
    if not vrn:
        return None
    v = re.sub(r"[\s-]", "", vrn.upper())
    return v if len(v) <= 12 and VRN_RE.match(v) else None


def vahan_lookup(vrn: str | None, *, live_mode: bool = False) -> dict[str, str | None]:
    """Returns mvaf_account_bucket + insurer code. No/invalid VRN => HIT_AND_RUN account (Sec 164B)."""
    raw_clean = vrn.strip() if isinstance(vrn, str) else ""
    plate = normalise_vrn(raw_clean)
    if plate is None:
        reason = "INVALID_PLATE_SYNTAX" if raw_clean else "NO_VRN_HIT_AND_RUN"
        return {"mvaf_account_bucket": "HIT_AND_RUN", "vahan_insurer_code": None, "vahan_result": reason, "vrn": None}
    if plate in VAHAN_SANDBOX:
        status, insurer = VAHAN_SANDBOX[plate]
        result = "SANDBOX_TABLE_HIT"
    elif live_mode:
        status, insurer, result = "UNINSURED", None, "VAHAN_LIVE_ADAPTER_UNVERIFIED"
    else:
        h = int(hashlib.sha256(plate.encode()).hexdigest(), 16)
        status = "INSURED" if h % 5 else "UNINSURED"
        insurer = _SANDBOX_INSURERS[h % len(_SANDBOX_INSURERS)] if status == "INSURED" else None
        result = "SANDBOX_HASH_SYNTHETIC"
    return {"mvaf_account_bucket": status, "vahan_insurer_code": insurer, "vahan_result": result, "vrn": plate}


SOURCE_CATEGORY = {
    "RTSP_MOI": "VISION", "VISION": "VISION", "VISION_RTSP": "VISION", "CCTV": "VISION", "RTSP": "VISION",
    "AIS140": "AIS140", "AIS140_EPB": "AIS140", "AIS140_PVT": "AIS140", "AIS140_ALT": "AIS140",
    "AIS140_HBT": "AIS140", "AIS-140": "AIS140", "AIS140_ALERT": "AIS140", "AIS140_IMEI": "AIS140",
    "MOBILE_SOS": "MOBILE", "MOBILE_IMU": "MOBILE", "MOBILE_PWA_IMU": "MOBILE",
    "HTTPS_PWA": "MOBILE", "PWA": "MOBILE", "MOBILE": "MOBILE",
    "GSM_2G_SMS": "MOBILE", "SMS": "MOBILE", "BLE_LORA_RELAY": "MOBILE",
    "108_GEO_ARRIVAL": "EMS_ARRIVAL", "EMS_ARRIVAL": "EMS_ARRIVAL",
}


def orthogonal_sources(trigger_sources: list[str]) -> list[str]:
    cats = {SOURCE_CATEGORY.get(s.split(":", 1)[0].strip().upper(), "OTHER") for s in trigger_sources}
    cats.discard("OTHER")  # manual / unknown claims do not count as physical proof
    return sorted(cats)
