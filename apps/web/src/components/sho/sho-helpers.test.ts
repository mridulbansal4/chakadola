import { describe, expect, it } from "vitest";
import {
  buildEntropyChecklist,
  computeCollectorEscalation,
  deriveJurisdictionDefaults,
  describeMvafBucket,
} from "./sho-helpers";

describe("sho-helpers", () => {
  it("derives district-matched SHO officer and eDAR IDs for Khordha and Cuttack PS", () => {
    const khd = deriveJurisdictionDefaults({
      case_id: "ab12cd34-5678-4000-8000-000000000001",
      jurisdiction_ps_code: "OD-PS-KHD-TANGI",
      edar_victim_id: null,
    });
    expect(khd.districtCode).toBe("KHD");
    expect(khd.defaultOfficerId).toBe("OD-POL-SHO-KHD-014");
    expect(khd.defaultEdarId).toBe("EDAR-OD-KHD-AB12CD");

    // Saved officer from another district is replaced so PS_JURISDICTION_LOCK is respected
    const ctc = deriveJurisdictionDefaults(
      {
        case_id: "ff99ee88-1111-4000-8000-000000000002",
        jurisdiction_ps_code: "OD-PS-CTC-LALBAG",
        edar_victim_id: "EDAR-EXISTING-1",
      },
      "OD-POL-SHO-KHD-014",
    );
    expect(ctc.districtCode).toBe("CTC");
    expect(ctc.defaultOfficerId).toBe("OD-POL-SHO-CTC-014");
    expect(ctc.defaultEdarId).toBe("EDAR-EXISTING-1");
  });

  it("classifies VAHAN MVAF buckets accurately", () => {
    expect(describeMvafBucket("INSURED", "GIC-NIACL-190").tone).toBe("ready");
    expect(describeMvafBucket("HIT_AND_RUN").tone).toBe("urgent");
    expect(describeMvafBucket("UNINSURED").tone).toBe("info");
  });

  it("computes Clause 7.9 T+18h / T+30h District Collector escalation geometry", () => {
    const h = 3_600_000;
    const std = computeCollectorEscalation(24 * h, 20 * h);
    expect(std.escalationHour).toBe(18);
    expect(std.remainingFractionAtEscalation).toBeCloseTo(0.25);
    expect(std.escalated).toBe(false);

    const late = computeCollectorEscalation(24 * h, 4 * h);
    expect(late.escalated).toBe(true);
  });

  it("evaluates physical entropy checklist without inventing sensor channels", () => {
    const res = buildEntropyChecklist(["RTSP_MOI", "AIS140_EPB"], null, {
      orthogonal_sources: ["VISION", "AIS140"],
      quorum_met: true,
    });
    expect(res.quorumMet).toBe(true);
    expect(res.channels.find((c) => c.id === "rtsp_moi")?.present).toBe(true);
    expect(res.channels.find((c) => c.id === "ais140")?.present).toBe(true);
    expect(res.channels.find((c) => c.id === "cell_lac_112")?.present).toBe(false);
  });
});
