"use client";
import seed from "@seed/odisha_nh16.json";
import {
  Check,
  ChevronDown,
  Download,
  Layers,
  Radio,
  RefreshCw,
  ScanEye,
  Users,
  Wrench,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { ActionPill } from "@/components/mesh/ActionPill";
import { haversineKm } from "@/components/mesh/corridor-geometry";
import { ApiError, apiGet, apiPost, asArray, describeError } from "@/lib/api";
import { pwaDispatchUrl } from "@/lib/config";
import { pad2, shortHash } from "@/lib/format";
import { DEMO_CLIPS, type LatLon } from "@/lib/seed";

export interface CorridorDpiActionsDrawerProps {
  incidentId?: string | null;
  lat?: number;
  lon?: number;
  entrapped?: boolean;
  ambulanceUnitId?: string | null;
}

type LangCode = "or" | "ta" | "hi" | "en";

interface LanguageOption {
  code: LangCode;
  label: string;
  nativeLabel: string;
}

const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: "or", label: "Odia", nativeLabel: "ଓଡ଼ିଆ" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "en", label: "English", nativeLabel: "EN" },
];

const LANG_NAME: Readonly<Record<string, string>> = {
  or: "Odia (ଓଡ଼ିଆ)",
  hi: "Hindi (हिन्दी)",
  ta: "Tamil (தமிழ்)",
  en: "English",
};

interface AtcsRegistryJunction extends LatLon {
  junction_id: string;
  name: string;
}

/**
 * Exact 8 ATCS junctions registered in `crates/chakadola-router/src/corridor.rs` (`JUNCTIONS`),
 * ensuring every `POST /api/v1/corridor/preempt` (`API-15`) resolves without a 404 registry miss.
 */
const REGISTERED_ATCS_JUNCTIONS: readonly AtcsRegistryJunction[] = [
  { junction_id: "KHD-ATCS-KHORDHA-BYPASS-J01", name: "Khordha bypass J01", lat: 20.19, lon: 85.63 },
  { junction_id: "KHD-ATCS-JATNI-LINK-J02", name: "Jatni link road J02", lat: 20.2157, lon: 85.6929 },
  { junction_id: "BBSR-ATCS-BARAMUNDA-J03", name: "Baramunda J03", lat: 20.2469, lon: 85.7591 },
  { junction_id: "BBSR-ATCS-KHANDAGIRI-J04", name: "Khandagiri square J04", lat: 20.2585, lon: 85.779 },
  { junction_id: "BBSR-ATCS-JAYDEV-VIHAR-J05", name: "Jaydev Vihar J05", lat: 20.2785, lon: 85.8212 },
  { junction_id: "BBSR-ATCS-RASULGARH-J06", name: "Rasulgarh junction J06", lat: 20.298, lon: 85.864 },
  { junction_id: "BBSR-ATCS-PAHALA-J07", name: "Pahala J07", lat: 20.3339, lon: 85.8747 },
  { junction_id: "CTC-ATCS-TRISULIA-J08", name: "Trisulia Cuttack J08", lat: 20.4048, lon: 85.8826 },
];

const DEFAULT_COORDS: LatLon = { lat: 20.2585, lon: 85.779 };
const FALLBACK_INCIDENT_UUID = "00000000-0000-4000-8000-000000000108";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RAKSHAK_BTN_LABELS = [
  "Mobilize nearest 3 Rakshaks",
  "Mobilizing R-tree…",
  "3 Rakshaks mobilized",
] as const;

const ATCS_BTN_LABELS = [
  "Preempt 300m green wave",
  "Requesting ATCS lease…",
  "ATCS lease granted",
] as const;

const DOWNLOAD_BTN_LABELS = [
  "Download .geojson",
  "Exporting…",
  "Downloaded .geojson",
] as const;

interface RakshakResponderRow {
  rakshak_id: string;
  district: string;
  distance_meters: number;
  eta_seconds: number;
  languages: string[];
  matched_language?: string | null;
  completed_assists_count?: number;
}

interface RakshakDispatchState {
  incident_id: string;
  mobilized_count: number;
  responders: RakshakResponderRow[];
  zero_login_pwa_url: string;
  radius_meters: number;
  source: "live" | "seed-fallback";
}

interface SignalLeaseItem {
  lease_id: string;
  ambulance_id: string;
  incident_id: string;
  junction_id: string;
  junction_name: string;
  phase_requested: string;
  granted_at: string;
  granted_ms: number;
  ttl_seconds: number;
  distance_to_junction_meters: number;
  trigger_veera_extrication: boolean;
  veera_unit_id?: string | null;
  veera_eta_seconds?: number | null;
  conflict_monitor_interlock: string;
  source: "live" | "seed-fallback";
}

interface SanjayaGeoJsonFeature {
  type: "Feature";
  id?: string;
  geometry: {
    type: string;
    coordinates: number[];
  };
  properties: Record<string, unknown>;
}

interface SanjayaGeoJsonCollection {
  type: "FeatureCollection";
  features: SanjayaGeoJsonFeature[];
  metadata?: {
    corridor?: string;
    days?: number;
    generator?: string;
    compatible_with?: string[];
    crs?: string;
    source?: string;
  };
}

function isValidCoord(lat: number | undefined, lon: number | undefined): boolean {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters)) return "-";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

function formatEtaCompact(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "-";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem > 0 ? `${mins}m ${pad2(rem)}s` : `${mins}m`;
}

function formatLanguageList(codes: readonly string[]): string {
  if (codes.length === 0) return "Odia";
  return codes.map((c) => LANG_NAME[c] ?? c).join(" · ");
}

function computeSeedRakshaks(
  pos: LatLon,
  radiusMeters: number,
  preferred: readonly LangCode[],
  max = 3,
): RakshakResponderRow[] {
  const candidates: Array<{ rank: number; row: RakshakResponderRow }> = [];
  for (const r of seed.rakshaks) {
    if (r.active_status !== "ACTIVE") continue;
    const distM = haversineKm(pos, { lat: r.lat, lon: r.lon }) * 1000;
    if (distM > radiusMeters) continue;
    const matchedIdx = preferred.findIndex((lang) => r.languages.includes(lang));
    const rank = matchedIdx === -1 ? preferred.length : matchedIdx;
    const matchedLang = matchedIdx === -1 ? null : (preferred[matchedIdx] ?? null);
    candidates.push({
      rank,
      row: {
        rakshak_id: r.rakshak_id,
        district: r.district,
        distance_meters: Math.round(distM),
        eta_seconds: Math.max(15, Math.round(distM / (25_000 / 3600))),
        languages: [...r.languages],
        matched_language: matchedLang,
        completed_assists_count: r.completed_assists_count,
      },
    });
  }
  candidates.sort((a, b) => a.rank - b.rank || a.row.distance_meters - b.row.distance_meters);
  return candidates.slice(0, max).map((c) => c.row);
}

function normalizeResponderRow(raw: Record<string, unknown>, origin: LatLon): RakshakResponderRow {
  const rLat = typeof raw.lat === "number" ? raw.lat : origin.lat;
  const rLon = typeof raw.lon === "number" ? raw.lon : origin.lon;
  const dist =
    typeof raw.distance_meters === "number" && Number.isFinite(raw.distance_meters)
      ? Math.round(raw.distance_meters)
      : Math.round(haversineKm(origin, { lat: rLat, lon: rLon }) * 1000);
  const eta =
    typeof raw.eta_seconds === "number" && Number.isFinite(raw.eta_seconds)
      ? Math.round(raw.eta_seconds)
      : Math.max(15, Math.round(dist / (25_000 / 3600)));
  const langs = Array.isArray(raw.languages) ? raw.languages.map(String) : ["or"];
  return {
    rakshak_id: typeof raw.rakshak_id === "string" ? raw.rakshak_id : "RKS-OD-001",
    district: typeof raw.district === "string" ? raw.district : "Khordha",
    distance_meters: dist,
    eta_seconds: eta,
    languages: langs,
    matched_language: typeof raw.matched_language === "string" ? raw.matched_language : null,
    completed_assists_count:
      typeof raw.completed_assists_count === "number" ? raw.completed_assists_count : undefined,
  };
}

function selectNearestAlsAmbulance(pos: LatLon): string {
  const alsPool = seed.ambulances.filter((a) => a.unit_class === "ALS");
  const first = alsPool[0];
  if (!first) return "OD-108-ALS-007";
  return alsPool.reduce(
    (best, cur) => (haversineKm(pos, cur) < haversineKm(pos, best) ? cur : best),
    first,
  ).unit_id;
}

function selectNearestVeeraUnit(pos: LatLon): { unit_id: string; distanceKm: number } {
  const veeraPool = seed.ambulances.filter((a) => a.unit_class === "VEERA");
  const first = veeraPool[0];
  if (!first) return { unit_id: "OD-VEERA-004", distanceKm: 4.2 };
  const nearest = veeraPool.reduce(
    (best, cur) => (haversineKm(pos, cur) < haversineKm(pos, best) ? cur : best),
    first,
  );
  return { unit_id: nearest.unit_id, distanceKm: haversineKm(pos, nearest) };
}

function buildSeedFallbackGeoJson(): SanjayaGeoJsonCollection {
  const features: SanjayaGeoJsonFeature[] = DEMO_CLIPS.filter((c) => c.is_crash).map((clip, idx) => ({
    type: "Feature",
    id: `seed-nh16-clip-${clip.clip_id.toLowerCase()}`,
    geometry: {
      type: "Point",
      coordinates: [clip.lon, clip.lat],
    },
    properties: {
      clip_id: clip.clip_id,
      chainage_nh: clip.chainage_nh,
      condition: clip.condition,
      scenario: clip.scenario,
      predicted_iss_tier: idx % 2 === 0 ? "CRITICAL_25_PLUS" : "SEVERE_16_24",
      status: "SEED_CORRIDOR_BASELINE",
    },
  }));
  return {
    type: "FeatureCollection",
    features,
    metadata: {
      corridor: "NH-16",
      days: 30,
      generator: "CHAKADOLA client seed baseline",
      compatible_with: ["CoERS Sanjaya", "Odisha RATH"],
      crs: "EPSG:4326",
      source: "seed-fallback",
    },
  };
}

/**
 * Collapsible 3-column hairline CoERS & Odisha DPI Field Dispatch Bar for `/console`,
 * exposing API-06 (`<=1.5 km` Rakshak R-tree mobilization), API-15 (`300m` ATCS green wave +
 * CoERS VEERA hydraulic extrication), and API-16 (CoERS Sanjaya & Odisha RATH GeoJSON sink).
 */
export function CorridorDpiActionsDrawer({
  incidentId = null,
  lat,
  lon,
  entrapped = false,
  ambulanceUnitId = null,
}: CorridorDpiActionsDrawerProps) {
  const live = useLive();
  const [open, setOpen] = useState(true);
  const [provisionedIncidentId, setProvisionedIncidentId] = useState<string | null>(null);

  // Column 1: API-06 Rakshak R-Tree state
  const [preferredLangs, setPreferredLangs] = useState<LangCode[]>(["or", "hi", "en"]);
  const [rakshakStatus, setRakshakStatus] = useState<"idle" | "busy" | "done">("idle");
  const [rakshakResult, setRakshakResult] = useState<RakshakDispatchState | null>(null);
  const [rakshakError, setRakshakError] = useState<string | null>(null);
  const rakshakBusyRef = useRef(false);

  // Column 2: API-15 ATCS 300m Green-Wave & CoERS VEERA state
  const [selectedJunctionId, setSelectedJunctionId] = useState<string | null>(null);
  const [veeraEnabled, setVeeraEnabled] = useState<boolean>(Boolean(entrapped));
  const [atcsStatus, setAtcsStatus] = useState<"idle" | "busy" | "done">("idle");
  const [leases, setLeases] = useState<SignalLeaseItem[]>([]);
  const [atcsError, setAtcsError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const atcsBusyRef = useRef(false);

  // Column 3: API-16 CoERS Sanjaya & Odisha RATH GeoJSON Sink state
  const [geoCollection, setGeoCollection] = useState<SanjayaGeoJsonCollection>(() => buildSeedFallbackGeoJson());
  const [geoSource, setGeoSource] = useState<"probing" | "live" | "seed-fallback">("probing");
  const [downloadStatus, setDownloadStatus] = useState<"idle" | "busy" | "done">("idle");
  const [refreshBusy, setRefreshBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const downloadBusyRef = useRef(false);

  const origin = useMemo<LatLon>(
    () => (isValidCoord(lat, lon) ? { lat: lat!, lon: lon! } : DEFAULT_COORDS),
    [lat, lon],
  );

  useEffect(() => {
    setVeeraEnabled(Boolean(entrapped));
  }, [entrapped]);

  useEffect(() => {
    if (incidentId && UUID_RE.test(incidentId)) {
      setProvisionedIncidentId(null);
      setRakshakError(null);
      setAtcsError(null);
    }
  }, [incidentId]);

  const nearestJunction = useMemo<AtcsRegistryJunction>(() => {
    const first = REGISTERED_ATCS_JUNCTIONS[0]!;
    return REGISTERED_ATCS_JUNCTIONS.reduce(
      (best, cur) => (haversineKm(origin, cur) < haversineKm(origin, best) ? cur : best),
      first,
    );
  }, [origin]);

  // Reset manual junction override when incident coordinates move to a new sector
  useEffect(() => {
    setSelectedJunctionId(null);
  }, [origin.lat, origin.lon]);

  const activeJunction = useMemo<AtcsRegistryJunction>(
    () =>
      REGISTERED_ATCS_JUNCTIONS.find((j) => j.junction_id === selectedJunctionId) ?? nearestJunction,
    [selectedJunctionId, nearestJunction],
  );

  const nearestAlsId = useMemo(() => selectNearestAlsAmbulance(origin), [origin]);
  const effectiveAlsId = useMemo(
    () => (ambulanceUnitId && ambulanceUnitId.trim().length > 0 ? ambulanceUnitId.trim() : nearestAlsId),
    [ambulanceUnitId, nearestAlsId],
  );
  const nearestVeera = useMemo(() => selectNearestVeeraUnit(origin), [origin]);

  // Merge active SSE signal leases from useLive() with local leases so cross-incident leases are badged & conflict-free
  const mergedLeases = useMemo<SignalLeaseItem[]>(() => {
    const byJunction = new Map<string, SignalLeaseItem>();
    for (const item of leases) {
      byJunction.set(item.junction_id, item);
    }
    for (const [key, raw] of Object.entries(live.state.leases)) {
      const jid = typeof raw.junction_id === "string" ? raw.junction_id : key;
      const reg = REGISTERED_ATCS_JUNCTIONS.find((j) => j.junction_id === jid);
      if (!reg) continue;
      const grantedIso = typeof raw.granted_at === "string" ? raw.granted_at : new Date().toISOString();
      const grantedMs = Date.parse(grantedIso) || 0;
      const ttl = typeof raw.ttl_seconds === "number" && Number.isFinite(raw.ttl_seconds) ? raw.ttl_seconds : 45;
      const expMs =
        typeof raw.expires_at === "string" && Number.isFinite(Date.parse(raw.expires_at))
          ? Date.parse(raw.expires_at)
          : grantedMs + ttl * 1000;
      if (expMs <= nowMs) continue;
      const existing = byJunction.get(jid);
      if (existing && existing.granted_ms >= grantedMs) continue;
      byJunction.set(jid, {
        lease_id: typeof raw.lease_id === "string" ? raw.lease_id : key,
        ambulance_id: typeof raw.ambulance_id === "string" ? raw.ambulance_id : effectiveAlsId,
        incident_id: typeof raw.incident_id === "string" ? raw.incident_id : FALLBACK_INCIDENT_UUID,
        junction_id: jid,
        junction_name: typeof raw.junction_name === "string" ? raw.junction_name : reg.name,
        phase_requested: typeof raw.phase_requested === "string" ? raw.phase_requested : "NB_THROUGH_GREEN_EXT",
        granted_at: grantedIso,
        granted_ms: grantedMs || nowMs,
        ttl_seconds: Math.max(1, Math.round((expMs - (grantedMs || nowMs)) / 1000)),
        distance_to_junction_meters:
          typeof raw.distance_to_junction_meters === "number" ? raw.distance_to_junction_meters : 240,
        trigger_veera_extrication: Boolean(raw.trigger_veera_extrication ?? raw.veera_dispatched),
        veera_unit_id: typeof raw.veera_unit_id === "string" ? raw.veera_unit_id : null,
        veera_eta_seconds: typeof raw.veera_eta_seconds === "number" ? raw.veera_eta_seconds : null,
        conflict_monitor_interlock:
          typeof raw.conflict_monitor_interlock === "string"
            ? raw.conflict_monitor_interlock
            : "ATCS_PLC_HARDWARE_ENFORCED_YELLOW_ALL_RED",
        source: "live",
      });
    }
    return [...byJunction.values()].sort((a, b) => b.granted_ms - a.granted_ms).slice(0, 4);
  }, [leases, live.state.leases, nowMs, effectiveAlsId]);

  const activeJunctionIds = useMemo(() => {
    const s = new Set<string>();
    for (const l of mergedLeases) {
      if (l.granted_ms + l.ttl_seconds * 1000 > nowMs) s.add(l.junction_id);
    }
    return s;
  }, [mergedLeases, nowMs]);

  // Standby R-tree preview from deterministic NH-16 seed before live API-06 dispatch
  const standbyRakshaks = useMemo<RakshakResponderRow[]>(() => {
    const within1500 = computeSeedRakshaks(origin, 1500, preferredLangs, 3);
    if (within1500.length >= 3) return within1500;
    return computeSeedRakshaks(origin, 5000, preferredLangs, 3);
  }, [origin, preferredLangs]);

  // Tick 1s clock only while at least one granted ATCS signal lease is still within its TTL window
  const hasLiveLease = useMemo(
    () => mergedLeases.some((l) => l.granted_ms + l.ttl_seconds * 1000 > nowMs),
    [mergedLeases, nowMs],
  );

  useEffect(() => {
    if (!hasLiveLease) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasLiveLease]);

  const loadGeoJson = useCallback(async (signal?: AbortSignal): Promise<SanjayaGeoJsonCollection> => {
    setRefreshBusy(true);
    setGeoError(null);
    try {
      const raw = await apiGet<SanjayaGeoJsonCollection>(
        "/api/v1/export/sanjaya-geojson?corridor=NH-16&days=30",
        signal,
        8000,
      );
      const normalized: SanjayaGeoJsonCollection = {
        type: "FeatureCollection",
        features: Array.isArray(raw?.features) ? (raw.features as SanjayaGeoJsonFeature[]) : [],
        metadata: {
          corridor: raw?.metadata?.corridor ?? "NH-16",
          days: raw?.metadata?.days ?? 30,
          generator: raw?.metadata?.generator ?? "CHAKADOLA agent-orchestrator",
          compatible_with: raw?.metadata?.compatible_with ?? ["CoERS Sanjaya", "Odisha RATH"],
          crs: raw?.metadata?.crs ?? "EPSG:4326",
        },
      };
      setGeoCollection(normalized);
      setGeoSource("live");
      return normalized;
    } catch (err) {
      if (err instanceof ApiError && err.status === 499) {
        return buildSeedFallbackGeoJson();
      }
      const fallback = buildSeedFallbackGeoJson();
      if (err instanceof ApiError && err.unreachable) {
        setGeoCollection(fallback);
        setGeoSource("seed-fallback");
      } else {
        setGeoError(describeError(err));
        setGeoSource((prev) => (prev === "probing" ? "seed-fallback" : prev));
      }
      return fallback;
    } finally {
      setRefreshBusy(false);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    void loadGeoJson(ctrl.signal);
    return () => ctrl.abort();
  }, [loadGeoJson, incidentId]);

  /**
   * Resolves a live backend incident UUID for API-06 / API-15:
   * 1. Uses `incidentId` prop when present and valid.
   * 2. Reuses a previously provisioned UUID in this session.
   * 3. Checks `GET /api/v1/incidents?limit=1` for an existing corridor crash.
   * 4. Provisions a real NH-16 incident via `POST /api/v1/ingest/mobile-sos` (`API-03`) if none exists yet.
   */
  const ensureBackendIncidentId = async (allowCreate: boolean): Promise<string> => {
    if (incidentId && UUID_RE.test(incidentId)) return incidentId;
    if (provisionedIncidentId && UUID_RE.test(provisionedIncidentId)) return provisionedIncidentId;

    const rawList = await apiGet<unknown>("/api/v1/incidents?limit=1", undefined, 5000);
    const first = asArray<{ incident_id?: string }>(rawList, "incidents")[0];
    if (first?.incident_id && UUID_RE.test(first.incident_id)) {
      setProvisionedIncidentId(first.incident_id);
      return first.incident_id;
    }

    if (!allowCreate) return FALLBACK_INCIDENT_UUID;

    const created = await apiPost<{ incident_id?: string }>(
      "/api/v1/ingest/mobile-sos",
      {
        transport_channel: "HTTPS_PWA",
        lat: origin.lat,
        lon: origin.lon,
        peak_g: 8.6,
        tcn_crash_confidence: 0.96,
        cancel_window_15s_elapsed: true,
      },
      true,
      6000,
    );
    if (created?.incident_id && UUID_RE.test(created.incident_id)) {
      setProvisionedIncidentId(created.incident_id);
      return created.incident_id;
    }
    return FALLBACK_INCIDENT_UUID;
  };

  const toggleLanguage = (code: LangCode) => {
    setPreferredLangs((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((c) => c !== code) : prev;
      }
      return [...prev, code];
    });
  };

  const handleDispatchRakshaks = async () => {
    if (rakshakBusyRef.current) return;
    rakshakBusyRef.current = true;
    setRakshakStatus("busy");
    setRakshakError(null);

    try {
      const targetId = await ensureBackendIncidentId(true);
      let usedRadius = 1500;
      let res = await apiPost<{
        incident_id?: string;
        mobilized_count?: number;
        responders?: Array<Record<string, unknown>>;
        zero_login_pwa_url?: string;
      }>(
        `/api/v1/incidents/${encodeURIComponent(targetId)}/rakshak-dispatch`,
        {
          radius_meters: 1500,
          max_responders: 3,
          preferred_languages: preferredLangs,
        },
        false,
        8000,
      );

      let rows = Array.isArray(res?.responders)
        ? res.responders.map((r) => normalizeResponderRow(r, origin))
        : [];

      // Rural highway step-out: if zero active Rakshaks lie inside 1.5 km, step out to 5.0 km
      if (rows.length === 0) {
        usedRadius = 5000;
        res = await apiPost(
          `/api/v1/incidents/${encodeURIComponent(targetId)}/rakshak-dispatch`,
          {
            radius_meters: 5000,
            max_responders: 3,
            preferred_languages: preferredLangs,
          },
          false,
          8000,
        );
        rows = Array.isArray(res?.responders)
          ? res.responders.map((r) => normalizeResponderRow(r, origin))
          : [];
      }

      setRakshakResult({
        incident_id: res?.incident_id ?? targetId,
        mobilized_count: typeof res?.mobilized_count === "number" ? res.mobilized_count : rows.length,
        responders: rows,
        zero_login_pwa_url: res?.zero_login_pwa_url ?? pwaDispatchUrl(targetId, preferredLangs[0] ?? "or"),
        radius_meters: usedRadius,
        source: "live",
      });
      setRakshakStatus("done");
      void loadGeoJson();
      window.setTimeout(() => setRakshakStatus("idle"), 2600);
    } catch (err) {
      if (err instanceof ApiError && err.unreachable) {
        const fallbackRows = standbyRakshaks;
        const maxDist = fallbackRows.reduce((m, r) => Math.max(m, r.distance_meters), 0);
        const synId = incidentId && UUID_RE.test(incidentId) ? incidentId : FALLBACK_INCIDENT_UUID;
        setRakshakResult({
          incident_id: synId,
          mobilized_count: fallbackRows.length,
          responders: fallbackRows,
          zero_login_pwa_url: pwaDispatchUrl(synId, preferredLangs[0] ?? "or"),
          radius_meters: maxDist <= 1500 ? 1500 : 5000,
          source: "seed-fallback",
        });
        setRakshakStatus("done");
        window.setTimeout(() => setRakshakStatus("idle"), 2600);
      } else {
        setRakshakStatus("idle");
        setRakshakError(describeError(err));
      }
    } finally {
      rakshakBusyRef.current = false;
    }
  };

  const handlePreemptCorridor = async () => {
    if (atcsBusyRef.current) return;
    atcsBusyRef.current = true;
    setAtcsStatus("busy");
    setAtcsError(null);

    const existingOnJunction = mergedLeases.find(
      (l) =>
        l.junction_id === activeJunction.junction_id &&
        l.granted_ms + l.ttl_seconds * 1000 > Date.now(),
    );
    if (existingOnJunction && existingOnJunction.ambulance_id !== effectiveAlsId) {
      setNowMs(Date.now());
      setAtcsStatus("done");
      window.setTimeout(() => setAtcsStatus("idle"), 2600);
      atcsBusyRef.current = false;
      return;
    }

    const lookaheadM = Math.min(300, Math.max(60, Math.round(haversineKm(origin, activeJunction) * 1000)));

    try {
      const targetId =
        incidentId && UUID_RE.test(incidentId)
          ? incidentId
          : provisionedIncidentId && UUID_RE.test(provisionedIncidentId)
            ? provisionedIncidentId
            : await ensureBackendIncidentId(false).catch(() => FALLBACK_INCIDENT_UUID);

      const raw = await apiPost<{
        lease_id?: string;
        ambulance_id?: string;
        incident_id?: string;
        junction_id?: string;
        junction_name?: string;
        phase_requested?: string;
        granted_at?: string;
        ttl_seconds?: number;
        distance_to_junction_meters?: number;
        trigger_veera_extrication?: boolean;
        veera_dispatched?: boolean;
        veera_unit_id?: string | null;
        veera_eta_seconds?: number | null;
        conflict_monitor_interlock?: string;
      }>(
        "/api/v1/corridor/preempt",
        {
          ambulance_id: effectiveAlsId,
          incident_id: targetId,
          junction_id: activeJunction.junction_id,
          distance_to_junction_meters: lookaheadM,
          phase_requested: "NB_THROUGH_GREEN_EXT",
          ttl_seconds: 45,
          trigger_veera_extrication: veeraEnabled,
        },
        false,
        8000,
      );

      const grantedIso = raw?.granted_at ?? new Date().toISOString();
      const grantedMs = Date.parse(grantedIso) || Date.now();
      const defaultVeeraEta = Math.max(45, Math.round((nearestVeera.distanceKm / 55) * 3600));
      const veeraTriggered =
        typeof raw?.trigger_veera_extrication === "boolean"
          ? raw.trigger_veera_extrication
          : Boolean(raw?.veera_dispatched ?? veeraEnabled);

      const leaseItem: SignalLeaseItem = {
        lease_id: raw?.lease_id ?? `lease-${Date.now()}`,
        ambulance_id: raw?.ambulance_id ?? effectiveAlsId,
        incident_id: raw?.incident_id ?? targetId,
        junction_id: raw?.junction_id ?? activeJunction.junction_id,
        junction_name: raw?.junction_name ?? activeJunction.name,
        phase_requested: raw?.phase_requested ?? "NB_THROUGH_GREEN_EXT",
        granted_at: grantedIso,
        granted_ms: grantedMs,
        ttl_seconds: typeof raw?.ttl_seconds === "number" ? raw.ttl_seconds : 45,
        distance_to_junction_meters:
          typeof raw?.distance_to_junction_meters === "number"
            ? raw.distance_to_junction_meters
            : lookaheadM,
        trigger_veera_extrication: veeraTriggered,
        veera_unit_id:
          typeof raw?.veera_unit_id === "string"
            ? raw.veera_unit_id
            : veeraTriggered
              ? nearestVeera.unit_id
              : null,
        veera_eta_seconds:
          typeof raw?.veera_eta_seconds === "number"
            ? raw.veera_eta_seconds
            : veeraTriggered
              ? defaultVeeraEta
              : null,
        conflict_monitor_interlock:
          raw?.conflict_monitor_interlock ?? "ATCS_PLC_HARDWARE_ENFORCED_YELLOW_ALL_RED",
        source: "live",
      };

      setNowMs(Date.now());
      setLeases((prev) => [
        leaseItem,
        ...prev.filter((item) => item.junction_id !== leaseItem.junction_id),
      ].slice(0, 3));
      setAtcsStatus("done");
      window.setTimeout(() => setAtcsStatus("idle"), 2600);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setNowMs(Date.now());
        setAtcsStatus("done");
        window.setTimeout(() => setAtcsStatus("idle"), 2600);
      } else if (err instanceof ApiError && err.unreachable) {
        const now = Date.now();
        const defaultVeeraEta = Math.max(45, Math.round((nearestVeera.distanceKm / 55) * 3600));
        const fallbackLease: SignalLeaseItem = {
          lease_id: `seed-lease-${now}`,
          ambulance_id: effectiveAlsId,
          incident_id: incidentId && UUID_RE.test(incidentId) ? incidentId : FALLBACK_INCIDENT_UUID,
          junction_id: activeJunction.junction_id,
          junction_name: activeJunction.name,
          phase_requested: "NB_THROUGH_GREEN_EXT",
          granted_at: new Date(now).toISOString(),
          granted_ms: now,
          ttl_seconds: 45,
          distance_to_junction_meters: lookaheadM,
          trigger_veera_extrication: veeraEnabled,
          veera_unit_id: veeraEnabled ? nearestVeera.unit_id : null,
          veera_eta_seconds: veeraEnabled ? defaultVeeraEta : null,
          conflict_monitor_interlock: "ATCS_PLC_HARDWARE_ENFORCED_YELLOW_ALL_RED",
          source: "seed-fallback",
        };
        setNowMs(now);
        setLeases((prev) => [
          fallbackLease,
          ...prev.filter((item) => item.junction_id !== fallbackLease.junction_id),
        ].slice(0, 3));
        setAtcsStatus("done");
        window.setTimeout(() => setAtcsStatus("idle"), 2600);
      } else {
        setAtcsStatus("idle");
        setAtcsError(describeError(err));
      }
    } finally {
      atcsBusyRef.current = false;
    }
  };

  const handleDownloadGeoJson = async () => {
    if (downloadBusyRef.current) return;
    downloadBusyRef.current = true;
    setDownloadStatus("busy");
    setGeoError(null);

    try {
      const fresh = await loadGeoJson();
      const payload = JSON.stringify(fresh, null, 2);
      const blob = new Blob([payload], { type: "application/geo+json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "chakadola-nh16-sanjaya-rath.geojson";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      setDownloadStatus("done");
      window.setTimeout(() => setDownloadStatus("idle"), 2600);
    } catch (err) {
      setDownloadStatus("idle");
      setGeoError(describeError(err));
    } finally {
      downloadBusyRef.current = false;
    }
  };

  const displayedRakshaks = rakshakResult ? rakshakResult.responders : standbyRakshaks;
  const effectiveIncidentId = incidentId ?? provisionedIncidentId ?? rakshakResult?.incident_id ?? null;
  const featureCount = geoCollection.features.length;

  const previewJsonText = useMemo(() => {
    const sample: SanjayaGeoJsonCollection = {
      type: "FeatureCollection",
      features: geoCollection.features.slice(0, 3),
      metadata: geoCollection.metadata,
    };
    return JSON.stringify(sample, null, 2);
  }, [geoCollection]);

  const rakshakBtnLabel =
    rakshakStatus === "busy"
      ? RAKSHAK_BTN_LABELS[1]
      : rakshakStatus === "done"
        ? RAKSHAK_BTN_LABELS[2]
        : RAKSHAK_BTN_LABELS[0];

  const atcsBtnLabel =
    atcsStatus === "busy"
      ? ATCS_BTN_LABELS[1]
      : atcsStatus === "done"
        ? ATCS_BTN_LABELS[2]
        : ATCS_BTN_LABELS[0];

  const downloadBtnLabel =
    downloadStatus === "busy"
      ? DOWNLOAD_BTN_LABELS[1]
      : downloadStatus === "done"
        ? DOWNLOAD_BTN_LABELS[2]
        : DOWNLOAD_BTN_LABELS[0];

  const anyLiveConfirmed =
    rakshakResult?.source === "live" ||
    mergedLeases.some((l) => l.source === "live") ||
    geoSource === "live";

  const latestVeeraLease = mergedLeases.find((l) => l.trigger_veera_extrication) ?? null;
  const activeVeeraId = latestVeeraLease?.veera_unit_id ?? nearestVeera.unit_id;
  const activeVeeraEta = latestVeeraLease?.veera_eta_seconds ?? null;

  return (
    <section
      data-testid="corridor-dpi-actions"
      aria-labelledby="corridor-dpi-heading"
      className="my-6 border-y border-border-subtle bg-surface"
    >
      {/* Top hairline disclosure bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`inline-block size-1.5 shrink-0 rounded-full ${
                anyLiveConfirmed ? "bg-sealed" : "bg-ink-muted"
              }`}
            />
            <h2
              id="corridor-dpi-heading"
              className="text-[15px] leading-5 font-[540] tracking-[-0.01em] text-ink"
            >
              CoERS &amp; Odisha DPI field dispatch
            </h2>
          </span>

          <span className="font-mono tabular text-xs text-ink-muted">
            {effectiveIncidentId
              ? `inc · ${shortHash(effectiveIncidentId, 6, 4)}`
              : `sector · ${origin.lat.toFixed(4)}°N, ${origin.lon.toFixed(4)}°E`}
            {" · "}
            {rakshakResult
              ? `${rakshakResult.mobilized_count} Rakshaks alerted`
              : `${standbyRakshaks.length} Rakshaks in ring`}
            {" · "}
            {activeJunctionIds.size > 0 ? `${activeJunctionIds.size} ATCS active` : "300m ATCS"}
            {" · "}
            {`${featureCount} GeoJSON ${featureCount === 1 ? "feature" : "features"}`}
          </span>
        </div>

        <button
          type="button"
          data-testid="toggle-corridor-dpi-drawer"
          aria-expanded={open}
          aria-controls="corridor-dpi-grid-panel"
          onClick={() => setOpen((prev) => !prev)}
          className="press inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3 text-xs font-medium text-ink-2 outline-none hover:bg-surface-subtle hover:text-ink-black focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8"
        >
          <span>{open ? "Collapse dispatch bar" : "Expand dispatch bar"}</span>
          <ChevronDown
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className={`text-ink-icon transition-transform duration-200 ease-out motion-reduce:transition-none ${
              open ? "rotate-180" : "rotate-0"
            }`}
          />
        </button>
      </div>

      {/* Smooth GPU/grid compression & extension (0fr <-> 1fr, min-h-0) */}
      <div
        id="corridor-dpi-grid-panel"
        aria-hidden={!open}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-clip">
          <div className="grid grid-cols-1 divide-y divide-border-subtle border-t border-border-subtle lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {/* Column 1: API-06 <=1.5 km Rakshak R-Tree Mobilization */}
            <div className="flex min-w-0 flex-col justify-between gap-3 p-4 sm:p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Users size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                    <h3 className="truncate text-[14px] leading-5 font-[540] text-ink">
                      Rakshak R-tree mobilization
                    </h3>
                  </div>
                  <span className="shrink-0 font-mono tabular text-[11px] text-ink-muted">
                    {rakshakResult ? `API-06 · ≤${(rakshakResult.radius_meters / 1000).toFixed(1)} km` : "API-06 · ≤1.5 km"}
                  </span>
                </div>

                {/* Preferred vernacular triage language chips */}
                <div
                  role="group"
                  aria-label="Preferred Rakshak responder languages"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const selected = preferredLangs.includes(opt.code);
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleLanguage(opt.code)}
                        className={`press inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-pill px-2.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-7 ${
                          selected
                            ? "bg-action text-on-action"
                            : "bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span>{opt.nativeLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Nearest 3 certified Odisha Rakshaks ledger */}
                <ul
                  aria-label="Nearest certified Odisha Rakshaks"
                  className="divide-y divide-border-subtle border-y border-border-subtle text-xs"
                >
                  {displayedRakshaks.length === 0 ? (
                    <li className="py-2.5 text-ink-muted">
                      No active Rakshak responders within search ring
                    </li>
                  ) : (
                    displayedRakshaks.map((r) => (
                      <li key={r.rakshak_id} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className={`inline-block size-1.5 shrink-0 rounded-full ${
                                rakshakResult ? "bg-p3" : "bg-ink-muted"
                              }`}
                            />
                            <span className="font-mono tabular font-medium text-ink">{r.rakshak_id}</span>
                            <span className="truncate text-ink-muted">· {r.district}</span>
                          </div>
                          <p className="mt-0.5 truncate text-[11.5px] text-ink-2">
                            {formatLanguageList(r.languages)}
                          </p>
                        </div>

                        <div className="shrink-0 text-right font-mono tabular">
                          <span className="block font-medium text-ink">
                            {formatDistanceMeters(r.distance_meters)}
                          </span>
                          <span className="block text-[11px] text-ink-muted">
                            ETA {formatEtaCompact(r.eta_seconds)}
                          </span>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="space-y-2 pt-1">
                <ActionPill
                  tone="sky"
                  size="sm"
                  data-testid="dpi-dispatch-rakshaks"
                  className="w-full"
                  onClick={() => void handleDispatchRakshaks()}
                  busy={rakshakStatus === "busy"}
                  activeLabel={rakshakBtnLabel}
                  reserveLabels={RAKSHAK_BTN_LABELS}
                  icon={<Users size={16} strokeWidth={1.5} aria-hidden="true" />}
                />
                {rakshakResult ? (
                  <p className="flex items-center justify-between gap-2 font-mono tabular text-[11px] text-ink-muted">
                    <a
                      href={rakshakResult.zero_login_pwa_url}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 truncate text-link underline decoration-dotted underline-offset-2 hover:text-ink-black"
                    >
                      Zero-login PWA: {rakshakResult.zero_login_pwa_url.replace(/^https?:\/\//, "")}
                    </a>
                    <span className="shrink-0 text-p3">
                      {rakshakResult.source === "live" ? "Live R-tree" : "Seed fallback"}
                    </span>
                  </p>
                ) : (
                  <p className="truncate font-mono tabular text-[11px] text-ink-muted">
                    Standby R-tree preview · zero bystander PII stored
                  </p>
                )}
                {rakshakError ? (
                  <p role="alert" className="truncate text-xs text-p1">
                    {rakshakError}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Column 2: API-15 300m ATCS Green-Wave + CoERS VEERA Hydraulic Extrication */}
            <div className="flex min-w-0 flex-col justify-between gap-3 p-4 sm:p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Radio size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                    <h3 className="truncate text-[14px] leading-5 font-[540] text-ink">
                      300m ATCS wave &amp; VEERA extrication
                    </h3>
                  </div>
                  <span className="shrink-0 font-mono tabular text-[11px] text-ink-muted">
                    API-15 · PLC R-09
                  </span>
                </div>

                {/* Junction picker + VEERA hydraulic extrication toggle */}
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="dpi-atcs-junction" className="sr-only">
                    Select NH-16 ATCS corridor junction
                  </label>
                  <select
                    id="dpi-atcs-junction"
                    data-testid="dpi-atcs-junction-select"
                    value={activeJunction.junction_id}
                    onChange={(e) => setSelectedJunctionId(e.target.value)}
                    className="min-h-[44px] min-w-0 flex-1 cursor-pointer rounded-pill border border-hairline bg-surface-subtle px-3 text-[16px] font-medium text-ink outline-none transition-colors duration-150 hover:bg-chip focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8 sm:text-sm"
                  >
                    {REGISTERED_ATCS_JUNCTIONS.map((j) => (
                      <option key={j.junction_id} value={j.junction_id}>
                        {activeJunctionIds.has(j.junction_id) ? `${j.name} · active` : j.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    data-testid="dpi-toggle-veera"
                    aria-pressed={veeraEnabled}
                    onClick={() => setVeeraEnabled((prev) => !prev)}
                    className={`press inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-pill border px-2.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8 ${
                      veeraEnabled
                        ? "border-transparent bg-action text-on-action"
                        : "border-hairline bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
                    }`}
                  >
                    <Wrench size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>{veeraEnabled ? "VEERA armed" : "VEERA standby"}</span>
                  </button>
                </div>

                {/* Granted signal leases + CoERS VEERA extrication status ledger */}
                <div className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
                  {mergedLeases.length === 0 ? (
                    <div className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{activeJunction.name}</p>
                        <p className="mt-0.5 truncate font-mono tabular text-[11px] text-ink-muted">
                          {effectiveAlsId} · ≤300 m lookahead · 45s bounded green
                        </p>
                      </div>
                      <span className="shrink-0 font-mono tabular text-[11px] text-ink-muted">
                        Ready
                      </span>
                    </div>
                  ) : (
                    mergedLeases.map((lease) => {
                      const remSec = Math.max(
                        0,
                        Math.ceil((lease.granted_ms + lease.ttl_seconds * 1000 - nowMs) / 1000),
                      );
                      const active = remSec > 0;
                      const sharedByOther = active && lease.ambulance_id !== effectiveAlsId;
                      return (
                        <div key={lease.lease_id} className="flex items-center justify-between gap-2 py-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className={`inline-block size-1.5 shrink-0 rounded-full ${
                                  active ? "bg-p3" : "bg-ink-muted"
                                }`}
                              />
                              <span className="truncate font-medium text-ink">{lease.junction_name}</span>
                            </div>
                            <p className="mt-0.5 truncate font-mono tabular text-[11px] text-ink-muted">
                              {lease.ambulance_id}
                              {sharedByOther ? " (shared lease)" : ""} ·{" "}
                              {lease.phase_requested.replace(/_/g, " ").toLowerCase()}
                            </p>
                          </div>

                          <div className="shrink-0 text-right font-mono tabular">
                            <span className={`block font-medium ${active ? "text-p3" : "text-ink-muted"}`}>
                              {active ? `TTL ${remSec}s` : `Expired (${lease.ttl_seconds}s)`}
                            </span>
                            <span className="block text-[11px] text-ink-muted">
                              {Math.round(lease.distance_to_junction_meters)} m
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* CoERS VEERA hydraulic extrication row */}
                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Wrench size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                      <span className="truncate font-medium text-ink-2">
                        CoERS VEERA ({activeVeeraId})
                      </span>
                    </span>
                    <span
                      className={`shrink-0 font-mono tabular text-[11.5px] font-medium ${
                        latestVeeraLease
                          ? "text-p2"
                          : veeraEnabled
                            ? "text-ink"
                            : "text-ink-muted"
                      }`}
                    >
                      {latestVeeraLease
                        ? activeVeeraEta !== null
                          ? `Dispatched · ETA ${formatEtaCompact(activeVeeraEta)}`
                          : "Extrication dispatched"
                        : veeraEnabled
                          ? `Armed · ${nearestVeera.distanceKm.toFixed(1)} km`
                          : `Standby · ${nearestVeera.distanceKm.toFixed(1)} km`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <ActionPill
                  tone="chip"
                  size="sm"
                  data-testid="dpi-preempt-atcs"
                  className="w-full"
                  onClick={() => void handlePreemptCorridor()}
                  busy={atcsStatus === "busy"}
                  activeLabel={atcsBtnLabel}
                  reserveLabels={ATCS_BTN_LABELS}
                  icon={<Radio size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
                />
                <p className="flex items-center justify-between gap-2 font-mono tabular text-[11px] text-ink-muted">
                  <span className="truncate">PLC conflict-monitor yellow/all-red guard</span>
                  {mergedLeases[0] ? (
                    <span className="shrink-0 text-p3">
                      {mergedLeases[0].source === "live" ? "Live ATCS" : "Seed fallback"}
                    </span>
                  ) : null}
                </p>
                {atcsError ? (
                  <p role="alert" className="truncate text-xs text-p1">
                    {atcsError}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Column 3: API-16 CoERS Sanjaya & Odisha RATH GeoJSON Sink */}
            <div className="flex min-w-0 flex-col justify-between gap-3 p-4 sm:p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Layers size={16} strokeWidth={1.5} className="shrink-0 text-ink-icon" aria-hidden="true" />
                    <h3 className="truncate text-[14px] leading-5 font-[540] text-ink">
                      Sanjaya &amp; RATH GeoJSON sink
                    </h3>
                  </div>
                  <span className="shrink-0 font-mono tabular text-[11px] text-ink-muted">
                    API-16 · EPSG:4326
                  </span>
                </div>

                {/* Inline feature count + CRS & sink compatibility row */}
                <div className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="text-ink-2">Exportable MOI features (30d)</span>
                    <span
                      data-testid="dpi-sanjaya-feature-count"
                      className="font-mono tabular text-sm font-medium text-ink"
                    >
                      {featureCount} {featureCount === 1 ? "feature" : "features"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 py-2">
                    <span className="truncate text-ink-muted">
                      {geoCollection.metadata?.compatible_with?.join(" · ") ?? "CoERS Sanjaya · Odisha RATH"}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular text-[11px] text-ink-2">
                      {geoSource === "live" ? (
                        <Check size={16} strokeWidth={1.5} className="text-p3" aria-hidden="true" />
                      ) : null}
                      <span>
                        {geoSource === "live"
                          ? "Live RFC 7946"
                          : geoSource === "probing"
                            ? "Syncing…"
                            : "Seed RFC 7946"}
                      </span>
                    </span>
                  </div>

                  {geoCollection.features[0] ? (
                    <div className="flex items-center justify-between gap-2 py-2">
                      <span className="truncate text-ink-2">
                        {String(
                          geoCollection.features[0].properties.chainage_nh ??
                            "NH-16 corridor point",
                        )}
                      </span>
                      <span className="shrink-0 font-mono tabular text-[11px] text-ink-muted">
                        {String(geoCollection.features[0].properties.predicted_iss_tier ?? "MOI")
                          .replace(/_/g, " ")
                          .toLowerCase()}
                      </span>
                    </div>
                  ) : (
                    <div className="py-2 text-ink-muted">
                      Empty NH-16 FeatureCollection ready for Sanjaya ingestion
                    </div>
                  )}
                </div>

                {/* Collapsible inline GeoJSON preview (0fr <-> 1fr, min-h-0) */}
                <div
                  id="dpi-sanjaya-preview-panel"
                  aria-hidden={!previewOpen}
                  inert={!previewOpen}
                  className={`grid transition-[grid-template-rows,opacity] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    previewOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="min-h-0 overflow-clip">
                    <pre
                      data-testid="dpi-sanjaya-geojson-preview"
                      tabIndex={previewOpen ? 0 : -1}
                      className="max-h-36 overflow-x-auto overflow-y-auto overscroll-contain border-b border-border-subtle bg-surface-subtle p-2.5 font-mono tabular text-[11px] leading-relaxed text-ink-2"
                    >
                      {previewJsonText}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <ActionPill
                    tone="ghost"
                    size="sm"
                    data-testid="dpi-download-sanjaya"
                    className="min-w-0 flex-1"
                    onClick={() => void handleDownloadGeoJson()}
                    busy={downloadStatus === "busy"}
                    activeLabel={downloadBtnLabel}
                    reserveLabels={DOWNLOAD_BTN_LABELS}
                    icon={<Download size={16} strokeWidth={1.5} className="text-ink-icon" aria-hidden="true" />}
                  />

                  <button
                    type="button"
                    data-testid="dpi-preview-sanjaya"
                    aria-expanded={previewOpen}
                    aria-controls="dpi-sanjaya-preview-panel"
                    onClick={() => setPreviewOpen((prev) => !prev)}
                    className={`press inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8 ${
                      previewOpen
                        ? "border-transparent bg-action text-on-action"
                        : "border-hairline bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
                    }`}
                  >
                    <ScanEye size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>{previewOpen ? "Hide" : "Preview"}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="dpi-refresh-sanjaya"
                    aria-label="Refresh Sanjaya and RATH GeoJSON feed"
                    disabled={refreshBusy}
                    onClick={() => void loadGeoJson()}
                    className="press inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-pill border border-hairline bg-surface text-ink-icon outline-none hover:bg-surface-subtle hover:text-ink-black disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:min-w-0 sm:size-8"
                  >
                    <RefreshCw
                      size={16}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className={refreshBusy ? "spin" : ""}
                    />
                  </button>
                </div>

                <p className="truncate font-mono tabular text-[11px] text-ink-muted">
                  GET /api/v1/export/sanjaya-geojson?corridor=NH-16&amp;days=30
                </p>
                {geoError ? (
                  <p role="alert" className="truncate text-xs text-p1">
                    {geoError}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
