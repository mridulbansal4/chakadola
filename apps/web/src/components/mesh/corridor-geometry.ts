import { capabilityOf } from "@/lib/hospitals";
import type { LiveIncident, LiveRoute } from "@/lib/live-state";
import type { HospitalState, LatLon } from "@/lib/seed";

export interface ChainageMarker extends LatLon {
  id: string;
  km: number;
  shortLabel: string;
  corridorNote: string;
  labelSide: "left" | "right";
}

/** Verified NH-16 96 km corridor chainage milestones (Balugaon km 0 → SCB Cuttack km 96). */
export const NH16_CHAINAGE_MARKERS: readonly ChainageMarker[] = [
  { id: "balugaon", km: 0, lat: 19.7475, lon: 85.2098, shortLabel: "Balugaon km 0", corridorNote: "Chilika south gate", labelSide: "right" },
  { id: "tangi", km: 26, lat: 19.9218, lon: 85.3941, shortLabel: "Tangi km 26", corridorNote: "8-min CHC airway bay", labelSide: "right" },
  { id: "khordha", km: 54, lat: 20.1868, lon: 85.6223, shortLabel: "Khordha km 54", corridorNote: "Bypass & PS node", labelSide: "left" },
  { id: "aiims", km: 68, lat: 20.2314, lon: 85.7751, shortLabel: "AIIMS BBSR km 68", corridorNote: "Level 1 apex trauma", labelSide: "left" },
  { id: "rasulgarh", km: 78, lat: 20.2982, lon: 85.8641, shortLabel: "Rasulgarh km 78", corridorNote: "BSCL ATCS & Hi-Tech bay", labelSide: "right" },
  { id: "phulnakhara", km: 86, lat: 20.3695, lon: 85.8852, shortLabel: "Phulnakhara km 86", corridorNote: "8-min CHC pit-stop", labelSide: "right" },
  { id: "scb", km: 96, lat: 20.4716, lon: 85.8879, shortLabel: "SCB Cuttack km 96", corridorNote: "Level 1 apex trauma", labelSide: "left" },
];

/**
 * Canonical 8 NH-16 ATCS junctions synced 1:1 with `crates/chakadola-router/src/corridor.rs` (`JUNCTIONS`)
 * so every `API-15` preemption and SSE `corridor.preempted` lease plots without registry misses.
 */
export const ATCS_JUNCTIONS: Readonly<Record<string, LatLon & { name: string }>> = {
  "KHD-ATCS-KHORDHA-BYPASS-J01": { lat: 20.19, lon: 85.63, name: "Khordha bypass J01" },
  "KHD-ATCS-JATNI-LINK-J02": { lat: 20.2157, lon: 85.6929, name: "Jatni link road J02" },
  "BBSR-ATCS-BARAMUNDA-J03": { lat: 20.2469, lon: 85.7591, name: "Baramunda J03" },
  "BBSR-ATCS-KHANDAGIRI-J04": { lat: 20.2585, lon: 85.779, name: "Khandagiri square J04" },
  "BBSR-ATCS-JAYDEV-VIHAR-J05": { lat: 20.2785, lon: 85.8212, name: "Jaydev Vihar J05" },
  "BBSR-ATCS-RASULGARH-J06": { lat: 20.298, lon: 85.864, name: "Rasulgarh junction J06" },
  "BBSR-ATCS-PAHALA-J07": { lat: 20.3339, lon: 85.8747, name: "Pahala J07" },
  "CTC-ATCS-TRISULIA-J08": { lat: 20.4048, lon: 85.8826, name: "Trisulia Cuttack J08" },
};

const EARTH_RADIUS_M = 6_371_000;

export function haversineKm(a: LatLon, b: LatLon): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  return (2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))) / 1000;
}

/** Approximate geodesic circle coordinates `[lon, lat][]` around `center` for GeoJSON polygons/rings. */
export function geodesicRing(center: LatLon, radiusMeters: number, steps = 48): Array<[number, number]> {
  const coords: Array<[number, number]> = [];
  const latRad = (center.lat * Math.PI) / 180;
  const dLat = (radiusMeters / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLon = dLat / Math.max(0.2, Math.cos(latRad));
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    coords.push([center.lon + dLon * Math.cos(theta), center.lat + dLat * Math.sin(theta)]);
  }
  return coords;
}

/** AIS-140 XOR checksum over every ASCII byte strictly between `$` and `*`. */
export function ais140XorChecksum(body: string): number {
  let acc = 0;
  for (let i = 0; i < body.length; i++) {
    acc ^= body.charCodeAt(i) & 0xff;
  }
  return acc;
}

/**
 * Builds a checksum-valid Odisha STA AIS-140 `$EPB` collision/rollover frame (Alert ID 19)
 * matching `crates/chakadola-ingestor/src/ais140/parser.rs` & `checksum.rs`.
 */
export function buildAis140EpbFrame(opts?: {
  imei?: string;
  vrn?: string;
  lat?: number;
  lon?: number;
  speedKmh?: number;
  alertId?: number;
  dateDdmmyyyy?: string;
  timeHhmmss?: string;
}): string {
  const imei = opts?.imei ?? "864209051128491";
  const vrn = opts?.vrn ?? "OD05AW7721";
  const lat = opts?.lat ?? 20.2961;
  const lon = opts?.lon ?? 85.8245;
  const speed = opts?.speedKmh ?? 68.4;
  const alertId = opts?.alertId ?? 19;
  const dt = opts?.dateDdmmyyyy ?? "20122026";
  const tm = opts?.timeHhmmss ?? "143022";
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  const body = `,EPB,ODSTA140,1.0,EMR,${imei},${vrn},1,${dt},${tm},${Math.abs(lat).toFixed(6)},${ns},${Math.abs(lon).toFixed(6)},${ew},${speed.toFixed(1)},${alertId},404,73,4182,29110,1`;
  const hex = ais140XorChecksum(body).toString(16).toUpperCase().padStart(2, "0");
  return `$${body}*${hex}`;
}

export function nearestAtcsJunction(pos: LatLon | null): { id: string; lat: number; lon: number; name: string } {
  const entries = Object.entries(ATCS_JUNCTIONS).map(([id, j]) => ({ id, ...j }));
  if (!pos) return entries[0]!;
  return entries.reduce((best, cur) => (haversineKm(pos, cur) < haversineKm(pos, best) ? cur : best), entries[0]!);
}

export interface TacticalVectors {
  incidentPos: LatLon;
  rejectedHospital: HospitalState | null;
  rejectedLine: LatLon[];
  pitstopHospital: HospitalState | null;
  optimalHospital: HospitalState | null;
  optimalLine: LatLon[];
  isDecided: boolean;
  survivalEuclidean: number | null;
  survivalChakadola: number | null;
  bypassReason: string | null;
}

/**
 * Resolves the dual-vector tactical comparison for an active incident:
 * 1. Dashed rejected Euclidean clinic vector (when nearest clinic lacks definitive CT/neuro/OT capability).
 * 2. Optional 8-min CHC airway pit-stop waypoint.
 * 3. Solid optimal CoERS TPL + e-RaktKosh survival vector.
 */
export function resolveTacticalVectors(
  incident: LiveIncident | null,
  route: LiveRoute | undefined,
  hospitals: HospitalState[],
): TacticalVectors | null {
  if (!incident?.position || hospitals.length === 0) return null;
  const pos = incident.position;
  const byId = new Map(hospitals.map((h) => [h.hfr_id, h]));
  const d = route?.decision ?? null;

  if (d) {
    const eucId = typeof d.euclidean_nearest_hfr === "string" ? d.euclidean_nearest_hfr : null;
    const optId = typeof d.selected_optimal_hfr === "string" ? d.selected_optimal_hfr : null;
    const pitId = typeof d.stabilize_pitstop_hfr === "string" ? d.stabilize_pitstop_hfr : null;
    const eucHosp = eucId ? (byId.get(eucId) ?? null) : null;
    const optHosp = optId ? (byId.get(optId) ?? null) : null;
    const pitHosp = pitId ? (byId.get(pitId) ?? null) : null;

    const poly =
      route && route.polyline.length >= 2
        ? route.polyline
        : optHosp
          ? [pos, ...(pitHosp ? [{ lat: pitHosp.lat, lon: pitHosp.lon }] : []), { lat: optHosp.lat, lon: optHosp.lon }]
          : [];

    const bypassed = Boolean(eucHosp && optHosp && eucHosp.hfr_id !== optHosp.hfr_id);
    const reasons = Array.isArray(d.bypass_reasons) ? (d.bypass_reasons as unknown[]).map(String) : [];

    return {
      incidentPos: pos,
      rejectedHospital: bypassed ? eucHosp : null,
      rejectedLine: bypassed && eucHosp ? [pos, { lat: eucHosp.lat, lon: eucHosp.lon }] : [],
      pitstopHospital: pitHosp,
      optimalHospital: optHosp,
      optimalLine: poly,
      isDecided: true,
      survivalEuclidean: typeof d.survival_prob_euclidean === "number" ? d.survival_prob_euclidean : null,
      survivalChakadola: typeof d.survival_prob_chakadola === "number" ? d.survival_prob_chakadola : null,
      bypassReason: reasons[0] ?? (bypassed ? "Nearest facility lacks CT / neurotrauma readiness" : null),
    };
  }

  // Before solver commit: compute deterministic spatial candidate preview from real HFR coordinates.
  const nearest = hospitals.reduce((best, cur) => (haversineKm(pos, cur) < haversineKm(pos, best) ? cur : best), hospitals[0]!);
  const readyDefinitive = hospitals.filter((h) => h.tpl_tier !== "LEVEL_4_CHC" && capabilityOf(h) === "ready");
  const optimal =
    readyDefinitive.length > 0
      ? readyDefinitive.reduce((best, cur) => (haversineKm(pos, cur) < haversineKm(pos, best) ? cur : best), readyDefinitive[0]!)
      : nearest;
  const bypassed = nearest.hfr_id !== optimal.hfr_id;
  const chcCandidates = hospitals.filter(
    (h) =>
      h.tpl_tier === "LEVEL_4_CHC" &&
      h.airway_bay_ready !== false &&
      haversineKm(pos, h) < haversineKm(pos, optimal) * 0.55,
  );
  const pitstop =
    incident.predicted_iss_tier === "CRITICAL_25_PLUS" && chcCandidates.length > 0
      ? chcCandidates.reduce((best, cur) => (haversineKm(pos, cur) < haversineKm(pos, best) ? cur : best), chcCandidates[0]!)
      : null;

  return {
    incidentPos: pos,
    rejectedHospital: bypassed ? nearest : null,
    rejectedLine: bypassed ? [pos, { lat: nearest.lat, lon: nearest.lon }] : [],
    pitstopHospital: pitstop,
    optimalHospital: optimal,
    optimalLine: [pos, ...(pitstop ? [{ lat: pitstop.lat, lon: pitstop.lon }] : []), { lat: optimal.lat, lon: optimal.lon }],
    isDecided: false,
    survivalEuclidean: null,
    survivalChakadola: null,
    bypassReason: bypassed
      ? nearest.tpl_tier === "LEVEL_4_CHC"
        ? "Nearest CHC lacks CT & surgical OT"
        : "Nearest clinic CT / neuro unavailable"
      : null,
  };
}
