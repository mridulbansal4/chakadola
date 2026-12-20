"""Shared NH-16 seed (data/seed/odisha_nh16.json) + linear-referenced chainage & geo helpers."""

from __future__ import annotations

import json
import math
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(min(1.0, max(0.0, a))))


_CORRIDOR_TOWNS: tuple[tuple[float, str], ...] = (
    (342.0, "Balugaon"),
    (352.0, "Kalupadaghat"),
    (364.0, "Tangi"),
    (375.0, "Jankia"),
    (388.0, "Khordha Bypass"),
    (396.0, "Tomando"),
    (400.0, "Khandagiri"),
    (408.0, "Rasulgarh"),
    (414.0, "Pahala"),
    (419.0, "Phulnakhara"),
    (426.0, "Kathajodi"),
    (432.0, "Cuttack SCB"),
)


class Seed:
    def __init__(self, path: Path) -> None:
        self.path = path
        try:
            self.doc: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            self.doc = {
                "hospitals": [], "blood_stock": [], "rakshaks": [],
                "ambulances": [], "demo_clips": [], "nh16_polyline": [],
            }
        self.hospitals: list[dict[str, Any]] = self.doc.get("hospitals", [])
        boot_iso = datetime.now(UTC).isoformat().replace("+00:00", "Z")
        self.blood: dict[str, dict[str, Any]] = {
            b["facility_id"]: {"synced_at": boot_iso, **b} for b in self.doc.get("blood_stock", [])
        }
        self.rakshaks: list[dict[str, Any]] = self.doc.get("rakshaks", [])
        self.ambulances: dict[str, dict[str, Any]] = {
            a["unit_id"]: {
                **a, "assigned_incident_id": None, "target_hfr_id": None,
                "pitstop_hfr_id": None, "eta_seconds": None,
            }
            for a in self.doc.get("ambulances", [])
        }
        self.clips: dict[str, dict[str, Any]] = {c["clip_id"]: c for c in self.doc.get("demo_clips", [])}
        self.polyline: list[dict[str, float]] = self.doc.get("nh16_polyline", [])

    def hospital(self, hfr_id: str) -> dict[str, Any] | None:
        return next((h for h in self.hospitals if h["hfr_id"] == hfr_id), None)

    def chainage_for(self, lat: float, lon: float) -> str:
        best = min(self.clips.values(), key=lambda c: haversine_km(lat, lon, c["lat"], c["lon"]), default=None)
        if best and haversine_km(lat, lon, best["lat"], best["lon"]) < 0.6:
            return str(best["chainage_nh"])
        if len(self.polyline) >= 2:
            km_marker, lateral_km = self._linear_ref(lat, lon)
            if lateral_km <= 3.0:
                whole_km = int(km_marker)
                meters = int(round((km_marker - whole_km) * 1000.0 / 50.0) * 50)
                if meters >= 1000:
                    whole_km += 1
                    meters = 0
                town = min(_CORRIDOR_TOWNS, key=lambda t: abs(t[0] - km_marker))[1]
                return f"NH-16 Km {whole_km}+{meters:03d} ({town})"[:64]
            return f"Off-corridor near {lat:.4f},{lon:.4f} ({lateral_km:.1f} km from NH-16)"[:64]
        return f"NH-16 near {lat:.4f},{lon:.4f}"[:64]

    def _linear_ref(self, lat: float, lon: float) -> tuple[float, float]:
        """Project (lat, lon) onto NH-16 polyline returning (km_marker 342..432, lateral_offset_km)."""
        cum = [0.0]
        for i in range(1, len(self.polyline)):
            a, b = self.polyline[i - 1], self.polyline[i]
            cum.append(cum[-1] + max(1e-6, haversine_km(a["lat"], a["lon"], b["lat"], b["lon"])))
        total = cum[-1] or 1.0

        best_lat_km = 1e9
        best_arc = 0.0
        cos_lat = math.cos(math.radians(lat))
        for i in range(1, len(self.polyline)):
            a, b = self.polyline[i - 1], self.polyline[i]
            ax, ay = (a["lon"] - lon) * 111.32 * cos_lat, (a["lat"] - lat) * 110.57
            bx, by = (b["lon"] - lon) * 111.32 * cos_lat, (b["lat"] - lat) * 110.57
            dx, dy = bx - ax, by - ay
            denom = dx * dx + dy * dy
            t = max(0.0, min(1.0, -(ax * dx + ay * dy) / denom)) if denom > 1e-9 else 0.0
            px, py = ax + t * dx, ay + t * dy
            dist_km = math.sqrt(px * px + py * py)
            if dist_km < best_lat_km:
                best_lat_km = dist_km
                best_arc = cum[i - 1] + t * (cum[i] - cum[i - 1])

        frac = max(0.0, min(1.0, best_arc / total))
        return 342.0 + frac * 90.0, best_lat_km

    def nearest_ambulance(self, lat: float, lon: float, unit_class: str | None = None) -> dict[str, Any] | None:
        pool = [
            a for a in self.ambulances.values()
            if a["status"] == "AVAILABLE" and (unit_class is None or a["unit_class"] == unit_class)
        ]
        return min(pool, key=lambda a: haversine_km(lat, lon, a["lat"], a["lon"]), default=None)
