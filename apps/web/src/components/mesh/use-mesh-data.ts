"use client";
import seed from "@seed/odisha_nh16.json";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AmbulanceUnit,
  BloodStockSnapshot,
  CrashIncident,
  PMRahatPreAuthCase,
  RakshakResponder,
} from "@chakadola/shared-schemas";
import { useLive } from "@/components/live/LiveProvider";
import { useApi } from "@/hooks/use-api";
import { apiPost, asArray } from "@/lib/api";
import { readLatLon } from "@/lib/geo";
import type { LiveIncident } from "@/lib/live-state";
import type { MapLine, MapPoint } from "@/lib/map-features";
import { ATCS_JUNCTIONS } from "./corridor-geometry";

const CLOSED = new Set(["CLOSED", "CANCELLED_FALSE_ALARM"]);

export interface BloodUnits {
  facility_id: string;
  o_neg_prbc_units: number;
  a_pos_prbc: number;
  b_pos_prbc: number;
  ffp_units: number;
  source: "seed" | "live";
}

export interface IncidentListMeta {
  merkle_root_hash?: string;
  latest_triage_node?: string | null;
  selected_optimal_hfr?: string | null;
  pm_rahat_case_status?: string | null;
}

const SEED_BLOOD: Readonly<Record<string, BloodUnits>> = Object.fromEntries(
  seed.blood_stock.map((b) => [
    b.facility_id,
    {
      facility_id: b.facility_id,
      o_neg_prbc_units: b.o_neg_prbc_units,
      a_pos_prbc: b.a_pos_prbc,
      b_pos_prbc: b.b_pos_prbc,
      ffp_units: b.ffp_units,
      source: "seed" as const,
    },
  ]),
);

function parseLeaseExpiryMs(lease: Record<string, unknown>): number | null {
  if (typeof lease.expires_at === "string") {
    const exp = Date.parse(lease.expires_at);
    if (Number.isFinite(exp)) return exp;
  }
  if (typeof lease.granted_at === "string") {
    const granted = Date.parse(lease.granted_at);
    const ttl = typeof lease.ttl_seconds === "number" && Number.isFinite(lease.ttl_seconds) ? lease.ttl_seconds : 45;
    if (Number.isFinite(granted)) return granted + ttl * 1000;
  }
  return null;
}

/** Merges gateway REST snapshots with live SSE state into NH-16 tactical mesh layers & KPI telemetry. */
export function useMeshData() {
  const live = useLive();
  const incidentsApi = useApi<unknown>("/api/v1/incidents", 12000);
  const ambulancesApi = useApi<unknown>("/api/v1/ambulances", 10000);
  const rakshaksApi = useApi<unknown>("/api/v1/rakshaks", 30000);
  const casesApi = useApi<unknown>("/api/v1/pm-rahat/cases", 15000);
  const [liveBlood, setLiveBlood] = useState<Record<string, BloodUnits> | null>(null);
  const [leaseTickMs, setLeaseTickMs] = useState<number>(() => Date.now());

  const hasStoredLeases = Object.keys(live.state.leases).length > 0;

  useEffect(() => {
    if (!hasStoredLeases) return;
    setLeaseTickMs(Date.now());
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setLeaseTickMs(Date.now());
    }, 2000);
    return () => window.clearInterval(timer);
  }, [hasStoredLeases]);

  const pmRahatEventCount = useMemo(
    () => live.state.events.filter((e) => e.type === "pmrahat.case_updated").length,
    [live.state.events],
  );

  useEffect(() => {
    if (pmRahatEventCount > 0) void casesApi.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pmRahatEventCount]);

  const fetchLiveBlood = useCallback(async () => {
    try {
      const res = await apiPost<{ facilities?: BloodStockSnapshot[] }>("/api/v1/uhi/blood-stock/search", {
        lat: 20.2314,
        lon: 85.7751,
        radius_km: 85,
        blood_groups: ["O_NEG"],
        component: "PRBC",
        min_units: 0,
      });
      if (Array.isArray(res?.facilities) && res.facilities.length > 0) {
        const next: Record<string, BloodUnits> = {};
        for (const f of res.facilities) {
          if (!f?.facility_id) continue;
          next[f.facility_id] = {
            facility_id: f.facility_id,
            o_neg_prbc_units: f.o_neg_prbc_units ?? 0,
            a_pos_prbc: f.a_pos_prbc ?? 0,
            b_pos_prbc: f.b_pos_prbc ?? 0,
            ffp_units: f.ffp_units ?? 0,
            source: "live",
          };
        }
        if (Object.keys(next).length > 0) setLiveBlood(next);
      }
    } catch {
      // Gateway or router unreachable: retain deterministic seed e-RaktKosh snapshot.
    }
  }, []);

  useEffect(() => {
    void fetchLiveBlood();
  }, [fetchLiveBlood]);

  const incidentMetaById = useMemo<Record<string, IncidentListMeta>>(() => {
    const out: Record<string, IncidentListMeta> = {};
    for (const raw of asArray<CrashIncident & IncidentListMeta>(incidentsApi.data, "incidents")) {
      if (!raw?.incident_id) continue;
      out[raw.incident_id] = {
        merkle_root_hash: raw.merkle_root_hash,
        latest_triage_node: raw.latest_triage_node ?? null,
        selected_optimal_hfr: raw.selected_optimal_hfr ?? null,
        pm_rahat_case_status: raw.pm_rahat_case_status ?? null,
      };
    }
    return out;
  }, [incidentsApi.data]);

  const incidents = useMemo<LiveIncident[]>(() => {
    const byId = new Map<string, LiveIncident>();
    for (const i of asArray<CrashIncident>(incidentsApi.data, "incidents")) {
      if (!i?.incident_id || CLOSED.has(i.status)) continue;
      const ts = Date.parse(i.detected_at_utc) || 0;
      byId.set(i.incident_id, {
        incident_id: i.incident_id,
        position: readLatLon(i as unknown as Record<string, unknown>),
        status: i.status,
        chainage_nh: i.chainage_nh,
        trigger_sources: i.trigger_sources ?? [],
        predicted_iss_tier: i.predicted_iss_tier,
        moi: (i.moi_vector as Record<string, unknown> | undefined) ?? null,
        first_ts_ms: ts,
        last_ts_ms: ts,
      });
    }
    for (const i of live.active) byId.set(i.incident_id, { ...byId.get(i.incident_id), ...i });
    return [...byId.values()].sort((a, b) => b.last_ts_ms - a.last_ts_ms);
  }, [incidentsApi.data, live.active]);

  const ambulanceUnits = useMemo<AmbulanceUnit[]>(
    () => asArray<AmbulanceUnit>(ambulancesApi.data, "ambulances").filter((a) => Boolean(a?.unit_id)),
    [ambulancesApi.data],
  );

  const ambulances = useMemo<MapPoint[]>(() => {
    const byId = new Map<string, MapPoint>();
    for (const a of ambulanceUnits) {
      byId.set(a.unit_id, {
        id: a.unit_id,
        lat: a.lat,
        lon: a.lon,
        label: a.unit_id,
        detail: `${a.unit_class} · ${a.status.replace(/_/g, " ").toLowerCase()}`,
      });
    }
    for (const [id, p] of Object.entries(live.state.ambulances)) {
      const ll = readLatLon(p);
      if (ll) byId.set(id, { id, ...ll, label: id, detail: "live AIS-140 position" });
    }
    return [...byId.values()];
  }, [ambulanceUnits, live.state.ambulances]);

  const rakshakList = useMemo<RakshakResponder[]>(
    () => asArray<RakshakResponder>(rakshaksApi.data, "rakshaks"),
    [rakshaksApi.data],
  );

  const rakshaks = useMemo<MapPoint[]>(
    () =>
      rakshakList
        .filter((r) => typeof r?.lat === "number" && typeof r?.lon === "number")
        .map((r) => ({
          id: r.rakshak_id,
          lat: r.lat!,
          lon: r.lon!,
          label: r.rakshak_id,
          detail: `${r.active_status.toLowerCase()} · ${r.languages.join("/")}`,
        })),
    [rakshakList],
  );

  const leases = useMemo<MapPoint[]>(
    () =>
      Object.entries(live.state.leases).flatMap(([id, l]) => {
        const expMs = parseLeaseExpiryMs(l);
        if (expMs !== null && expMs <= leaseTickMs) return [];

        const jid = typeof l.junction_id === "string" ? l.junction_id : id;
        const known = ATCS_JUNCTIONS[jid];
        const ll =
          readLatLon(l) ??
          readLatLon(l.junction as Record<string, unknown> | undefined) ??
          (known ? { lat: known.lat, lon: known.lon } : null);
        if (!ll) return [];

        const remainingSec =
          expMs !== null
            ? Math.max(1, Math.round((expMs - leaseTickMs) / 1000))
            : Number(l.ttl_seconds ?? 45);
        return [
          {
            id,
            ...ll,
            label: known ? `ATCS ${known.name}` : `ATCS lease ${jid}`,
            detail: `300m green wave · TTL ${remainingSec}s · ${String(l.phase_requested ?? "green extension")}`,
          },
        ];
      }),
    [live.state.leases, leaseTickMs],
  );

  const routes = useMemo<MapLine[]>(
    () => Object.values(live.state.routes).map((r) => ({ id: r.incident_id, points: r.polyline, label: `Route ${r.incident_id}` })),
    [live.state.routes],
  );

  const bloodByFacility = useMemo<Record<string, BloodUnits>>(
    () => ({ ...SEED_BLOOD, ...(liveBlood ?? {}) }),
    [liveBlood],
  );

  const bloodStats = useMemo(() => {
    let totalONeg = 0;
    let khordhaONeg = 0;
    let cuttackONeg = 0;
    let shockReadyCentres = 0;
    for (const h of live.hospitals) {
      const u = bloodByFacility[h.hfr_id]?.o_neg_prbc_units ?? 0;
      totalONeg += u;
      if (h.district.toLowerCase() === "cuttack") cuttackONeg += u;
      else khordhaONeg += u;
      if (u >= 2) shockReadyCentres += 1;
    }
    return {
      totalONeg,
      khordhaONeg,
      cuttackONeg,
      shockReadyCentres,
      source: liveBlood ? ("live" as const) : ("seed" as const),
    };
  }, [live.hospitals, bloodByFacility, liveBlood]);

  const pmRahatCases = useMemo<PMRahatPreAuthCase[]>(
    () => asArray<PMRahatPreAuthCase>(casesApi.data, "cases").filter((c) => Boolean(c?.case_id)),
    [casesApi.data],
  );

  const reloadAll = useCallback(() => {
    void incidentsApi.reload();
    void ambulancesApi.reload();
    void casesApi.reload();
    live.refreshHospitals();
    void fetchLiveBlood();
  }, [incidentsApi, ambulancesApi, casesApi, live, fetchLiveBlood]);

  const offline = incidentsApi.status === "error" && ambulancesApi.status === "error";

  return {
    live,
    incidents,
    incidentMetaById,
    ambulances,
    ambulanceUnits,
    rakshaks,
    rakshakList,
    leases,
    routes,
    bloodByFacility,
    bloodStats,
    pmRahatCases,
    offline,
    reloadAll,
  };
}
