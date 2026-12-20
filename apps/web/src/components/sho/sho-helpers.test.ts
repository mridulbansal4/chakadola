import { describe, expect, it } from "vitest";
import {
  buildEntropyChecklist,
  computeCollectorEscalation,
  deriveJurisdictionDefaults,
  describeMvafBucket,
  resolveCaseEffectiveNowMs,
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

  it("synchronizes effective epoch with sandbox clock fast-forward (+18.5h)", () => {
    const t0Iso = "2026-12-20T00:00:00Z";
    const t0Ms = Date.parse(t0Iso);
    const synced = resolveCaseEffectiveNowMs(
      { crash_detected_at_utc: t0Iso, elapsed_unverified_hours: 18.5 },
      t0Ms + 5_000,
      18.5,
    );
    expect(synced - t0Ms).toBeGreaterThanOrEqual(18.5 * 3_600_000);
  });

  it("maps AIS140_PVT / AIS140_ALT and collapses GSM_2G_SMS + MOBILE_PWA_IMU into 1 MOBILE channel", () => {
    const pvt = buildEntropyChecklist(["AIS140_PVT", "GSM_2G_SMS", "MOBILE_PWA_IMU"], null, {
      receiving_hfr_id: "IN0410000001",
    });
    expect(pvt.channels.find((c) => c.id === "ais140")?.present).toBe(true);
    expect(pvt.channels.find((c) => c.id === "cell_lac_112")?.present).toBe(true);
    // Routed hospital without EMS_ARRIVAL stays pending so checkmark count matches orthogonalCount (2)
    expect(pvt.channels.find((c) => c.id === "geo_108")?.present).toBe(false);
    expect(pvt.orthogonalCount).toBe(2);
    expect(pvt.quorumMet).toBe(true);
  });

  it("honors post-3h inter_ps_transfer.to_ps_code handoff in deriveJurisdictionDefaults", () => {
    const baseCase = {
      case_id: "aa11bb22-3333-4000-8000-000000000009",
      jurisdiction_ps_code: "OD-PS-KHD-TANGI",
      edar_victim_id: null,
      inter_ps_transfer: {
        from_ps_code: "OD-PS-KHD-TANGI",
        to_ps_code: "OD-PS-CTC-LALBAG",
        handoff_lock_until_utc: "2026-12-20T03:00:00Z",
      },
    };
    const pre3h = deriveJurisdictionDefaults(
      baseCase,
      "OD-POL-SHO-CTC-009",
      Date.parse("2026-12-20T01:30:00Z"),
    );
    expect(pre3h.handoffUnlocked).toBe(false);
    expect(pre3h.districtCode).toBe("KHD");
    expect(pre3h.defaultOfficerId).toBe("OD-POL-SHO-KHD-014");

    const post3h = deriveJurisdictionDefaults(
      baseCase,
      "OD-POL-SHO-CTC-009",
      Date.parse("2026-12-20T03:15:00Z"),
    );
    expect(post3h.handoffUnlocked).toBe(true);
    expect(post3h.districtCode).toBe("CTC");
    expect(post3h.defaultOfficerId).toBe("OD-POL-SHO-CTC-009");
  });
});
