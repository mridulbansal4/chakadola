import { describe, expect, it } from "vitest";
import { countUniqueRealNegativeWindows, formatFailureBreakdown } from "@/components/benchmarks/BenchmarksView";
import { isTrustedPwaMessage, resolvePwaOrigin } from "@/components/bystander/BystanderView";
import { ApiError, describeError } from "@/lib/api";
import { normalizeEval } from "@/lib/evals";
import { AIIMS_HFR, KIMS_HFR, primaryLevel1HfrForClip, SCB_HFR } from "./ChaosToggle";
import { normalizeInspectKeyframes } from "./ForensicKeyframesBar";
import { formatBypassReasons } from "./LanePanel";
import { PREVIEW_BY_CLIP } from "./SimulatorView";
import { humanizeStepLabel } from "./Timeline";
import { buildReplayPayload, DEFAULT_CHAOS_FAULTS } from "./use-replay";

describe("simulator chaos defaults, bypass formatting, forensic keyframes, Rule 02 evals & bystander security", () => {
  it("starts with all three chaos fault injections inactive", () => {
    expect(DEFAULT_CHAOS_FAULTS).toEqual({
      ctDown: false,
      cut4g: false,
      airwayPitstop: false,
    });
  });

  it("maps each clip to its primary Level-1 HFR so CT outage forces live failover", () => {
    expect(SCB_HFR).toBe("IN0410000001");
    expect(primaryLevel1HfrForClip("A").hfrId).toBe(AIIMS_HFR);
    expect(primaryLevel1HfrForClip("B").hfrId).toBe(AIIMS_HFR);
    expect(primaryLevel1HfrForClip("D").hfrId).toBe(AIIMS_HFR);
    expect(primaryLevel1HfrForClip("C").hfrId).toBe(KIMS_HFR);
    expect(primaryLevel1HfrForClip("E").hfrId).toBe(SCB_HFR);
  });

  it("passes structured chaos flags targeting the clip Level-1 HFR without hijacking clip_id", () => {
    const payloadA = buildReplayPayload(
      { clip_id: "A", scenario: "rear_end" },
      { ctDown: true, cut4g: true, airwayPitstop: true },
      "or",
    );
    expect(payloadA.clip_id).toBe("A");
    expect(payloadA.cadp_clip_id).toBe("A");
    expect(payloadA.chaos).toEqual({
      ct_down: [AIIMS_HFR],
      cut_4g: true,
      airway_pitstop: true,
    });

    const payloadC = buildReplayPayload(
      { clip_id: "C", scenario: "night_glare" },
      { ctDown: true, cut4g: false, airwayPitstop: false },
      "or",
    );
    expect(payloadC.clip_id).toBe("C");
    expect(payloadC.chaos).toEqual({
      ct_down: [KIMS_HFR],
      cut_4g: false,
      airway_pitstop: false,
    });
  });

  it("keeps every pre-run preview timeline strictly ascending in t_min (T+02:48 before T+10:00+)", () => {
    for (const [clipId, baseline] of Object.entries(PREVIEW_BY_CLIP)) {
      for (const lane of [baseline.legacy, baseline.chakadola]) {
        for (let i = 1; i < lane.timeline.length; i++) {
          expect(
            lane.timeline[i]!.t_min,
            `Clip ${clipId} timeline step ${i} must not jump backwards`,
          ).toBeGreaterThanOrEqual(lane.timeline[i - 1]!.t_min);
        }
      }
    }
  });

  it("distinguishes a 504 request timeout from an unreachable gateway", () => {
    const timeoutErr = new ApiError("Request timed out after 45s", 504);
    const offlineErr = new ApiError("Gateway unreachable", null);
    expect(timeoutErr.unreachable).toBe(false);
    expect(describeError(timeoutErr)).toBe("Request timed out after 45s");
    expect(offlineErr.unreachable).toBe(true);
    expect(describeError(offlineErr)).toMatch(/Gateway offline/);
  });

  it("formats raw BYPASSED_IN041... router strings into grouped human-readable clinic audits", () => {
    const audit = formatBypassReasons([
      "BYPASSED_IN0410000182_O_NEG_LT_2",
      "BYPASSED_IN0410000182_CT_DOWN",
      "BYPASSED_IN0410000241_OT_UNAVAILABLE",
    ]);
    expect(audit).not.toBeNull();
    expect(audit?.clinicCount).toBe(2);
    expect(audit?.summaryText).toBe("Bypassed 2 nearer clinics (O-neg < 2u, CT offline)");
    expect(audit?.entries).toEqual([
      { facility: "Khordha DHH", reasons: ["O-neg < 2u", "CT offline"] },
      { facility: "Jatni CHC", reasons: ["no trauma OT"] },
    ]);
  });

  it("humanises auto-title-cased SSE simulator step labels cleanly", () => {
    expect(humanizeStepLabel("Atls Turn")).toBe("ATLS turn");
    expect(humanizeStepLabel("Crash Verified")).toBe("Crash verified");
    expect(humanizeStepLabel("Pm Rahat Dossier")).toBe("PM-RAHAT dossier drafted");
    expect(humanizeStepLabel("Chaos Cut 4G")).toBe("Chaos fault: 4G cut → CHK1 2G SMS fallback (R-07)");
    expect(humanizeStepLabel("Chaos 4G Cut 2G Sms Fallback")).toBe(
      "Chaos fault: 4G cut → CHK1 2G SMS fallback (R-07)",
    );
    expect(humanizeStepLabel("Chaos Airway Compromised")).toBe(
      "Chaos fault: airway obstruction → 8m CHC pit-stop",
    );
    expect(humanizeStepLabel("Mobile Sms Fallback")).toBe("Mobile SMS Fallback");
    expect(humanizeStepLabel("Definitive care: AIIMS Bhubaneswar")).toBe("Definitive care: AIIMS Bhubaneswar");
  });

  it("normalises /api/v1/vision/inspect keyframes and DPDP redaction counts", () => {
    const parsed = normalizeInspectKeyframes(
      {
        clip_id: "A",
        detector_backend: "yolo11-onnx:yolo11n.onnx",
        temporal_model: "M-02b DashcamCrashNet-v1",
        is_crash: true,
        confidence: 0.91,
        faces_blurred: 2,
        plates_blurred: 1,
        redacted_frame_sha256: "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
        keyframes: [
          { label: "T-2.0s", t_s: 0.5, jpeg_b64: "/9j/4AAQ", sha256: "1111222233334444" },
          { label: "T0", t_s: 2.5, jpeg_b64: "data:image/jpeg;base64,/9j/4AAQ" },
        ],
      },
      "B",
    );
    expect(parsed.clipId).toBe("A");
    expect(parsed.detectorBackend).toBe("yolo11-onnx:yolo11n.onnx");
    expect(parsed.facesBlurred).toBe(2);
    expect(parsed.platesBlurred).toBe(1);
    expect(parsed.keyframes).toHaveLength(2);
    expect(parsed.keyframes[0]?.imageSrc).toBe("data:image/jpeg;base64,/9j/4AAQ");
    expect(parsed.keyframes[1]?.imageSrc).toBe("data:image/jpeg;base64,/9j/4AAQ");
  });

  it("parses overall_vision_oof, evaluation_protocol, missed vs false-alarm breakdowns, and 0/797 unique negatives", () => {
    const table = normalizeEval({
      synthetic: false,
      dataset: "qutegocentric/Australian_Roads_Dashcam_Driving",
      license: "CC BY-NC 4.0",
      method: {
        evaluation_protocol: "Strict 5-Fold Stratified Out-of-Fold CV (zero clip overlap per fold)",
      },
      overall_vision_oof: {
        n_clips: 58,
        n_crash: 17,
        n_non_crash: 41,
        tp: 8,
        fn: 9,
        fp: 5,
        tn: 36,
        recall: 0.471,
        precision: 0.615,
        fpr: 0.122,
        roc_auc: 0.6671,
        failures: ["Crash/a.mp4: missed crash", "Normal/b.mp4: false alarm"],
      },
      strata: {
        DENSE_FOG: {
          n_clips: 0,
          status: "N/A — no fog-labeled clips available",
        },
      },
    });
    expect(table.evaluation_protocol).toContain("5-Fold Stratified Out-of-Fold");
    expect(table.overall_vision_oof?.n_clips).toBe(58);
    expect(table.overall_vision_oof?.recall).toBe(0.471);
    expect(table.overall_vision_oof?.roc_auc).toBe(0.6671);
    expect(table.rows.find((r) => r.condition === "FOG")?.notes).toMatch(/no fog-labeled clips/);

    const dayFailures = [
      ...Array.from({ length: 6 }, (_, i) => `Crash/${i}.mp4: missed crash`),
      ...Array.from({ length: 5 }, (_, i) => `Near Crash/${i}.mp4: false alarm`),
    ];
    expect(formatFailureBreakdown(dayFailures, 6, 5)).toBe("6 missed · 5 false alarms");
    expect(formatFailureBreakdown(["Crash/1.mp4: missed crash", "Crash/2.mp4: missed crash"], 2, 0)).toBe(
      "2 missed crashes",
    );

    const unique = countUniqueRealNegativeWindows([
      { id: "stride-pothole", windows: 47, fusedFalseCrash: 0 },
      { id: "stride-normal", windows: 597, fusedFalseCrash: 0 },
      { id: "stride-aggressive", windows: 65, fusedFalseCrash: 0 },
      { id: "warstad-austin", windows: 153, fusedFalseCrash: 0 },
    ]);
    expect(unique).toEqual({ uniqueWindows: 797, uniqueFusedFalseCrashes: 0 });
  });

  it("enforces SEC-09 strict postMessage origin and source window locking on /bystander", () => {
    expect(resolvePwaOrigin("http://localhost:3001/", "http://localhost:3000")).toBe("http://localhost:3001");
    expect(resolvePwaOrigin("/pwa", "https://console.chakadola.in")).toBe("https://console.chakadola.in");

    const fakeWinA = { name: "iframe-a" };
    const fakeWinB = { name: "attacker-b" };
    expect(isTrustedPwaMessage({ origin: "http://localhost:3001", source: fakeWinA }, "http://localhost:3001", fakeWinA)).toBe(true);
    expect(isTrustedPwaMessage({ origin: "https://evil.example", source: fakeWinA }, "http://localhost:3001", fakeWinA)).toBe(false);
    expect(isTrustedPwaMessage({ origin: "http://localhost:3001", source: fakeWinB }, "http://localhost:3001", fakeWinA)).toBe(false);
  });
});
