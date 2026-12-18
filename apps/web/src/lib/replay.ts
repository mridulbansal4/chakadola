/**
 * Tolerant normaliser for POST /api/v1/simulator/replay. openapi types legacy_euclidean and
 * chakadola_orchestrated as free objects, so we read several candidate keys and report
 * `null` (rendered "not reported") rather than inventing values.
 */
type Obj = Record<string, unknown>;

export interface TimelineStep {
  t_min: number;
  label: string;
}

export interface LaneSummary {
  hospital: string | null;
  pitstop: string | null;
  time_to_definitive_min: number | null;
  survival_prob: number | null;
  pm_rahat_unlock_min: number | null;
  pm_rahat_status: string | null;
  transfers: number | null;
  timeline: TimelineStep[];
}

export interface ReplaySummary {
  replay_run_id: string;
  incident_id: string | null;
  solve_micros: number | null;
  legacy: LaneSummary;
  chakadola: LaneSummary;
  raw: Obj;
}

const num = (o: Obj, keys: string[]): number | null => {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
};
const text = (o: Obj, keys: string[]): string | null => {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v) return v;
  }
  return null;
};

export function normalizeTimeline(raw: unknown): TimelineStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s) => {
      const o = (s ?? {}) as Obj;
      const t = num(o, ["t_min", "t_minutes", "minute", "at_min"]) ?? ((num(o, ["t_s", "t_seconds", "at_s"]) ?? NaN) / 60);
      const label = text(o, ["label", "event", "description", "step"]) ?? "";
      return { t_min: t, label };
    })
    .filter((s) => Number.isFinite(s.t_min) && s.label)
    .sort((a, b) => a.t_min - b.t_min);
}

export function normalizeLane(raw: unknown): LaneSummary {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  return {
    hospital: text(o, ["hospital_name", "definitive_hospital", "hospital", "selected_hfr", "hfr_id", "first_hospital"]),
    pitstop: text(o, ["pitstop_hospital", "stabilize_pitstop_hfr", "pitstop_hfr"]),
    time_to_definitive_min: num(o, ["time_to_definitive_min", "total_min", "definitive_care_min", "eta_min"]),
    survival_prob: num(o, ["survival_prob", "survival_probability", "p_survival"]),
    pm_rahat_unlock_min: num(o, ["pm_rahat_unlock_min", "pm_rahat_minutes", "pmrahat_unlock_min"]),
    pm_rahat_status: text(o, ["pm_rahat_status", "pmrahat_status"]),
    transfers: num(o, ["transfers", "transfer_count"]),
    timeline: normalizeTimeline(o.timeline ?? o.steps),
  };
}

export function normalizeReplay(raw: unknown): ReplaySummary {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const ms = num(o, ["solver_latency_ms", "solve_ms"]);
  const chak = (o.chakadola_orchestrated ?? {}) as Obj;
  const micros =
    num(o, ["solve_micros", "solver_latency_us"]) ??
    num(chak, ["solve_micros", "solver_latency_us"]) ??
    (ms !== null ? ms * 1000 : null) ??
    ((v) => (v !== null ? v * 1000 : null))(num(chak, ["solver_latency_ms"]));
  return {
    replay_run_id: text(o, ["replay_run_id"]) ?? "unknown",
    incident_id: text(o, ["incident_id"]),
    solve_micros: micros,
    legacy: normalizeLane(o.legacy_euclidean),
    chakadola: normalizeLane(o.chakadola_orchestrated),
    raw: o,
  };
}

/** Merge live simulator.step SSE payloads into a lane timeline (dedup by t+label). */
export function mergeSteps(base: TimelineStep[], extra: TimelineStep[]): TimelineStep[] {
  const seen = new Set(base.map((s) => `${s.t_min}|${s.label}`));
  const out = [...base];
  for (const s of extra) {
    const k = `${s.t_min}|${s.label}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
  }
  return out.sort((a, b) => a.t_min - b.t_min);
}
