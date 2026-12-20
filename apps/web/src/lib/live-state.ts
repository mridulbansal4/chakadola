/** Pure reducer folding API-18 SSE envelopes into the live operational picture. */
import type { SseEnvelope } from "@chakadola/shared-schemas";
import { normalizePolyline, readLatLon } from "./geo";
import type { LatLon } from "./seed";

type Obj = Record<string, unknown>;

export interface LiveIncident {
  incident_id: string;
  position: LatLon | null;
  status: string;
  chainage_nh?: string;
  trigger_sources: string[];
  predicted_iss_tier?: string;
  moi: Obj | null;
  triage?: Obj | null;
  merkle_root_hash?: string;
  keyframe_url?: string;
  first_ts_ms: number;
  last_ts_ms: number;
}

export interface LiveRoute {
  incident_id: string;
  decision: Obj;
  polyline: LatLon[];
  ts_ms: number;
}

export interface LiveState {
  events: SseEnvelope[];
  incidents: Record<string, LiveIncident>;
  routes: Record<string, LiveRoute>;
  leases: Record<string, Obj>;
  hospitalPatches: Record<string, Obj>;
  ambulances: Record<string, Obj>;
  dispatches: Record<string, Obj[]>;
  prealerts: SseEnvelope[];
  poa: SseEnvelope[];
  simSteps: SseEnvelope[];
}

export const MAX_EVENTS = 250;
const CLOSED = new Set(["CLOSED", "CANCELLED_FALSE_ALARM"]);

const TRIAGE_KEYS = [
  "fsm_node",
  "server_node",
  "fsm_answers",
  "answers",
  "shock_index",
  "acuity_tier",
  "predicted_iss_tier",
  "airway_compromised",
  "hemorrhage_severe",
  "unconscious",
  "entrapped",
  "fire_smoke",
  "veera_unit_id",
  "prompt_id",
  "transcript_redacted",
] as const;

export const emptyLiveState = (): LiveState => ({
  events: [],
  incidents: {},
  routes: {},
  leases: {},
  hospitalPatches: {},
  ambulances: {},
  dispatches: {},
  prealerts: [],
  poa: [],
  simSteps: [],
});

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const cap = <T>(list: T[], n = MAX_EVENTS) => (list.length > n ? list.slice(0, n) : list);

function extractTriagePatch(p: Obj, isTriageEvent: boolean): Obj | null {
  const nested = obj(p.triage) ?? obj(p.latest_triage);
  const picked: Obj = nested ? { ...nested } : {};
  for (const key of TRIAGE_KEYS) {
    if (p[key] !== undefined && p[key] !== null) {
      picked[key] = p[key];
    }
  }
  if (isTriageEvent || Object.keys(picked).length > 0) {
    return Object.keys(picked).length > 0 ? picked : null;
  }
  return null;
}

function mergeTriage(prev: Obj | null | undefined, patch: Obj | null): Obj | null {
  if (!patch) return prev ?? null;
  const prevAnswers = obj(prev?.fsm_answers) ?? obj(prev?.answers);
  const nextAnswers = obj(patch.fsm_answers) ?? obj(patch.answers);
  const merged: Obj = { ...(prev ?? {}), ...patch };
  if (prevAnswers || nextAnswers) {
    merged.fsm_answers = { ...(prevAnswers ?? {}), ...(nextAnswers ?? {}) };
  }
  return merged;
}

function isValidGpsPacket(p: Obj, pos: LatLon | null): pos is LatLon {
  if (!pos) return false;
  if (p.gps_fix === false || p.gps_fix === 0 || p.gps_fix === "0" || p.gps_fix === "V") return false;
  if (Math.abs(pos.lat) < 0.001 && Math.abs(pos.lon) < 0.001) return false;
  return true;
}

function upsertIncident(state: LiveState, ev: SseEnvelope, p: Obj): Record<string, LiveIncident> {
  const id = ev.incident_id ?? str(p.incident_id);
  if (!id) return state.incidents;
  const prev = state.incidents[id];
  const incomingMoi = obj(p.moi) ?? obj(p.moi_vector);
  const moi = incomingMoi ? { ...(prev?.moi ?? {}), ...incomingMoi } : (prev?.moi ?? null);
  const triagePatch = extractTriagePatch(p, ev.type === "triage.updated");
  const triage = mergeTriage(prev?.triage, triagePatch);
  const triggers = Array.isArray(p.trigger_sources)
    ? (p.trigger_sources as unknown[]).map(String)
    : str(p.trigger_source)
      ? [...new Set([...(prev?.trigger_sources ?? []), str(p.trigger_source) as string])]
      : (prev?.trigger_sources ?? []);
  const nextTier =
    str(p.predicted_iss_tier) ?? str(p.acuity_tier) ?? str(triage?.predicted_iss_tier) ?? prev?.predicted_iss_tier;
  const next: LiveIncident = {
    incident_id: id,
    position: readLatLon(p) ?? prev?.position ?? null,
    status: str(p.status) ?? prev?.status ?? "DETECTED",
    chainage_nh: str(p.chainage_nh) ?? prev?.chainage_nh,
    trigger_sources: triggers,
    predicted_iss_tier: nextTier,
    moi,
    triage,
    merkle_root_hash: str(p.merkle_root_hash) ?? prev?.merkle_root_hash,
    keyframe_url: str(p.keyframe_url) ?? str(moi?.keyframe_url) ?? prev?.keyframe_url,
    first_ts_ms: prev?.first_ts_ms ?? ev.ts_ms,
    last_ts_ms: Math.max(prev?.last_ts_ms ?? 0, ev.ts_ms),
  };
  return { ...state.incidents, [id]: next };
}

export function reduceEvent(state: LiveState, ev: SseEnvelope): LiveState {
  if (state.events.some((e) => e.event_id === ev.event_id)) return state;
  const p = obj(ev.payload) ?? {};
  const s: LiveState = { ...state, events: cap([ev, ...state.events]) };
  switch (ev.type) {
    case "incident.detected":
    case "incident.updated":
    case "triage.updated":
      s.incidents = upsertIncident(state, ev, p);
      break;
    case "route.decided": {
      const id = ev.incident_id ?? str(p.incident_id);
      if (id) {
        s.routes = {
          ...state.routes,
          [id]: { incident_id: id, decision: p, polyline: normalizePolyline(p.route_polyline), ts_ms: ev.ts_ms },
        };
      }
      break;
    }
    case "corridor.preempted": {
      const lid = str(p.lease_id) ?? ev.event_id;
      s.leases = { ...state.leases, [lid]: { ...p, received_ts_ms: ev.ts_ms } };
      break;
    }
    case "hospital.tpl_updated": {
      const hfr = str(p.hfr_id);
      if (hfr) s.hospitalPatches = { ...state.hospitalPatches, [hfr]: p };
      break;
    }
    case "hospital.prealert":
      s.prealerts = cap([ev, ...state.prealerts], 50);
      break;
    case "rakshak.dispatched": {
      const id = ev.incident_id ?? str(p.incident_id);
      const responders = Array.isArray(p.responders)
        ? (p.responders as Obj[])
        : Array.isArray(p.dispatched_rakshaks)
          ? (p.dispatched_rakshaks as Obj[])
          : [];
      if (id) s.dispatches = { ...state.dispatches, [id]: responders };
      break;
    }
    case "ais140.packet": {
      const unit = str(p.unit_id) ?? str(p.vrn);
      const pos = readLatLon(p);
      if (unit && isValidGpsPacket(p, pos)) {
        s.ambulances = { ...state.ambulances, [unit]: p };
      }
      break;
    }
    case "poa.minted":
      s.poa = cap([ev, ...state.poa], 50);
      break;
    case "simulator.step":
      s.simSteps = cap([ev, ...state.simSteps], 400);
      break;
    case "pmrahat.case_updated":
      if (ev.incident_id && state.incidents[ev.incident_id] && str(p.case_status) === "POLICE_VERIFIED_ACTIVE") {
        s.incidents = {
          ...state.incidents,
          [ev.incident_id]: { ...state.incidents[ev.incident_id]!, status: "PM_RAHAT_VERIFIED" },
        };
      }
      break;
    default:
      break;
  }
  return s;
}

/**
 * Seed incidents from `GET /api/v1/incidents` (the gateway's read model) without adding feed events,
 * so the status bar, rail and mesh agree after a reload. Live SSE events still win on recency.
 */
export function seedIncidents(state: LiveState, rows: unknown[]): LiveState {
  let incidents = state.incidents;
  for (const row of rows) {
    const p = obj(row);
    const id = p ? str(p.incident_id) : undefined;
    if (!p || !id || incidents[id]) continue;
    const ts = Date.parse(str(p.updated_at_utc) ?? str(p.detected_at_utc) ?? "") || 0;
    const ev = { event_id: `seed:${id}`, type: "incident.updated", incident_id: id, ts_ms: ts, payload: p } as SseEnvelope;
    incidents = upsertIncident({ ...state, incidents }, ev, p);
  }
  return incidents === state.incidents ? state : { ...state, incidents };
}

/** Reconcile gateway snapshot after `stream.lagged` or SSE reconnect without overwriting newer in-RAM SSE state. */
export function resyncIncidents(state: LiveState, rows: unknown[]): LiveState {
  let incidents = state.incidents;
  for (const row of rows) {
    const p = obj(row);
    const id = p ? str(p.incident_id) : undefined;
    if (!p || !id) continue;
    const ts = Date.parse(str(p.updated_at_utc) ?? str(p.detected_at_utc) ?? "") || 0;
    const prev = incidents[id];
    if (prev && prev.last_ts_ms > ts && ts > 0) continue;
    const ev = { event_id: `resync:${id}:${ts}`, type: "incident.updated", incident_id: id, ts_ms: ts || (prev?.last_ts_ms ?? 0), payload: p } as SseEnvelope;
    incidents = upsertIncident({ ...state, incidents }, ev, p);
  }
  return incidents === state.incidents ? state : { ...state, incidents };
}

export function activeIncidents(state: LiveState): LiveIncident[] {
  return Object.values(state.incidents)
    .filter((i) => !CLOSED.has(i.status))
    .sort((a, b) => b.last_ts_ms - a.last_ts_ms);
}

export function isCriticalP1(i: Pick<LiveIncident, "predicted_iss_tier" | "status">): boolean {
  if (CLOSED.has(i.status) || i.status === "PM_RAHAT_VERIFIED") return false;
  return i.predicted_iss_tier === "CRITICAL_25_PLUS" || i.predicted_iss_tier === "SEVERE_16_24";
}

export function criticalIncidents(state: LiveState): LiveIncident[] {
  return activeIncidents(state).filter(isCriticalP1);
}

/** Parse a raw SSE `data:` string into an envelope; tolerant of missing envelope fields. */
export function parseEnvelope(type: string, data: string, now = Date.now()): SseEnvelope | null {
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return null;
  }
  const o = obj(raw);
  if (!o) return null;
  const hasEnvelope = "payload" in o || "event_id" in o;
  return {
    event_id: str(o.event_id) ?? `${type}-${now}-${Math.random().toString(16).slice(2, 8)}`,
    type: str(o.type) ?? type,
    incident_id: str(o.incident_id) ?? null,
    ts_ms: typeof o.ts_ms === "number" ? o.ts_ms : now,
    payload: hasEnvelope ? (obj(o.payload) ?? {}) : o,
  };
}
