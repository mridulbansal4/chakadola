import type { HospitalState } from "./seed";

export type Capability = "ready" | "degraded" | "down";

/** Live TPL capability bucket → token colour (green / amber / red). Pure. */
export function capabilityOf(h: Pick<HospitalState,
  "ct_functional" | "neurosurgeon_on_call" | "icu_ventilators_free" | "ot_available" | "tpl_tier" | "airway_bay_ready">,
): Capability {
  // CHCs are judged as 8-min airway pit-stops (airway bay), not as definitive trauma care.
  if (h.tpl_tier === "LEVEL_4_CHC") return h.airway_bay_ready === false ? "down" : "ready";
  if (!h.ct_functional) return "down";
  if (!h.ot_available && h.icu_ventilators_free <= 0) return "down";
  const full = h.ct_functional && h.neurosurgeon_on_call && h.icu_ventilators_free > 0 && h.ot_available;
  return full ? "ready" : "degraded";
}

export function isTplReady(
  h: Pick<
    HospitalState,
    "ct_functional" | "neurosurgeon_on_call" | "icu_ventilators_free" | "ot_available" | "tpl_tier" | "airway_bay_ready"
  >,
): boolean {
  return capabilityOf(h) === "ready";
}

export function countTplReady(hospitals: HospitalState[]): {
  ready: number;
  total: number;
  definitiveReady: number;
  definitiveTotal: number;
  chcReady: number;
} {
  let ready = 0;
  let definitiveReady = 0;
  let definitiveTotal = 0;
  let chcReady = 0;
  for (const h of hospitals) {
    const ok = capabilityOf(h) === "ready";
    if (ok) ready += 1;
    if (h.tpl_tier === "LEVEL_4_CHC") {
      if (ok) chcReady += 1;
    } else {
      definitiveTotal += 1;
      if (ok) definitiveReady += 1;
    }
  }
  return { ready, total: hospitals.length, definitiveReady, definitiveTotal, chcReady };
}

export const CAPABILITY_TOKEN: Record<Capability, string> = {
  ready: "--state-p3-ready",
  degraded: "--state-p2-urgent",
  down: "--state-p1-critical",
};

export const CAPABILITY_LABEL: Record<Capability, string> = {
  ready: "TPL verified / pit-stop ready",
  degraded: "Partial capability",
  down: "Bypass (CT / OT down)",
};

/** Merge a live row (gateway or SSE patch) over the existing state by hfr_id. */
export function mergeHospitals(
  base: HospitalState[],
  patches: Array<Partial<HospitalState> & { hfr_id: string }>,
): HospitalState[] {
  const map = new Map(base.map((h) => [h.hfr_id, h]));
  for (const p of patches) {
    const prev = map.get(p.hfr_id);
    const defined = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null));
    if (prev) map.set(p.hfr_id, { ...prev, ...defined, source: "live" });
    else if (typeof p.lat === "number" && typeof p.lon === "number" && p.name) {
      map.set(p.hfr_id, { ...(defined as unknown as HospitalState), source: "live" });
    }
  }
  return [...map.values()];
}

/** Fuzzy hospital lookup for omnibox ("SCB", "aiims", "tangi", or an hfr_id). */
export function findHospital(list: HospitalState[], query: string): HospitalState | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return (
    list.find((h) => h.hfr_id.toLowerCase() === q) ??
    list.find((h) => h.name.toLowerCase().startsWith(q)) ??
    list.find((h) => h.name.toLowerCase().split(/[\s,()&]+/).includes(q)) ??
    list.find((h) => h.name.toLowerCase().includes(q))
  );
}
