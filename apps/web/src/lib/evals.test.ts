import { describe, expect, it } from "vitest";
import { normalizeEval } from "./evals";

const payload = {
  synthetic: true,
  strata: {
    DAY: { n_clips: 15, recall: 0.889, fpr: 0 },
    DENSE_FOG: { n_clips: 15, recall: 0.556, fpr: 0 },
    RURAL_DEAD_ZONE: {
      vision: "N/A - no camera; detection falls to phone IMU",
      imu_only_crash_recall: 0.9833,
      false_crash_rate_POTHOLE_OR_SPEEDBUMP: 0.0,
      false_crash_rate_PHONE_DROP: 0.01,
    },
  },
};

describe("normalizeEval", () => {
  it("maps DENSE_FOG onto the Fog row instead of an extra row", () => {
    const t = normalizeEval(payload);
    const fog = t.rows.find((r) => r.condition === "FOG");
    expect(fog?.measured).toBe(true);
    expect(fog?.metrics.recall).toBe(0.556);
    expect(t.rows.some((r) => r.condition === "DENSE_FOG")).toBe(false);
  });

  it("folds camera-less IMU-only metrics into recall / fpr with the reason as a note", () => {
    const rural = normalizeEval(payload).rows.find((r) => r.condition === "RURAL_DEAD_ZONE");
    expect(rural?.metrics.recall).toBe(0.9833);
    expect(rural?.metrics.fpr).toBe(0.01);
    expect(rural?.notes).toMatch(/no camera/);
  });

  it("never invents numbers for unmeasured conditions", () => {
    const t = normalizeEval({ strata: { DAY: { recall: 0.9 } } });
    expect(t.rows.find((r) => r.condition === "FOG")?.measured).toBe(false);
  });
});
