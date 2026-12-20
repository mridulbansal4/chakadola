import { describe, expect, it } from "vitest";
import { SEED_HOSPITALS } from "@/lib/seed";
import {
  computeClientM09Fallback,
  detectDiversionLosses,
  doesRouteTargetHfr,
  extractAtlsChips,
  extractMoiMetrics,
  normalizeM09Response,
  pickInitialErHospital,
  resolveFacilityBlood,
  sha256HexDigest,
} from "./er-helpers";

describe("er-helpers", () => {
  it("resolves SCB seed blood stock without fabricating values", () => {
    const scb = SEED_HOSPITALS.find((h) => h.hfr_id === "IN0410000001")!;
    const blood = resolveFacilityBlood(scb);
    expect(blood.oNeg).toBe(9);
    expect(blood.source).toBe("seed");
  });

  it("maps deterministic ATLS fields and leaves unreported fields as Pending (R-01)", () => {
    const empty = extractAtlsChips(null);
    expect(empty.every((c) => c.value === "Pending")).toBe(true);

    const triaged = extractAtlsChips({
      airway_status: "OBSTRUCTED",
      hemorrhage_severe: true,
      gcs_proxy_unconscious: true,
      entrapped: false,
      shock_index_est: 1.28,
    });
    expect(triaged.find((c) => c.key === "airway")?.value).toBe("Obstructed");
    expect(triaged.find((c) => c.key === "shock_index")?.value).toBe("1.28");
    expect(triaged.find((c) => c.key === "entrapment")?.value).toBe("Clear");

    const partialFsm = extractAtlsChips({
      airway_status: "CLEAR",
      hemorrhage_severe: true,
      gcs_proxy_unconscious: false,
      entrapped: false,
      fsm_node: "Q3_UNCONSCIOUS",
      fsm_answers: { Q1_AIRWAY: "YES", Q2_HEMORRHAGE: "YES" },
    });
    expect(partialFsm.find((c) => c.key === "hemorrhage")?.value).toBe("Severe bleed");
    expect(partialFsm.find((c) => c.key === "gcs")?.value).toBe("Pending");
    expect(partialFsm.find((c) => c.key === "entrapment")?.value).toBe("Pending");
  });

  it("extracts kinematic MOI metrics cleanly", () => {
    const moi = extractMoiMetrics({ delta_v_kmh: 54.6, peak_g: 18.4, ejection_flag: true }, null);
    expect(moi.deltaVKmh).toBe(54.6);
    expect(moi.peakG).toBe(18.4);
    expect(moi.flags).toEqual(["Rider ejection"]);
  });

  it("detects capability losses and hashes heartbeat payloads deterministically", async () => {
    const scb = SEED_HOSPITALS.find((h) => h.hfr_id === "IN0410000001")!;
    const losses = detectDiversionLosses(scb, {
      ct_functional: false,
      neurosurgeon_on_call: true,
      ortho_on_call: true,
      icu_ventilators_free: 0,
      ot_available: true,
    });
    expect(losses).toEqual(["CT scanner offline", "ICU ventilators full"]);
    const d1 = await sha256HexDigest({ b: 2, a: 1 });
    const d2 = await sha256HexDigest({ a: 1, b: 2 });
    expect(d1).toBe(d2);
    expect(d1).toHaveLength(64);
  });

  it("computes M-09 physiological risk fallback and normalizes live survival-curve payloads", () => {
    const inp = {
      delta_v_kmh: 54.6,
      peak_g: 9.2,
      airway_compromised: true,
      severe_hemorrhage: true,
      unconscious_tbi: true,
      entrapped: false,
      rider_ejection: true,
      rollover: false,
      rakshak_response_min: 4.5,
      euclidean_eta_min: 14.0,
      secondary_transfer_min: 44.0,
      pitstop_eta_min: 8.5,
      chakadola_eta_min: 24.0,
    };
    const fb = computeClientM09Fallback(inp);
    expect(fb.activateMtp).toBe(true);
    expect(fb.oNegUnits).toBeGreaterThanOrEqual(2);
    expect(fb.gainPct).toBeGreaterThan(0);
    expect(fb.source).toBe("client_fallback");

    const live = normalizeM09Response(
      {
        syndromes: { occult_hemorrhage_prob: 0.78, evolving_tbi_prob: 0.84 },
        mtp_protocol: { activate_mtp: true, o_neg_prbc_units: 4, ffp_units: 4 },
        survival_at_60m: { absolute_gain: 0.236, optimal_pathway: "pitstop_8m" },
      },
      inp,
    );
    expect(live.source).toBe("live_m09");
    expect(live.occultHemorrhagePct).toBeCloseTo(78);
    expect(live.evolvingTbiPct).toBeCloseTo(84);
    expect(live.oNegUnits).toBe(4);
    expect(live.ffpUnits).toBe(4);
    expect(live.gainPct).toBeCloseTo(23.6);
    expect(live.optimalPathway).toBe("pitstop_8m");
  });

  it("matches definitive and 8-min airway pit-stop HFR targets and auto-selects active unpinned bay", () => {
    expect(doesRouteTargetHfr({ selected_optimal_hfr: "IN0410000009" }, "IN0410000009")).toBe(true);
    expect(doesRouteTargetHfr({ selected_hfr: "IN0410000022" }, "IN0410000022")).toBe(true);
    expect(
      doesRouteTargetHfr(
        { selected_optimal_hfr: "IN0410000009", stabilize_pitstop_hfr: "IN0410000214" },
        "IN0410000214",
      ),
    ).toBe(true);
    expect(doesRouteTargetHfr({ selected_optimal_hfr: "IN0410000009" }, "IN0410000001")).toBe(false);

    const counts = new Map<string, number>([["IN0410000009", 2]]);
    expect(pickInitialErHospital(null, SEED_HOSPITALS, counts)).toBe("IN0410000009");
    expect(pickInitialErHospital("IN0410000001", SEED_HOSPITALS, counts)).toBe("IN0410000001");
  });
});
