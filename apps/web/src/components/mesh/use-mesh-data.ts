"use client";
import { useMemo } from "react";
import type { AmbulanceUnit, CrashIncident, RakshakResponder } from "@chakadola/shared-schemas";
import { useApi } from "@/hooks/use-api";
import { asArray } from "@/lib/api";
import { readLatLon } from "@/lib/geo";
import type { LiveIncident } from "@/lib/live-state";
import type { MapLine, MapPoint } from "@/lib/map-features";
import { useLive } from "@/components/live/LiveProvider";

const CLOSED = new Set(["CLOSED", "CANCELLED_FALSE_ALARM"]);

/** Merges gateway REST snapshots with live SSE state into map layers. */
export function useMeshData() {
  const live = useLive();
  const incidentsApi = useApi<unknown>("/api/v1/incidents", 15000);
  const ambulancesApi = useApi<unknown>("/api/v1/ambulances", 10000);
  const rakshaksApi = useApi<unknown>("/api/v1/rakshaks", 30000);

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

  const ambulances = useMemo<MapPoint[]>(() => {
    const byId = new Map<string, MapPoint>();
    for (const a of asArray<AmbulanceUnit>(ambulancesApi.data, "ambulances")) {
      if (a?.unit_id) byId.set(a.unit_id, { id: a.unit_id, lat: a.lat, lon: a.lon, label: a.unit_id, detail: `${a.unit_class} · ${a.status.replace(/_/g, " ").toLowerCase()}` });
    }
    for (const [id, p] of Object.entries(live.state.ambulances)) {
      const ll = readLatLon(p);
      if (ll) byId.set(id, { id, ...ll, label: id, detail: "live AIS-140 position" });
    }
    return [...byId.values()];
  }, [ambulancesApi.data, live.state.ambulances]);

  const rakshaks = useMemo<MapPoint[]>(
    () =>
      asArray<RakshakResponder>(rakshaksApi.data, "rakshaks")
        .filter((r) => typeof r?.lat === "number" && typeof r?.lon === "number")
        .map((r) => ({ id: r.rakshak_id, lat: r.lat!, lon: r.lon!, label: r.rakshak_id, detail: `${r.active_status.toLowerCase()} · ${r.languages.join("/")}` })),
    [rakshaksApi.data],
  );

  const leases = useMemo<MapPoint[]>(
    () =>
      Object.entries(live.state.leases).flatMap(([id, l]) => {
        const ll = readLatLon(l) ?? readLatLon(l.junction as Record<string, unknown> | undefined);
        return ll ? [{ id, ...ll, label: `ATCS lease ${String(l.junction_id ?? id)}`, detail: `TTL ${String(l.ttl_seconds ?? "?")} s · ${String(l.phase_requested ?? "")}` }] : [];
      }),
    [live.state.leases],
  );

  const routes = useMemo<MapLine[]>(
    () => Object.values(live.state.routes).map((r) => ({ id: r.incident_id, points: r.polyline, label: `Route ${r.incident_id}` })),
    [live.state.routes],
  );

  const offline = incidentsApi.status === "error" && ambulancesApi.status === "error";
  return { live, incidents, ambulances, rakshaks, leases, routes, offline };
}
