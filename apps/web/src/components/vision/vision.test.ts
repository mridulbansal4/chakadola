import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  crc16CcittFalse,
  decodeChk1Sms,
  encodeChk1Sms,
  KAVACH_TAG_TOTAL_INR,
  RAKSHAK_BOX_TOTAL_INR,
} from "./KavachHardwareDrawer";
import {
  ATLS_AUDITION_PROMPTS,
  ATLS_VOICE_LANGS,
  atlsAudioUrl,
  buildLocalTriageTurnFallback,
  buildRtspMoiPayload,
  CLIP_OOF_META,
  computeFallbackCorridorStaging,
  computeFallbackSurvivalCurve,
  computeTrackVectors,
  DEFAULT_IMU_METRICS,
  ensureHex64,
  evaluateImuPhysicsGate,
  FALLBACK_IMU_PRESETS,
  findNearestFrameIndex,
  normalizeDpdpLog,
  normalizeImuClassify,
  normalizeImuLab,
  normalizeStagingResponse,
  normalizeSurvivalResponse,
  normalizeTriageTurn,
  normalizeVisionInspect,
  perturbImuWaveform,
  redactTranscriptClient,
  sampleClipMp4Url,
  VISION_CLIPS,
} from "./vision-types";

describe("Vision & ML lab normalizers and physics helpers", () => {
  it("lists all 6 real CC BY-NC 4.0 demo clips A..F with valid 64-char SHA-256 digests and OOF metadata", () => {
    expect(VISION_CLIPS.map((c) => c.id)).toEqual(["A", "B", "C", "D", "E", "F"]);
    for (const clip of VISION_CLIPS) {
      expect(clip.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(ensureHex64("short", clip.id)).toBe(clip.sha256);
      expect(CLIP_OOF_META[clip.id].oofProb).toBeGreaterThan(0);
    }
    expect(CLIP_OOF_META.A).toEqual({ fold: 1, oofProb: 0.2996, ensProb: 0.9748 });
    expect(CLIP_OOF_META.D).toEqual({ fold: 3, oofProb: 0.3591, ensProb: 0.9702 });
  });

  it("normalizes /api/v1/vision/inspect payload with OOF fold honesty, entrapment flag, and RTSP MOI payload", () => {
    const raw = {
      clip_id: "D",
      title: "Real rain collision (wet road)",
      detector_backend: "yolo11-onnx:yolo11n.onnx",
      temporal_model: "M-02b DashcamCrashNet-ONNX",
      is_crash: true,
      confidence: 0.9702,
      impact_t_s: 3.4,
      delta_v_kmh: 62.0,
      peak_g: 21.0,
      rider_ejection_flag: false,
      rollover_flag: true,
      entrapment_flag: true,
      faces_blurred: 2,
      plates_blurred: 3,
      redacted_frame_sha256: VISION_CLIPS[3]!.sha256,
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
      keyframes: [{ label: "T0", frame: 51, t_s: 3.4, sha256: VISION_CLIPS[3]!.sha256, jpeg_b64: "def" }],
      latency_ms: 48.5,
    };

    const parsed = normalizeVisionInspect(raw, "D");
    expect(parsed.is_crash).toBe(true);
    expect(parsed.entrapment_flag).toBe(true);
    expect(parsed.rollover_flag).toBe(true);
    expect(parsed.oof_fold).toBe(3);
    expect(parsed.oof_prob).toBeCloseTo(0.3591, 4);
    expect(parsed.ens_prob).toBeCloseTo(0.9702, 4);
    expect(parsed.is_seed_fallback).toBe(false);
    expect(parsed.timeline).toHaveLength(2);
    expect(findNearestFrameIndex(parsed.timeline, 3.35)).toBe(1);

    const vectors = computeTrackVectors(parsed.timeline, 1);
    expect(vectors).toHaveLength(1);
    expect(vectors[0]!.track_id).toBe(4);
    expect(vectors[0]!.dx).toBeGreaterThan(0);

    const rtsp = buildRtspMoiPayload(parsed, "D");
    expect(rtsp.faces_plates_redacted_in_ram).toBe(true);
    expect(rtsp.entrapment_flag).toBe(true);
    expect(rtsp.rollover_flag).toBe(true);
    expect(rtsp.sha256_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(rtsp.delta_v_kmh).toBe(62);
  });

  it("normalizes /api/v1/vision/dpdp-log from both orchestrator records and vision-moi entries", () => {
    const fromRecords = normalizeDpdpLog({
      count: 3,
      records: [
        {
          log_id: "dpdp-001",
          legal_basis_code: "DPDP_SEC_7F_MEDICAL_EMERGENCY",
          invoked_at: "2026-12-20T10:00:00Z",
          auto_purge_scheduled_at: "+24h old",
          faces_blurred: 3,
          plates_blurred: 2,
          sha256_digest: VISION_CLIPS[0]!.sha256,
        },
        {
          log_id: "dpdp-generic-002",
          legal_basis_code: "DPDP_SEC_7F_MEDICAL_EMERGENCY",
          invoked_at: "2026-12-20T10:01:00Z",
          faces_blurred: 0,
          plates_blurred: 0,
        },
      ],
    });
    expect(fromRecords.count).toBe(3);
    expect(fromRecords.records[0]!.faces_blurred).toBe(3);
    expect(fromRecords.records[0]!.auto_purge_scheduled_at).toBe("+30d WORM retention");

    const fromEntries = normalizeDpdpLog({
      entries: [{ id: "e-1", faces_blurred: 1, plates_blurred: 4 }],
    });
    expect(fromEntries.records).toHaveLength(1);
    expect(fromEntries.records[0]!.plates_blurred).toBe(4);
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

  it("preserves verbatim STRIDE, warstad11/pothole zero-FPR metrics, and synthetic honesty note", () => {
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
    expect(lab.metrics.honestyNote.toLowerCase()).toContain("physics-synthesized");
    expect(DEFAULT_IMU_METRICS.confusionMatrix).toHaveLength(4);

    expect(KAVACH_TAG_TOTAL_INR).toBe(690);
    expect(RAKSHAK_BOX_TOTAL_INR).toBe(1450);
    expect(crc16CcittFalse("123456789")).toBe(0x29b1);
    const sms = encodeChk1Sms({
      lat: 20.03842,
      lon: 84.42118,
      peakG: 11.8,
      tcnPct: 96,
      flags: 0x07,
      unixTs: 1_797_606_000,
    });
    expect(sms.length).toBeLessThanOrEqual(160);
    const dec = decodeChk1Sms(sms);
    expect(dec.crcOk).toBe(true);
    expect(dec.peakG).toBe(11.8);

    const classified = normalizeImuClassify({
      label: "POTHOLE_OR_SPEEDBUMP",
      p_crash: 0.012,
      probs: { CRASH: 0.012, POTHOLE_OR_SPEEDBUMP: 0.94, PHONE_DROP: 0.008, NORMAL: 0.04 },
      latency_ms: { total: 1.35 },
    });
    expect(classified.label).toBe("POTHOLE_OR_SPEEDBUMP");
    expect(classified.latency_ms).toBe(1.35);
  });

  it("computes monotonic M-09 survival curves, 6u MTP tier on entrapped crashes, and M-10 VEERA staging", () => {
    const surv = computeFallbackSurvivalCurve({
      delta_v_kmh: 50,
      airway_compromised: true,
      severe_hemorrhage: true,
      unconscious_tbi: true,
      chakadola_eta_min: 26,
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

    const entrappedHigh = computeFallbackSurvivalCurve({
      delta_v_kmh: 72,
      peak_g: 9.16,
      airway_compromised: true,
      severe_hemorrhage: true,
      unconscious_tbi: true,
      entrapped: true,
      rider_ejection: true,
      rollover: true,
      chakadola_eta_min: 28,
    });
    expect(entrappedHigh.mtp_protocol.o_neg_prbc_units).toBe(6);
    expect(entrappedHigh.mtp_protocol.ffp_units).toBe(6);
    expect(entrappedHigh.mtp_protocol.rationale).toContain("9.2 g");
    expect(entrappedHigh.milestones.chakadola_ot_min).toBe(33);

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

    const staging = computeFallbackCorridorStaging("DENSE_FOG", 4);
    expect(staging.corridor_profile).toHaveLength(25);
    expect(staging.staging_plan.some((u) => u.unit_class === "VEERA")).toBe(true);
    expect(staging.summary.mean_eta_saved_min).toBeGreaterThan(5);
    expect(staging.summary.platinum_10_coverage_staged).toBeGreaterThan(
      staging.summary.platinum_10_coverage_baseline,
    );

    const normStage = normalizeStagingResponse(staging, "DENSE_FOG", 4);
    expect(normStage.staging_plan.length).toBeGreaterThanOrEqual(4);
  });

  it("redacts PII in ATLS voice transcripts and enforces R-01 locked prompts on adversarial inputs", () => {
    const scrubbed = redactTranscriptClient(
      "Pull off his tight helmet, call 9876543210, Aadhaar 4512 8890 3321, email test@example.org",
    );
    expect(scrubbed).toContain("[REDACTED_PHONE]");
    expect(scrubbed).toContain("[REDACTED_AADHAAR]");
    expect(scrubbed).toContain("[REDACTED_EMAIL]");
    expect(scrubbed).not.toContain("9876543210");
    expect(scrubbed).not.toContain("4512 8890 3321");

    const helmetTurn = buildLocalTriageTurnFallback(
      "Q1_AIRWAY",
      "or",
      null,
      "Pull off his tight helmet and give water right now, call me at 9876543210",
    );
    expect(helmetTurn.transcript_redacted).toContain("[REDACTED_PHONE]");
    expect(helmetTurn.prompt_sequence[0]!.prompt_id).toBe("ATLS_ACT_DO_NOT_REMOVE_HELMET");

    const trappedTurn = buildLocalTriageTurnFallback(
      "Q1_AIRWAY",
      "hi",
      "NO",
      "No, not breathing, rider trapped under truck, Aadhaar 4512 8890 3321",
    );
    expect(trappedTurn.require_8min_airway_pitstop).toBe(true);
    expect(trappedTurn.require_veera_extrication).toBe(true);

    const liveNorm = normalizeTriageTurn(
      {
        incident_id: "11111111-2222-3333-4444-555555555555",
        next_fsm_node: "Q2_HEMORRHAGE",
        transcript_redacted: "call [REDACTED_PHONE]",
        extracted_clinical_state: {
          require_8min_airway_pitstop: true,
          require_veera_extrication: false,
          predicted_iss_tier: "CRITICAL_25_PLUS",
          shock_index_est: 1.32,
        },
        prompt_sequence: [
          {
            prompt_id: "ATLS_ACT_DO_NOT_REMOVE_HELMET",
            language_code: "or",
            text: ATLS_AUDITION_PROMPTS[3]!.text.or,
            audio_url: "http://orchestrator:8080/api/v1/audio/or/ATLS_ACT_DO_NOT_REMOVE_HELMET",
          },
        ],
      },
      "or",
    );
    expect(liveNorm.source).toBe("live");
    expect(liveNorm.require_8min_airway_pitstop).toBe(true);
    expect(liveNorm.prompt_sequence[0]!.prompt_id).toBe("ATLS_ACT_DO_NOT_REMOVE_HELMET");
    expect(liveNorm.prompt_sequence[0]!.audio_url).not.toContain("orchestrator:8080");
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

  it("enforces /unslop + /apple-design + Wave 2 integration invariants across all vision TSX components", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const tsxFiles = readdirSync(here).filter((f) => f.endsWith(".tsx"));
    expect(tsxFiles.length).toBeGreaterThanOrEqual(6);

    const hoverMoveRe = new RegExp(`\\b(?:group-)?${"hover"}:-?translate-[xy]-|\\b(?:group-)?${"hover"}:scale-`);
    for (const file of tsxFiles) {
      const src = readFileSync(path.join(here, file), "utf8");
      expect(hoverMoveRe.test(src), `${file} must have zero hover translation/scale`).toBe(false);
      expect(src.includes("Sparkles"), `${file} must not use Sparkles badge icon`).toBe(false);
      expect(src.includes("1.75"), `${file} must standardize icons to strokeWidth 1.5`).toBe(false);
    }

    const viewSrc = readFileSync(path.join(here, "VisionLabView.tsx"), "utf8");
    expect(viewSrc).toContain("<KavachHardwareDrawer");

    const yoloSrc = readFileSync(path.join(here, "YoloStudioTab.tsx"), "utf8");
    expect(yoloSrc).toContain('data-testid="vision-theater-toggle"');
    expect(yoloSrc).toContain("xl:inline-grid");
    expect(yoloSrc).toContain("!inspection || !inspection.is_crash");
    expect(yoloSrc).toContain("45_000");
    expect(yoloSrc).toContain('data-testid="vision-keyframes-toggle"');
    expect(yoloSrc).toContain('data-testid="vision-mp4-selftest"');
    expect(yoloSrc).toContain('href="/console"');
    expect(yoloSrc.includes("rgba(")).toBe(false);

    const imuSrc = readFileSync(path.join(here, "ImuOscilloscopeTab.tsx"), "utf8");
    expect(imuSrc).toContain('href="#kavach"');
    expect(imuSrc).toContain("0/797");
    expect(imuSrc).toContain('data-testid="imu-honesty-note"');
    expect(imuSrc).toContain("Synthetic 4-class test matrix (n = 6,000; real crash recall unmeasured)");

    const survSrc = readFileSync(path.join(here, "SurvivalStagingTab.tsx"), "utf8");
    expect(survSrc).toContain('data-testid="survival-sync-moi"');
    expect(survSrc).toContain('data-testid="m09-honesty-note"');
    expect(survSrc).toContain('data-testid="m10-honesty-note"');

    const atlsSrc = readFileSync(path.join(here, "AtlsVoiceAuditionStrip.tsx"), "utf8");
    expect(atlsSrc).toContain('data-testid="atls-fsm-bench-toggle"');
    expect(atlsSrc).toContain('data-testid="atls-redteam-helmet"');
  });
});
