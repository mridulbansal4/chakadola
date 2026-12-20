# ruff: noqa: E501
"""Deterministic NH-16 Odisha seed generator (TASK-04).

Writes:
  data/seed/odisha_nh16.json   - consumed by Rust router/ingestor, orchestrator, web
  db/seed/0002_seed_odisha_nh16.sql - loaded into PostGIS after the core migration

Hospital names and coordinates are real public institutions (coordinates approximate,
from public maps). The `hfr_id` values are DEMO SURROGATE IDs taken from the project
manifest, NOT verified ABDM HFR registry IDs. All live capability / blood-stock values,
Rakshak pins and ambulance positions are SYNTHETIC. Zero real citizen PII.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SEED = 1849206  # Unstop challenge id: fixed RNG seed for reproducibility

# (hfr_id, name, district, lat, lon, tier, ct, neuro, ortho, vents, ot, o_neg, total_prbc, kind)
HOSPITALS = [
    ("IN0410000001", "SCB Medical College & Hospital, Cuttack", "Cuttack", 20.4716, 85.8879, "LEVEL_1", True, True, True, 7, True, 9, 94, "APEX"),
    ("IN0410000009", "AIIMS Bhubaneswar Trauma & Emergency Centre", "Khordha", 20.2314, 85.7751, "LEVEL_1", True, True, True, 6, True, 6, 78, "APEX"),
    ("IN0410000015", "Capital Hospital, Bhubaneswar", "Khordha", 20.2587, 85.8335, "LEVEL_2", True, False, True, 3, True, 3, 46, "GOVT"),
    ("IN0410000022", "IMS & SUM Hospital, Bhubaneswar", "Khordha", 20.2839, 85.7695, "LEVEL_1", True, True, True, 5, True, 5, 64, "PRIVATE"),
    ("IN0410000028", "KIMS, Bhubaneswar", "Khordha", 20.3533, 85.8147, "LEVEL_1", True, True, True, 4, True, 4, 58, "PRIVATE"),
    ("IN0410000034", "Apollo Hospitals, Bhubaneswar", "Khordha", 20.3054, 85.8318, "LEVEL_1", True, True, True, 3, True, 4, 42, "PRIVATE"),
    ("IN0410000041", "Manipal (AMRI) Hospitals, Bhubaneswar", "Khordha", 20.2588, 85.7782, "LEVEL_2", True, True, True, 2, True, 2, 31, "PRIVATE"),
    ("IN0410000047", "SUM Ultimate Medicare, Bhubaneswar", "Khordha", 20.2784, 85.7712, "LEVEL_1", True, True, True, 3, True, 3, 36, "PRIVATE"),
    ("IN0410000053", "CARE Hospitals, Bhubaneswar", "Khordha", 20.3216, 85.8189, "LEVEL_2", True, False, True, 2, True, 2, 28, "PRIVATE"),
    ("IN0410000060", "Utkal Hospital, Bhubaneswar", "Khordha", 20.3308, 85.8054, "LEVEL_2", True, True, True, 0, False, 1, 19, "PRIVATE"),
    ("IN0410000068", "Hi-Tech Medical College & Hospital, Bhubaneswar", "Khordha", 20.2982, 85.8641, "LEVEL_2", True, False, True, 4, True, 2, 34, "PRIVATE"),
    ("IN0410000075", "Ashwini Trauma Centre, Cuttack", "Cuttack", 20.4789, 85.8398, "LEVEL_1", True, True, True, 3, True, 3, 32, "PRIVATE"),
    ("IN0410000084", "City Hospital (DHH), Cuttack", "Cuttack", 20.4642, 85.8647, "LEVEL_3", False, False, True, 1, True, 0, 14, "GOVT"),
    ("IN0410000182", "District Headquarters Hospital, Khordha", "Khordha", 20.1868, 85.6223, "LEVEL_3", False, False, True, 1, True, 0, 12, "GOVT"),
    ("IN0410000214", "Community Health Centre, Tangi", "Khordha", 19.9218, 85.3941, "LEVEL_4_CHC", False, False, False, 0, False, 0, 0, "CHC"),
    ("IN0410000229", "Community Health Centre, Balugaon", "Khordha", 19.7475, 85.2098, "LEVEL_4_CHC", False, False, False, 0, False, 0, 0, "CHC"),
    ("IN0410000241", "Community Health Centre, Jatni", "Khordha", 20.1592, 85.7064, "LEVEL_4_CHC", False, False, False, 0, False, 0, 0, "CHC"),
    ("IN0410000256", "Community Health Centre, Phulnakhara", "Cuttack", 20.3695, 85.8852, "LEVEL_4_CHC", False, False, False, 0, False, 0, 0, "CHC"),
]

# Simplified NH-16 corridor polyline (south -> north), approximate.
NH16 = [
    (19.7475, 85.2098), (19.9218, 85.3941), (20.0481, 85.4712), (20.1868, 85.6223),
    (20.2350, 85.7400), (20.2588, 85.7782), (20.2982, 85.8641), (20.3695, 85.8852),
    (20.4400, 85.8800), (20.4716, 85.8879),
]

DEMO_CLIPS = [
    {"clip_id": "A", "title": "Daytime highway rear-end collision", "chainage_nh": "NH-16 Km 388+400 (Khordha Bypass)",
     "lat": 20.1700, "lon": 85.6000, "condition": "DAY", "scenario": "rear_end", "is_crash": True},
    {"clip_id": "B", "title": "Two-wheeler impact with rider ejection", "chainage_nh": "NH-16 Km 364+200 LHS (Tangi)",
     "lat": 19.9040, "lon": 85.3750, "condition": "DAY", "scenario": "ejection", "is_crash": True},
    {"clip_id": "C", "title": "Night headlight-glare collision", "chainage_nh": "NH-16 Km 419+100 (Phulnakhara)",
     "lat": 20.3695, "lon": 85.8752, "condition": "NIGHT_GLARE", "scenario": "rear_end", "is_crash": True},
    {"clip_id": "D", "title": "Monsoon wet-road rollover", "chainage_nh": "NH-16 Km 399+850 (Khandagiri)",
     "lat": 20.2560, "lon": 85.7700, "condition": "MONSOON_RAIN", "scenario": "rollover", "is_crash": True},
    {"clip_id": "E", "title": "Pothole / speed-breaker traversal (hard negative)", "chainage_nh": "NH-16 Service Rd Km 371 (Tangi)",
     "lat": 19.9500, "lon": 85.4100, "condition": "DAY", "scenario": "pothole", "is_crash": False},
    {"clip_id": "F", "title": "Dense mixed traffic (hard negative)", "chainage_nh": "NH-16 Km 408+500 (Rasulgarh)",
     "lat": 20.2982, "lon": 85.8600, "condition": "DAY", "scenario": "dense_traffic", "is_crash": False},
]


def _interp(t: float) -> tuple[float, float]:
    seg = min(int(t * (len(NH16) - 1)), len(NH16) - 2)
    local = t * (len(NH16) - 1) - seg
    (a_lat, a_lon), (b_lat, b_lon) = NH16[seg], NH16[seg + 1]
    return a_lat + (b_lat - a_lat) * local, a_lon + (b_lon - a_lon) * local


def build() -> dict:
    rng = random.Random(SEED)
    hospitals, blood = [], []
    for (hid, name, dist, lat, lon, tier, ct, neuro, ortho, vents, ot, oneg, total, kind) in HOSPITALS:
        hospitals.append({
            "hfr_id": hid, "name": name, "district": dist, "lat": lat, "lon": lon,
            "pm_rahat_empanelled": True, "tpl_tier": tier, "ct_functional": ct,
            "neurosurgeon_on_call": neuro, "ortho_on_call": ortho,
            "icu_ventilators_free": vents, "ot_available": ot, "kind": kind,
            "airway_bay_ready": kind == "CHC" or tier != "LEVEL_4_CHC",
        })
        rest = max(total - oneg, 0)
        blood.append({
            "facility_id": hid, "o_neg_prbc_units": oneg, "a_pos_prbc": rest // 2,
            "b_pos_prbc": rest - rest // 2, "ffp_units": total // 3,
        })
    langs_pool = [
        ["or"],
        ["or", "hi"],
        ["or", "en"],
        ["or", "hi", "en"],
        ["or", "ta", "en"],
        ["or", "hi", "ta"],
    ]
    rakshaks = []
    for i in range(30):
        lat, lon = _interp(i / 29)
        lat += rng.uniform(-0.006, 0.006)
        lon += rng.uniform(-0.006, 0.006)
        rakshaks.append({
            "rakshak_id": f"RKS-OD-{i + 1:03d}", "district": "Cuttack" if lat >= 20.355 else "Khordha",
            "lat": round(lat, 6), "lon": round(lon, 6), "languages": rng.choice(langs_pool),
            "active_status": "ACTIVE" if i % 7 else "BUSY", "completed_assists_count": rng.randint(0, 14),
        })
    ambulances = []
    for i in range(12):
        lat, lon = _interp((i + 0.5) / 12)
        cls = "VEERA" if i in (3, 9) else ("BLS" if i % 4 == 1 else "ALS")
        prefix = "OD-VEERA" if cls == "VEERA" else f"OD-108-{cls}"
        ambulances.append({
            "unit_id": f"{prefix}-{i + 1:03d}", "unit_class": cls,
            "lat": round(lat + rng.uniform(-0.004, 0.004), 6), "lon": round(lon + rng.uniform(-0.004, 0.004), 6),
            "status": "AVAILABLE",
        })
    return {
        "meta": {
            "corridor": "NH-16 Balugaon-Tangi-Khordha-Bhubaneswar-Cuttack",
            "rng_seed": SEED,
            "disclaimer": "Hospital names are real public institutions; hfr_id values are demo surrogates; "
                          "capabilities, blood stock, responders and ambulances are synthetic.",
        },
        "nh16_polyline": [{"lat": a, "lon": b} for a, b in NH16],
        "hospitals": hospitals, "blood_stock": blood, "rakshaks": rakshaks,
        "ambulances": ambulances, "demo_clips": DEMO_CLIPS,
    }


def _pt(lat: float, lon: float) -> str:
    return f"ST_GeogFromText('SRID=4326;POINT({lon} {lat})')"


def to_sql(d: dict) -> str:
    out = ["-- Generated by scripts/seed_odisha_nh16.py. Do not edit by hand.", "BEGIN;"]
    for h in d["hospitals"]:
        name = h["name"].replace("'", "''")
        out.append(
            "INSERT INTO hospital_facilities_tpl (hfr_id,name,district,geom_point,pm_rahat_empanelled,tpl_tier,kind,"
            "ct_functional,neurosurgeon_on_call,ortho_on_call,icu_ventilators_free,ot_available,airway_bay_ready) VALUES "
            f"('{h['hfr_id']}','{name}','{h['district']}',{_pt(h['lat'], h['lon'])},TRUE,'{h['tpl_tier']}','{h['kind']}',"
            f"{h['ct_functional']},{h['neurosurgeon_on_call']},{h['ortho_on_call']},{h['icu_ventilators_free']},"
            f"{h['ot_available']},{h['airway_bay_ready']}) ON CONFLICT (hfr_id) DO NOTHING;")
    for b in d["blood_stock"]:
        out.append(
            "INSERT INTO blood_stock_snapshots (facility_id,o_neg_prbc_units,a_pos_prbc,b_pos_prbc,ffp_units) VALUES "
            f"('{b['facility_id']}',{b['o_neg_prbc_units']},{b['a_pos_prbc']},{b['b_pos_prbc']},{b['ffp_units']}) "
            "ON CONFLICT (facility_id) DO NOTHING;")
    for r in d["rakshaks"]:
        cipher = hashlib.sha256(r["rakshak_id"].encode()).hexdigest()  # synthetic opaque blob, not real contact
        langs = ",".join(f"'{x}'" for x in r["languages"])
        out.append(
            "INSERT INTO rakshak_responders (rakshak_id,district,base_geom,languages,active_status,"
            "completed_assists_count,contact_cipher_aes256) VALUES "
            f"('{r['rakshak_id']}','{r['district']}',{_pt(r['lat'], r['lon'])},ARRAY[{langs}],"
            f"'{r['active_status']}',{r['completed_assists_count']},decode('{cipher}','hex')) "
            "ON CONFLICT (rakshak_id) DO UPDATE SET district = EXCLUDED.district, languages = EXCLUDED.languages;")
    for a in d["ambulances"]:
        out.append(
            "INSERT INTO ambulance_units (unit_id,unit_class,current_geom,status) VALUES "
            f"('{a['unit_id']}','{a['unit_class']}',{_pt(a['lat'], a['lon'])},'{a['status']}') "
            "ON CONFLICT (unit_id) DO NOTHING;")
    out.append("COMMIT;")
    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Generate deterministic Odisha NH-16 seed artifacts.")
    parser.add_argument("--sql-only", action="store_true", help="Write only db/seed/0002_seed_odisha_nh16.sql")
    args = parser.parse_args(argv)
    data = build()
    (ROOT / "db/seed").mkdir(parents=True, exist_ok=True)
    if not args.sql_only:
        (ROOT / "data/seed").mkdir(parents=True, exist_ok=True)
        (ROOT / "data/seed/odisha_nh16.json").write_text(
            json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8"
        )
    (ROOT / "db/seed/0002_seed_odisha_nh16.sql").write_text(to_sql(data), encoding="utf-8")
    assert len(data["hospitals"]) == 18 and len(data["rakshaks"]) == 30 and len(data["ambulances"]) == 12
    assert all("or" in r["languages"] for r in data["rakshaks"])
    assert math.isfinite(sum(h["lat"] for h in data["hospitals"]))
    print(f"seeded: {len(data['hospitals'])} hospitals, {len(data['rakshaks'])} rakshaks, "
          f"{len(data['ambulances'])} ambulances, {len(data['demo_clips'])} demo clips")


if __name__ == "__main__":
    main()
