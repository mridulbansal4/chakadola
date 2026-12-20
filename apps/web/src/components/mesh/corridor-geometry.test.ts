import { describe, expect, it } from "vitest";
import type { LiveIncident, LiveRoute } from "@/lib/live-state";
import { SEED_HOSPITALS } from "@/lib/seed";
import {
  ais140XorChecksum,
  ATCS_JUNCTIONS,
  buildAis140EpbFrame,
  geodesicRing,
  haversineKm,
  nearestAtcsJunction,
  NH16_CHAINAGE_MARKERS,
  resolveTacticalVectors,
} from "./corridor-geometry";
import {
  computeClientM10Fallback,
  formatM10SummaryLine,
  normalizeM10Response,
} from "./corridor-staging";

describe("corridor-geometry tactical helpers", () => {
  it("computes closed geodesic mobilization rings and accurate NH-16 distances", () => {
    const ring = geodesicRing({ lat: 20.2314, lon: 85.7751 }, 1500, 24);
    expect(ring).toHaveLength(25);
    expect(ring[0]![0]).toBeCloseTo(ring[24]![0], 6);
    expect(ring[0]![1]).toBeCloseTo(ring[24]![1], 6);

    const distKm = haversineKm(NH16_CHAINAGE_MARKERS[0]!, NH16_CHAINAGE_MARKERS[NH16_CHAINAGE_MARKERS.length - 1]!);
    expect(distKm).toBeGreaterThan(95);
    expect(distKm).toBeLessThan(120);
  });

  it("resolves bypassed Euclidean clinic + 8-min airway pit-stop + optimal CoERS TPL vector", () => {
    const inc: LiveIncident = {
      incident_id: "11111111-2222-3333-4444-555555555555",
      position: { lat: 19.904, lon: 85.375 },
      status: "AMBULANCE_EN_ROUTE",
      chainage_nh: "NH-16 Km 364+200 LHS (Tangi)",
      trigger_sources: ["RTSP_MOI", "MOBILE_SOS"],
      predicted_iss_tier: "CRITICAL_25_PLUS",
      moi: { delta_v_kmh: 54.6, peak_g: 18.4, rider_ejection_flag: true },
      first_ts_ms: 1000,
      last_ts_ms: 2000,
    };
    const route: LiveRoute = {
      incident_id: inc.incident_id,
      decision: {
        euclidean_nearest_hfr: "IN0410000214",
        selected_optimal_hfr: "IN0410000009",
        stabilize_pitstop_hfr: "IN0410000214",
        survival_prob_euclidean: 0.41,
        survival_prob_chakadola: 0.78,
        bypass_reasons: ["LEVEL_4_CHC lacks CT & neurotrauma OT"],
      },
      polyline: [
        { lat: 19.904, lon: 85.375 },
        { lat: 19.9218, lon: 85.3941 },
        { lat: 20.2314, lon: 85.7751 },
      ],
      ts_ms: 2000,
    };

    const vec = resolveTacticalVectors(inc, route, SEED_HOSPITALS);
    expect(vec).not.toBeNull();
    expect(vec?.isDecided).toBe(true);
    expect(vec?.rejectedHospital?.hfr_id).toBe("IN0410000214");
    expect(vec?.pitstopHospital?.hfr_id).toBe("IN0410000214");
    expect(vec?.optimalHospital?.hfr_id).toBe("IN0410000009");
    expect(vec?.optimalLine).toHaveLength(3);
    expect(vec?.rejectedLine).toHaveLength(2);

    const junc = nearestAtcsJunction({ lat: 20.258, lon: 85.779 });
    expect(junc.id).toBe("BBSR-ATCS-KHANDAGIRI-J04");
    expect(Object.keys(ATCS_JUNCTIONS)).toEqual([
      "KHD-ATCS-KHORDHA-BYPASS-J01",
      "KHD-ATCS-JATNI-LINK-J02",
      "BBSR-ATCS-BARAMUNDA-J03",
      "BBSR-ATCS-KHANDAGIRI-J04",
      "BBSR-ATCS-JAYDEV-VIHAR-J05",
      "BBSR-ATCS-RASULGARH-J06",
      "BBSR-ATCS-PAHALA-J07",
      "CTC-ATCS-TRISULIA-J08",
    ]);
    expect(NH16_CHAINAGE_MARKERS.some((m) => m.shortLabel === "Rasulgarh km 78")).toBe(true);
    expect(NH16_CHAINAGE_MARKERS.some((m) => m.shortLabel.includes("Capital"))).toBe(false);
  });

  it("computes and normalizes M-10 Hawkes corridor staging plans with positive ETA savings", () => {
    const fb = computeClientM10Fallback([], [], "MONSOON_RAIN", 21);
    expect(fb.hotspots.length).toBeGreaterThanOrEqual(4);
    expect(fb.staging_plan.length).toBeGreaterThanOrEqual(3);
    expect(fb.summary.mean_eta_saved_min).toBeGreaterThan(0);
    expect(fb.summary.platinum_10_coverage_staged).toBeGreaterThanOrEqual(fb.summary.platinum_10_coverage_baseline);

    const normalized = normalizeM10Response(
      {
        model_id: "M-10 HawkesCorridorStagingSolver-v1",
        condition: "NIGHT_GLARE",
        hour_ist: 23,
        hotspots: [{ name: "Tangi km 26", km: 26, lat: 19.92, lon: 85.39, risk_intensity: 85, primary_hazard: "Glare" }],
        staging_plan: [
          {
            unit_id: "OD-108-ALS-005",
            unit_class: "ALS",
            from_lat: 20.2,
            from_lon: 85.66,
            to_lat: 19.95,
            to_lon: 85.41,
            target_sector: "Tangi km 26",
            baseline_eta_min: 16.4,
            staged_eta_min: 9.0,
            eta_saved_min: 7.4,
          },
        ],
        summary: {
          units_repositioned: 1,
          mean_eta_saved_min: 7.4,
          platinum_10_coverage_baseline: 42,
          platinum_10_coverage_staged: 78,
        },
      },
      fb,
    );
    expect(normalized.source).toBe("live");
    expect(normalized.hotspots[0]?.risk_intensity).toBeCloseTo(0.85, 2);
    expect(formatM10SummaryLine(normalized)).toBe("M-10 Hawkes staging · -7.4 min mean ETA · 78% Platinum-10 coverage");
  });

  it("seals Odisha STA AIS-140 $EPB frames with exact XOR checksum matching Rust ingestor", () => {
    const openapiBody =
      ",EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1";
    expect(ais140XorChecksum(openapiBody)).toBe(0x67);

    const frame = buildAis140EpbFrame({
      imei: "864209051128491",
      vrn: "OD05AW7721",
      lat: 20.048112,
      lon: 85.471204,
      speedKmh: 78.4,
      alertId: 19,
      dateDdmmyyyy: "18122026",
      timeHhmmss: "145812",
    });
    expect(frame.startsWith("$,EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,")).toBe(true);
    expect(frame.endsWith("*67")).toBe(true);
  });
});
