import seed from "@seed/odisha_nh16.json";
import type { TPLHeartbeatInput } from "@chakadola/shared-schemas";
import type { BadgeTone } from "@/components/ui/Badge";
import type { HospitalState } from "@/lib/seed";

type Obj = Record<string, unknown>;

export interface FacilityBloodReadout {
  oNeg: number;
  aPos: number;
  bPos: number;
  ffp: number;
  oNegAfterLocks: number | null;
  ventsAfterLocks: number | null;
  activeSoftLocks: number;
  source: "live" | "seed";
  syncedAt: string | null;
}

const SEED_BLOOD_MAP = new Map(
  seed.blood_stock.map((b) => [
    b.facility_id,
    {
      oNeg: b.o_neg_prbc_units,
      aPos: b.a_pos_prbc,
      bPos: b.b_pos_prbc,
      ffp: b.ffp_units,
    },
  ]),
);

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim().length > 0 ? v : null;

const asObj = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;

/**
 * Resolves blood bank stock for one facility from live router/gateway fields (`blood_stock` or `blood`),
 * falling back to the labelled Odisha NH-16 seed snapshot when the gateway has not supplied live stock.
 */
export function resolveFacilityBlood(h: HospitalState): FacilityBloodReadout {
  const raw = h as unknown as Obj;
  const liveBlood = asObj(raw.blood_stock) ?? asObj(raw.blood);
  const seedBlood = SEED_BLOOD_MAP.get(h.hfr_id);

  const oNegAfterLocks = num(raw.o_neg_available_after_softlocks);
  const ventsAfterLocks = num(raw.icu_ventilators_available_after_softlocks);
  const activeSoftLocks = num(raw.active_soft_locks) ?? 0;

  if (liveBlood) {
    return {
      oNeg: num(liveBlood.o_neg_prbc_units) ?? seedBlood?.oNeg ?? 0,
      aPos: num(liveBlood.a_pos_prbc) ?? seedBlood?.aPos ?? 0,
      bPos: num(liveBlood.b_pos_prbc) ?? seedBlood?.bPos ?? 0,
      ffp: num(liveBlood.ffp_units) ?? seedBlood?.ffp ?? 0,
      oNegAfterLocks,
      ventsAfterLocks,
      activeSoftLocks,
      source: h.source === "live" ? "live" : "seed",
      syncedAt: str(liveBlood.synced_at),
    };
  }

  return {
    oNeg: seedBlood?.oNeg ?? 0,
    aPos: seedBlood?.aPos ?? 0,
    bPos: seedBlood?.bPos ?? 0,
    ffp: seedBlood?.ffp ?? 0,
    oNegAfterLocks,
    ventsAfterLocks,
    activeSoftLocks,
    source: "seed",
    syncedAt: null,
  };
}

export interface AtlsChipDescriptor {
  key: "airway" | "hemorrhage" | "gcs" | "entrapment" | "shock_index";
  label: string;
  value: string;
  tone: BadgeTone;
  mono?: boolean;
}

const FSM_ORDER = ["Q1_AIRWAY", "Q2_HEMORRHAGE", "Q3_UNCONSCIOUS", "Q4_ENTRAPPED", "DONE"] as const;

/**
 * Maps deterministic LangGraph `ClinicalTriageFSM` (`E-04`) fields into sentence-case status chips.
 * Gates negative clearances on `fsm_answers` / `fsm_node` so unasked `Q2..Q4` render `Pending`
 * (never false green `Controlled` / `Responsive` / `Clear`). Strictly preserves `R-01`.
 */
export function extractAtlsChips(triage: Obj | null | undefined): AtlsChipDescriptor[] {
  const t = triage ?? {};
  const answers = asObj(t.fsm_answers);
  const fsmNode = str(t.fsm_node);
  const nodeIdx = fsmNode ? FSM_ORDER.indexOf(fsmNode as (typeof FSM_ORDER)[number]) : -1;
  const hasProgressMeta = answers !== null || nodeIdx >= 0;

  const q2Assessed = answers
    ? "Q2_HEMORRHAGE" in answers
    : nodeIdx >= 0
      ? nodeIdx >= 2
      : !hasProgressMeta && typeof t.hemorrhage_severe === "boolean";
  const q3Assessed = answers
    ? "Q3_UNCONSCIOUS" in answers
    : nodeIdx >= 0
      ? nodeIdx >= 3
      : !hasProgressMeta && typeof t.gcs_proxy_unconscious === "boolean";
  const q4Assessed = answers
    ? "Q4_ENTRAPPED" in answers
    : nodeIdx >= 0
      ? nodeIdx >= 4
      : !hasProgressMeta && typeof t.entrapped === "boolean";

  const airwayRaw = str(t.airway_status);
  const airway: AtlsChipDescriptor =
    airwayRaw === "OBSTRUCTED"
      ? { key: "airway", label: "Airway", value: "Obstructed", tone: "critical" }
      : airwayRaw === "COMPROMISED"
        ? { key: "airway", label: "Airway", value: "Compromised", tone: "urgent" }
        : airwayRaw === "CLEAR"
          ? { key: "airway", label: "Airway", value: "Clear", tone: "ready" }
          : { key: "airway", label: "Airway", value: "Pending", tone: "neutral" };

  const bleed = t.hemorrhage_severe;
  const hemorrhage: AtlsChipDescriptor =
    bleed === true
      ? { key: "hemorrhage", label: "Hemorrhage", value: "Severe bleed", tone: "critical" }
      : bleed === false && q2Assessed
        ? { key: "hemorrhage", label: "Hemorrhage", value: "Controlled", tone: "ready" }
        : { key: "hemorrhage", label: "Hemorrhage", value: "Pending", tone: "neutral" };

  const gcsUnconscious = t.gcs_proxy_unconscious;
  const gcs: AtlsChipDescriptor =
    gcsUnconscious === true
      ? { key: "gcs", label: "GCS proxy", value: "Unresponsive (≤8)", tone: "critical" }
      : gcsUnconscious === false && q3Assessed
        ? { key: "gcs", label: "GCS proxy", value: "Responsive", tone: "ready" }
        : { key: "gcs", label: "GCS proxy", value: "Pending", tone: "neutral" };

  const entrapped = t.entrapped;
  const entrapment: AtlsChipDescriptor =
    entrapped === true
      ? { key: "entrapment", label: "Entrapment", value: "Entrapped (VEERA)", tone: "urgent" }
      : entrapped === false && q4Assessed
        ? { key: "entrapment", label: "Entrapment", value: "Clear", tone: "ready" }
        : { key: "entrapment", label: "Entrapment", value: "Pending", tone: "neutral" };

  const si = num(t.shock_index_est);
  const shockIndex: AtlsChipDescriptor =
    si !== null
      ? {
          key: "shock_index",
          label: "Shock index",
          value: si.toFixed(2),
          tone: si >= 1.1 ? "critical" : si >= 0.9 ? "urgent" : "ready",
          mono: true,
        }
      : { key: "shock_index", label: "Shock index", value: "Pending", tone: "neutral" };

  return [airway, hemorrhage, gcs, entrapment, shockIndex];
}

export interface MoiSummary {
  deltaVKmh: number | null;
  peakG: number | null;
  flags: string[];
  redactedClipUri: string | null;
  sha256Digest: string | null;
}

/** Extracts uninflated kinematic MOI fields from `moi_vector` and `evidence[0]`. */
export function extractMoiMetrics(moi: Obj | null | undefined, evidence: Obj | null | undefined): MoiSummary {
  const m = moi ?? {};
  const e = evidence ?? {};
  const deltaVKmh = num(m.delta_v_kmh) ?? num(e.delta_v_kmh);
  const peakG = num(m.peak_g) ?? num(e.peak_g);
  const flags: string[] = [];
  if (m.ejection_flag === true || m.rider_ejection_flag === true || e.ejection_flag === true) {
    flags.push("Rider ejection");
  }
  if (m.rollover_flag === true || e.rollover_flag === true) {
    flags.push("Vehicle rollover");
  }
  if (m.entrapment_flag === true || e.entrapment_flag === true) {
    flags.push("Cabin entrapment");
  }
  if (m.fire_smoke_flag === true || e.fire_smoke_flag === true) {
    flags.push("Fire or smoke");
  }
  return {
    deltaVKmh,
    peakG,
    flags,
    redactedClipUri: str(e.redacted_clip_gcs_uri) ?? str(m.redacted_clip_gcs_uri),
    sha256Digest: str(e.sha256_digest) ?? str(m.sha256_digest),
  };
}

/** Formats TPL tier codes (`LEVEL_1`, `LEVEL_4_CHC`) into clean sentence-case labels. */
export function formatTplTier(tier: string | undefined): string {
  switch (tier) {
    case "LEVEL_1":
      return "CoERS TPL level 1";
    case "LEVEL_2":
      return "CoERS TPL level 2";
    case "LEVEL_3":
      return "CoERS TPL level 3";
    case "LEVEL_4_CHC":
      return "Level 4 airway pit-stop CHC";
    default:
      return tier ? tier.replace(/_/g, " ").toLowerCase() : "TPL tier unreported";
  }
}

/** Formats ISS tier enum values into clean sentence-case clinical labels. */
export function formatIssTier(tier: string | undefined): { label: string; tone: BadgeTone } {
  switch (tier) {
    case "CRITICAL_25_PLUS":
      return { label: "Critical ISS 25+", tone: "critical" };
    case "SEVERE_16_24":
      return { label: "Severe ISS 16-24", tone: "critical" };
    case "MODERATE_9_15":
      return { label: "Moderate ISS 9-15", tone: "urgent" };
    case "MINOR_1_8":
      return { label: "Minor ISS 1-8", tone: "ready" };
    default:
      return { label: "ISS pending", tone: "neutral" };
  }
}

/** Identifies capabilities downgraded in a heartbeat transition (`R-03` diversion audit). */
export function detectDiversionLosses(prev: HospitalState, next: TPLHeartbeatInput): string[] {
  const lost: string[] = [];
  if (prev.ct_functional && !next.ct_functional) lost.push("CT scanner offline");
  if (prev.neurosurgeon_on_call && !next.neurosurgeon_on_call) lost.push("Neurosurgery off call");
  if (prev.ortho_on_call && !next.ortho_on_call) lost.push("Orthopaedics off call");
  if (prev.ot_available && !next.ot_available) lost.push("Operating theatre busy");
  if (prev.icu_ventilators_free > 0 && next.icu_ventilators_free <= 0) lost.push("ICU ventilators full");
  return lost;
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Obj)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

/** Computes a deterministic Web Crypto SHA-256 hex digest for shift heartbeat diversion audit entries. */
export async function sha256HexDigest(payload: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(payload));
  const buf = new Uint8Array(bytes.length);
  buf.set(bytes);
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", buf));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface M09SurvivalInput {
  delta_v_kmh: number;
  peak_g: number;
  airway_compromised: boolean;
  severe_hemorrhage: boolean;
  unconscious_tbi: boolean;
  entrapped: boolean;
  rider_ejection: boolean;
  rollover: boolean;
  rakshak_response_min: number;
  euclidean_eta_min: number;
  secondary_transfer_min: number;
  pitstop_eta_min: number;
  chakadola_eta_min: number;
}

export interface M09RiskSummary {
  occultHemorrhagePct: number;
  evolvingTbiPct: number;
  activateMtp: boolean;
  oNegUnits: number;
  ffpUnits: number;
  gainPct: number;
  optimalPathway: "pitstop_8m" | "direct_tpl";
  source: "live_m09" | "client_fallback";
}

function toPct(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.abs(val) <= 1 ? val * 100 : val;
}

/**
 * Deterministic client-side competing-risks Weibull trauma hazard fallback (`M-09`)
 * used while `POST /api/v1/ml/survival-curve` resolves or when the gateway is offline.
 * Strictly `R-01` compliant: outputs mechanistic physiological risk telemetry only.
 */
export function computeClientM09Fallback(inp: M09SurvivalInput): M09RiskSummary {
  const dvNorm = Math.min(1.6, Math.max(0, inp.delta_v_kmh) / 50);
  const gNorm = Math.min(1.6, Math.max(0, inp.peak_g) / 8);
  const energy = 0.65 * dvNorm * dvNorm + 0.35 * gNorm;

  const occultProb = Math.min(
    0.96,
    Math.max(
      0.08,
      0.16 +
        0.34 * energy +
        (inp.severe_hemorrhage ? 0.28 : 0) +
        (inp.rider_ejection ? 0.08 : 0) +
        (inp.rollover ? 0.07 : 0),
    ),
  );

  const tbiProb = Math.min(
    0.96,
    Math.max(
      0.06,
      0.12 +
        0.3 * dvNorm +
        (inp.unconscious_tbi ? 0.34 : 0) +
        (inp.rider_ejection ? 0.12 : 0) +
        (inp.rollover ? 0.08 : 0),
    ),
  );

  const activateMtp =
    inp.severe_hemorrhage || occultProb >= 0.55 || inp.peak_g >= 8.0 || inp.delta_v_kmh >= 50;
  const oNegUnits = activateMtp ? (occultProb >= 0.72 ? 4 : 2) : 0;
  const ffpUnits = oNegUnits;

  // Integrate 2-min competing-risks hazard over t = 0..60m
  let hEuclid = 0;
  let hDirect = 0;
  let hPitstop = 0;
  const dt = 2;
  const euclidDefMin = inp.euclidean_eta_min + inp.secondary_transfer_min;
  const pitstopDefMin = inp.chakadola_eta_min + 6;

  for (let t = dt; t <= 60; t += dt) {
    const airwayBase = inp.airway_compromised ? 0.024 * Math.exp(-Math.max(0, t - 8) / 14) : 0.0015;
    const bleedBase = 0.004 + 0.014 * occultProb;
    const tbiBase = 0.003 + 0.011 * tbiProb * (t / 45);

    // Euclidean double-transfer: no Rakshak, secondary-transfer 1.65x TBI/bleed penalty after drop-off
    const euclidSecondary = t >= inp.euclidean_eta_min && t < euclidDefMin ? 1.65 : t >= euclidDefMin ? 0.15 : 1.0;
    hEuclid += (airwayBase + (bleedBase + tbiBase) * euclidSecondary) * dt;

    // Chakadola direct TPL: Rakshak attenuates early airway/bleed; definitive OT at chakadola_eta_min
    const rakFactor = t >= inp.rakshak_response_min ? 0.45 : 1.0;
    const directDefFactor = t >= inp.chakadola_eta_min ? 0.12 : 1.0;
    hDirect += (airwayBase * rakFactor + bleedBase * (t >= inp.rakshak_response_min ? 0.65 : 1.0) + tbiBase) * directDefFactor * dt;

    // Chakadola 8-min CHC airway pit-stop: 92% airway attenuation after pitstop_eta_min
    const pitAirway = t >= inp.pitstop_eta_min ? 0.08 : rakFactor;
    const pitDefFactor = t >= pitstopDefMin ? 0.12 : 1.0;
    hPitstop += (airwayBase * pitAirway + bleedBase * (t >= inp.pitstop_eta_min ? 0.5 : 0.7) + tbiBase) * pitDefFactor * dt;
  }

  const sEuclid = Math.exp(-hEuclid);
  const sDirect = Math.exp(-hDirect);
  const sPitstop = Math.exp(-hPitstop);
  const bestChakadola = Math.max(sDirect, sPitstop);
  const optimalPathway: "pitstop_8m" | "direct_tpl" = sPitstop > sDirect ? "pitstop_8m" : "direct_tpl";

  return {
    occultHemorrhagePct: occultProb * 100,
    evolvingTbiPct: tbiProb * 100,
    activateMtp,
    oNegUnits,
    ffpUnits,
    gainPct: Math.max(0, (bestChakadola - sEuclid) * 100),
    optimalPathway,
    source: "client_fallback",
  };
}

/** Normalizes a live `POST /api/v1/ml/survival-curve` response, falling back cleanly if malformed. */
export function normalizeM09Response(raw: unknown, fallbackInput: M09SurvivalInput): M09RiskSummary {
  const fb = computeClientM09Fallback(fallbackInput);
  const o = asObj(raw);
  if (!o) return fb;

  const syndromes = asObj(o.syndromes);
  const mtp = asObj(o.mtp_protocol);
  const surv = asObj(o.survival_at_60m);
  if (!syndromes || !mtp || !surv) return fb;

  const occultRaw = num(syndromes.occult_hemorrhage_prob);
  const tbiRaw = num(syndromes.evolving_tbi_prob);
  const gainRaw = num(surv.absolute_gain);
  const activateMtp = typeof mtp.activate_mtp === "boolean" ? mtp.activate_mtp : fb.activateMtp;
  const oNegUnits = num(mtp.o_neg_prbc_units) ?? fb.oNegUnits;
  const ffpUnits = num(mtp.ffp_units) ?? fb.ffpUnits;
  const optimalPathway = surv.optimal_pathway === "pitstop_8m" ? "pitstop_8m" : "direct_tpl";

  return {
    occultHemorrhagePct: occultRaw !== null ? toPct(occultRaw) : fb.occultHemorrhagePct,
    evolvingTbiPct: tbiRaw !== null ? toPct(tbiRaw) : fb.evolvingTbiPct,
    activateMtp,
    oNegUnits,
    ffpUnits,
    gainPct: gainRaw !== null ? Math.max(0, toPct(gainRaw)) : fb.gainPct,
    optimalPathway,
    source: "live_m09",
  };
}

/**
 * Checks whether an incident/routing payload targets `hfr` as either the definitive hospital
 * (`selected_optimal_hfr` / `selected_hfr`) or an 8-minute airway pit-stop (`stabilize_pitstop_hfr`).
 */
export function doesRouteTargetHfr(payload: Obj | null | undefined, hfr: string): boolean {
  if (!payload || !hfr) return false;
  return (
    payload.selected_optimal_hfr === hfr ||
    payload.selected_hfr === hfr ||
    payload.stabilize_pitstop_hfr === hfr
  );
}

/**
 * Resolves the initial `/er` hospital selection:
 * - Always honors an explicit `?hfr=` URL pin.
 * - When unpinned and the default bay (`hospitals[0]`, SCB Cuttack) has `0` inbound units while
 *   another corridor bay has `>= 1` inbound route/pre-alert, auto-selects the busiest active bay.
 */
export function pickInitialErHospital(
  pinnedHfr: string | null | undefined,
  hospitals: ReadonlyArray<{ hfr_id: string }>,
  inboundCounts: ReadonlyMap<string, number>,
): string {
  if (pinnedHfr && hospitals.some((h) => h.hfr_id === pinnedHfr)) {
    return pinnedHfr;
  }
  const fallback = hospitals[0]?.hfr_id ?? "";
  if (!fallback || (inboundCounts.get(fallback) ?? 0) > 0) {
    return fallback;
  }
  let bestHfr = fallback;
  let bestCount = 0;
  for (const h of hospitals) {
    const count = inboundCounts.get(h.hfr_id) ?? 0;
    if (count > bestCount) {
      bestCount = count;
      bestHfr = h.hfr_id;
    }
  }
  return bestHfr;
}
