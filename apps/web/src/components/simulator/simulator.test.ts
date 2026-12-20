import { describe, expect, it } from "vitest";
import { isTrustedPwaMessage, resolvePwaOrigin } from "@/components/bystander/BystanderView";
import { ApiError, describeError } from "@/lib/api";
import { SCB_HFR } from "./ChaosToggle";
import { normalizeInspectKeyframes } from "./ForensicKeyframesBar";
import { formatBypassReasons } from "./LanePanel";
import { humanizeStepLabel } from "./Timeline";
import { DEFAULT_CHAOS_FAULTS } from "./use-replay";

describe("simulator chaos defaults, bypass formatting, forensic keyframes & replay timeout errors", () => {
  it("starts with all three chaos fault injections inactive", () => {
    expect(DEFAULT_CHAOS_FAULTS).toEqual({
      ctDown: false,
      cut4g: false,
      airwayPitstop: false,
    });
  });

  it("targets SCB Medical College Cuttack HFR ID for CT outage injection", () => {
    expect(SCB_HFR).toBe("IN0410000001");
  });

  it("distinguishes a 504 request timeout from an unreachable gateway", () => {
    const timeoutErr = new ApiError("Request timed out after 25s", 504);
    const offlineErr = new ApiError("Gateway unreachable", null);
    expect(timeoutErr.unreachable).toBe(false);
    expect(describeError(timeoutErr)).toBe("Request timed out after 25s");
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
