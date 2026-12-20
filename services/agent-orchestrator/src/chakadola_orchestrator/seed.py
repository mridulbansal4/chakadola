"""Shared NH-16 seed (data/seed/odisha_nh16.json) + geo helpers."""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(min(1.0, max(0.0, a))))


class Seed:
    def __init__(self, path: Path) -> None:
        self.path = path
        try:
            self.doc: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            self.doc = {"hospitals": [], "blood_stock": [], "rakshaks": [], "ambulances": [], "demo_clips": []}
        self.hospitals: list[dict[str, Any]] = self.doc.get("hospitals", [])
        self.blood: dict[str, dict[str, Any]] = {b["facility_id"]: b for b in self.doc.get("blood_stock", [])}
        self.rakshaks: list[dict[str, Any]] = self.doc.get("rakshaks", [])
        self.ambulances: dict[str, dict[str, Any]] = {
            a["unit_id"]: {**a, "assigned_incident_id": None, "target_hfr_id": None, "pitstop_hfr_id": None,
                           "eta_seconds": None}
            for a in self.doc.get("ambulances", [])
        }
        self.clips: dict[str, dict[str, Any]] = {c["clip_id"]: c for c in self.doc.get("demo_clips", [])}
        self.polyline: list[dict[str, float]] = self.doc.get("nh16_polyline", [])
        self.disclaimer: str = self.doc.get("meta", {}).get("disclaimer", "")

    def hospital(self, hfr_id: str) -> dict[str, Any] | None:
        return next((h for h in self.hospitals if h["hfr_id"] == hfr_id), None)

    def chainage_for(self, lat: float, lon: float) -> str:
        best = min(self.clips.values(), key=lambda c: haversine_km(lat, lon, c["lat"], c["lon"]), default=None)
        if best and haversine_km(lat, lon, best["lat"], best["lon"]) < 1.0:
            return str(best["chainage_nh"])
        return f"NH-16 near {lat:.4f},{lon:.4f} (chainage unresolved)"

    def nearest_ambulance(self, lat: float, lon: float, unit_class: str | None = None) -> dict[str, Any] | None:
        pool = [a for a in self.ambulances.values() if a["status"] == "AVAILABLE"
                and (unit_class is None or a["unit_class"] == unit_class)]
        return min(pool, key=lambda a: haversine_km(lat, lon, a["lat"], a["lon"]), default=None)
