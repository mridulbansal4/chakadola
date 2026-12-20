import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ATLS_AUDITION_PROMPTS,
  ATLS_VOICE_LANGS,
  atlsAudioUrl,
  buildRtspMoiPayload,
  computeFallbackCorridorStaging,
  computeFallbackSurvivalCurve,
  computeTrackVectors,
  DEFAULT_IMU_METRICS,
  ensureHex64,
  evaluateImuPhysicsGate,
  FALLBACK_IMU_PRESETS,
  findNearestFrameIndex,
  normalizeImuClassify,
  normalizeImuLab,
  normalizeStagingResponse,
  normalizeSurvivalResponse,
  normalizeVisionInspect,
  perturbImuWaveform,
  sampleClipMp4Url,
  VISION_CLIPS,
} from "./vision-types";

describe("Vision & ML lab normalizers and physics helpers", () => {
  it("lists all 6 real CC BY-NC 4.0 demo clips A..F with valid 64-char SHA-256 digests", () => {
    expect(VISION_CLIPS.map((c) => c.id)).toEqual(["A", "B", "C", "D", "E", "F"]);
    for (const clip of VISION_CLIPS) {
      expect(clip.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(ensureHex64("short", clip.id)).toBe(clip.sha256);
    }
  });

  it("normalizes /api/v1/vision/inspect payload and builds valid RTSP MOI ingest payload", () => {
    const raw = {
      clip_id: "A",
      title: "Real daytime highway non-ego crash",
      detector_backend: "yolo11-onnx:yolo11n.onnx",
      temporal_model: "M-02b DashcamCrashNet-ONNX",
      is_crash: true,
      confidence: 0.91,
      impact_t_s: 3.4,
      delta_v_kmh: 46.2,
      peak_g: 7.4,
      rider_ejection_flag: false,
      rollover_flag: false,
      faces_blurred: 2,
      plates_blurred: 3,
      redacted_frame_sha256: VISION_CLIPS[0]!.sha256,
      timeline: [
        {
          idx: 0,
          frame: 0,
          t_s: 0.0,
          jpeg_b64: "abc",
          crash_prob: 0.08,
          flow_shock: 0.2,
          looming_score: 0.1,
          detections: [{ track_id: 4, cls: "car", conf: 0.89, box: [100, 120, 80, 50], speed_px_s: 15 }],
          redactions: [{ kind: "plate", box: [120, 155, 28, 12] }],
        },
        {
          idx: 1,
          frame: 51,
          t_s: 3.4,
          jpeg_b64: "def",
          crash_prob: 0.93,
          flow_shock: 1.8,
          looming_score: 1.4,
          detections: [{ track_id: 4, cls: "car", conf: 0.92, box: [124, 126, 84, 52], speed_px_s: 42 }],
          redactions: [],
        },
      ],
      keyframes: [{ label: "T0", frame: 51, t_s: 3.4, sha256: VISION_CLIPS[0]!.sha256, jpeg_b64: "def" }],
      latency_ms: 48.5,
    };

    const parsed = normalizeVisionInspect(raw, "A");
    expect(parsed.is_crash).toBe(true);
    expect(parsed.detector_backend).toBe("yolo11-onnx:yolo11n.onnx");
    expect(parsed.timeline).toHaveLength(2);
    expect(findNearestFrameIndex(parsed.timeline, 3.35)).toBe(1);

    const vectors = computeTrackVectors(parsed.timeline, 1);
    expect(vectors).toHaveLength(1);
    expect(vectors[0]!.track_id).toBe(4);
    expect(vectors[0]!.dx).toBeGreaterThan(0);

    const rtsp = buildRtspMoiPayload(parsed, "A");
    expect(rtsp.faces_plates_redacted_in_ram).toBe(true);
    expect(rtsp.sha256_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(rtsp.delta_v_kmh).toBe(46.2);
    expect(rtsp.lat).toBeGreaterThan(19);
    expect(rtsp.lon).toBeGreaterThan(85);
  });

  it("evaluates 4-stage IMU physics gate accurately on crash vs pothole vs phone drop", () => {
    const crashPreset = FALLBACK_IMU_PRESETS.find((p) => p.id === "crash_2w")!;
    const potholePreset = FALLBACK_IMU_PRESETS.find((p) => p.id === "stride_pothole")!;
    const dropPreset = FALLBACK_IMU_PRESETS.find((p) => p.id === "phone_drop")!;

    const crashGate = evaluateImuPhysicsGate(crashPreset.accel, crashPreset.gyro, 50);
    expect(crashGate.passed).toBe(true);
    expect(crashGate.checks.wake).toBe(true);
    expect(crashGate.checks.moving_before).toBe(true);
    expect(crashGate.checks.velocity_collapse).toBe(true);
    expect(crashGate.checks.post_stillness).toBe(true);

    const potholeGate = evaluateImuPhysicsGate(potholePreset.accel, potholePreset.gyro, 50);
    expect(potholeGate.passed).toBe(false);

    const dropGate = evaluateImuPhysicsGate(dropPreset.accel, dropPreset.gyro, 50);
    expect(dropGate.passed).toBe(false);

    const scaled = perturbImuWaveform(potholePreset, 1.4, 0.05);
    expect(scaled.accel).toHaveLength(200);
    expect(scaled.gyro).toHaveLength(200);
  });

  it("preserves verbatim STRIDE and warstad11/pothole zero-FPR metrics", () => {
    const lab = normalizeImuLab({});
    expect(lab.metrics.params).toBe(12676);
    expect(lab.metrics.int8Bytes).toBe(22604);
    expect(lab.metrics.stridePotholeWindows).toBe(47);
    expect(lab.metrics.stridePotholeFalseCrash).toBe(0);
    expect(lab.metrics.strideNormalWindows).toBe(597);
    expect(lab.metrics.strideNormalFalseCrash).toBe(0);
    expect(lab.metrics.strideAggressiveWindows).toBe(65);
    expect(lab.metrics.strideAggressiveFalseCrash).toBe(0);
    expect(lab.metrics.warstadTotalWindows).toBe(153);
    expect(lab.metrics.warstadFalseCrash).toBe(0);
    expect(DEFAULT_IMU_METRICS.confusionMatrix).toHaveLength(4);

    const classified = normalizeImuClassify({
      label: "POTHOLE_OR_SPEEDBUMP",
      p_crash: 0.012,
      probs: { CRASH: 0.012, POTHOLE_OR_SPEEDBUMP: 0.94, PHONE_DROP: 0.008, NORMAL: 0.04 },
      latency_ms: { total: 1.35 },
    });
    expect(classified.label).toBe("POTHOLE_OR_SPEEDBUMP");
    expect(classified.latency_ms).toBe(1.35);
  });

  it("computes monotonic M-09 Golden-Hour survival curves and M-10 NH-16 staging plans", () => {
    const surv = computeFallbackSurvivalCurve({
      delta_v_kmh: 50,
      airway_compromised: true,
      severe_hemorrhage: true,
      unconscious_tbi: true,
    });
    expect(surv.minutes).toHaveLength(31);
    expect(surv.curves.chakadola_pitstop_8m[0]).toBe(1);
    for (let i = 1; i < surv.minutes.length; i++) {
      expect(surv.curves.euclidean_double_transfer[i]!).toBeLessThanOrEqual(
        surv.curves.euclidean_double_transfer[i - 1]!,
      );
      expect(surv.curves.chakadola_direct_tpl[i]!).toBeLessThanOrEqual(
        surv.curves.chakadola_direct_tpl[i - 1]!,
      );
    }
    expect(surv.survival_at_60m.optimal_pathway).toBe("pitstop_8m");
    expect(surv.survival_at_60m.absolute_gain).toBeGreaterThan(0.1);
    expect(surv.mtp_protocol.activate_mtp).toBe(true);
    expect(surv.mtp_protocol.o_neg_prbc_units).toBe(4);

    const directSurv = computeFallbackSurvivalCurve({
      delta_v_kmh: 50,
      airway_compromised: false,
      severe_hemorrhage: true,
      unconscious_tbi: true,
    });
    expect(directSurv.survival_at_60m.optimal_pathway).toBe("direct_tpl");

    const normSurv = normalizeSurvivalResponse(surv, {
      delta_v_kmh: 50,
      airway_compromised: true,
      severe_hemorrhage: true,
      unconscious_tbi: true,
    });
    expect(normSurv.survival_at_60m.pitstop).toBeGreaterThan(normSurv.survival_at_60m.euclidean);

    const staging = computeFallbackCorridorStaging("MONSOON_RAIN", 22);
    expect(staging.corridor_profile).toHaveLength(25);
    expect(staging.corridor_profile[0]!.km).toBe(0);
    expect(staging.corridor_profile[24]!.km).toBe(96);
    expect(staging.summary.mean_eta_saved_min).toBeGreaterThan(5);
    expect(staging.summary.platinum_10_coverage_staged).toBeGreaterThan(
      staging.summary.platinum_10_coverage_baseline,
    );

    const normStage = normalizeStagingResponse(staging, "MONSOON_RAIN", 22);
    expect(normStage.staging_plan.length).toBeGreaterThanOrEqual(4);
  });

  it("wires .mp4 self-test URL and enforces byte-identical R-01 ATLS 4-language transcripts", () => {
    expect(sampleClipMp4Url("C")).toMatch(/\/api\/v1\/vision\/clips\/C\/mp4$/);
    expect(atlsAudioUrl("or", "ATLS_Q1_AIRWAY")).toMatch(/\/api\/v1\/audio\/or\/ATLS_Q1_AIRWAY$/);
    expect(ATLS_VOICE_LANGS.map((l) => l.code)).toEqual(["or", "ta", "hi", "en"]);

    const here = path.dirname(fileURLToPath(import.meta.url));
    const catalogPath = path.resolve(here, "../../../../../ai/prompts/atls_protocol.json");
    const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as {
      prompts: Record<string, { text: Record<string, string> }>;
    };

    expect(ATLS_AUDITION_PROMPTS).toHaveLength(4);
    for (const p of ATLS_AUDITION_PROMPTS) {
      const entry = catalog.prompts[p.id];
      expect(entry).toBeDefined();
      for (const lang of ATLS_VOICE_LANGS) {
        expect(p.text[lang.code]).toBe(entry!.text[lang.code]);
      }
    }
  });

  it("enforces /unslop + /apple-design redline invariants across all vision TSX components", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const tsxFiles = readdirSync(here).filter((f) => f.endsWith(".tsx"));
    expect(tsxFiles.length).toBeGreaterThanOrEqual(5);

    const hoverMoveRe = new RegExp(`\\b(?:group-)?${"hover"}:-?translate-[xy]-|\\b(?:group-)?${"hover"}:scale-`);
    for (const file of tsxFiles) {
      const src = readFileSync(path.join(here, file), "utf8");
      expect(hoverMoveRe.test(src), `${file} must have zero hover translation/scale`).toBe(false);
      expect(src.includes("Sparkles"), `${file} must not use Sparkles badge icon`).toBe(false);
      expect(src.includes("1.75"), `${file} must standardize icons to strokeWidth 1.5`).toBe(false);
    }

    const yoloSrc = readFileSync(path.join(here, "YoloStudioTab.tsx"), "utf8");
    expect(yoloSrc).toContain('data-testid="vision-theater-toggle"');
    expect(yoloSrc).toContain('data-testid="vision-keyframes-toggle"');
    expect(yoloSrc).toContain('data-testid="vision-mp4-selftest"');
    expect(yoloSrc).toContain('href="/console"');
  });
});
