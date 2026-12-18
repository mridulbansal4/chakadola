"use client";
import { createContext, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import type { SseEnvelope } from "@chakadola/shared-schemas";
import { apiUrl, SSE_PATH } from "@/lib/config";
import { emptyLiveState, parseEnvelope, reduceEvent, seedIncidents, activeIncidents, type LiveState, type LiveIncident } from "@/lib/live-state";
import { asArray } from "@/lib/api";
import { mergeHospitals } from "@/lib/hospitals";
import { SEED_HOSPITALS, type HospitalState } from "@/lib/seed";
import { useApi } from "@/hooks/use-api";

export const SSE_TYPES = [
  "incident.detected", "incident.updated", "triage.updated", "route.decided", "rakshak.dispatched",
  "hospital.tpl_updated", "hospital.prealert", "corridor.preempted", "pmrahat.case_updated",
  "poa.minted", "merkle.appended", "ais140.packet", "simulator.step",
] as const;

export type StreamStatus = "connecting" | "live" | "reconnecting" | "unsupported";

export interface GatewayHealth {
  status?: string;
  dpi_adapter_mode?: string;
  [k: string]: unknown;
}

interface LiveCtx {
  state: LiveState;
  stream: StreamStatus;
  active: LiveIncident[];
  hospitals: HospitalState[];
  hospitalsSource: "seed" | "live";
  health: { ok: boolean; data: GatewayHealth | null; checked: boolean };
  refreshHospitals: () => void;
}

const Ctx = createContext<LiveCtx | null>(null);

type Action = { kind: "event"; ev: SseEnvelope } | { kind: "seed"; rows: unknown[] };
const reducer = (s: LiveState, a: Action) => (a.kind === "event" ? reduceEvent(s, a.ev) : seedIncidents(s, a.rows));

export function LiveProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, emptyLiveState);
  const [stream, setStream] = useState<StreamStatus>("connecting");
  const healthApi = useApi<GatewayHealth>("/health", 15000);
  const hospitalsApi = useApi<unknown>("/api/v1/hospitals", 30000);
  const incidentsApi = useApi<unknown>("/api/v1/incidents", 30000);

  useEffect(() => {
    const rows = asArray<unknown>(incidentsApi.data, "incidents");
    if (rows.length > 0) dispatch({ kind: "seed", rows });
  }, [incidentsApi.data]);

  useEffect(() => {
    if (typeof EventSource === "undefined") {
      setStream("unsupported");
      return;
    }
    const es = new EventSource(apiUrl(SSE_PATH));
    const onMsg = (type: string) => (e: MessageEvent<string>) => {
      const ev = parseEnvelope(type, e.data);
      if (ev) dispatch({ kind: "event", ev });
    };
    es.onopen = () => setStream("live");
    es.onerror = () => setStream("reconnecting");
    es.onmessage = onMsg("message");
    const handlers = SSE_TYPES.map((t) => [t, onMsg(t)] as const);
    for (const [t, h] of handlers) es.addEventListener(t, h as EventListener);
    return () => {
      for (const [t, h] of handlers) es.removeEventListener(t, h as EventListener);
      es.close();
    };
  }, []);

  const liveRows = useMemo(
    () => asArray<Partial<HospitalState> & { hfr_id: string }>(hospitalsApi.data, "hospitals").filter((h) => h?.hfr_id),
    [hospitalsApi.data],
  );

  const hospitals = useMemo(() => {
    const patches = Object.values(state.hospitalPatches) as Array<Partial<HospitalState> & { hfr_id: string }>;
    return mergeHospitals(mergeHospitals(SEED_HOSPITALS, liveRows), patches);
  }, [liveRows, state.hospitalPatches]);

  const value = useMemo<LiveCtx>(
    () => ({
      state,
      stream,
      active: activeIncidents(state),
      hospitals,
      hospitalsSource: liveRows.length > 0 ? "live" : "seed",
      health: {
        ok: healthApi.status === "ok",
        data: healthApi.data,
        checked: healthApi.status !== "loading" || healthApi.data !== null,
      },
      refreshHospitals: () => void hospitalsApi.reload(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, stream, hospitals, liveRows.length, healthApi.status, healthApi.data],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLive(): LiveCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLive must be used inside <LiveProvider>");
  return v;
}
