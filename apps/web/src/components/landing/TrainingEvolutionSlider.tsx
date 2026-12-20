"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { animate, type AnimationPlaybackControls, useMotionValue, useReducedMotion } from "motion/react";
import Link from "next/link";
import React, {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

export interface TrainingCardLink {
  label: string;
  href: string;
}

export interface TrainingEvolutionCard {
  step: string;
  title: string;
  category: string;
  metricCallout: string;
  whatChanged: string;
  conclusion: string;
  links: readonly TrainingCardLink[];
}

/**
 * Apple WWDC Designing Fluid Interfaces (§9) progressive boundary resistance.
 */
export function appleRubberband(overshoot: number, dimension: number, constant = 0.55): number {
  if (dimension <= 0 || overshoot === 0) return 0;
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * Apple WWDC Designing Fluid Interfaces (§6) exponential-decay momentum projection.
 */
export function appleProject(initialVelocityPxPerSec: number, decelerationRate = 0.994): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Verbatim CoERS Rule 02 evaluation constants locked byte-for-byte to
 * data/models/stratified_eval.json, data/models/dashcam_crash_net.metrics.json,
 * and data/models/crash_imu_tcn.metrics.json.
 */
export const TRAINING_METRICS_LOCK = {
  visionStubRecall: 0.0,
  visionStubDetected: 0,
  visionTotalClips: 58,
  visionCrashClips: 17,
  visionNonCrashClips: 41,
  visionOofTp: 8,
  visionOofFn: 9,
  visionOofFp: 5,
  visionOofTn: 36,
  visionOofRecallExact: 0.4706,
  visionOofRecallRounded: 0.471,
  visionOofRecallPct: "47.1%",
  visionOofMissedPct: "52.9%",
  visionDayRecall: 0.5,
  visionDayFpr: 0.25,
  visionNightRecall: 0.333,
  visionNightFpr: 0.0,
  visionRainRecall: 0.5,
  visionRainFpr: 0.0,
  visionLatencyP50Ms: 9887.2,
  visionOnnxHeadLatencyP50Ms: 5.559,
  yolo11nBytes: 10720228,
  dashcamCrashNetBytes: 359268,
  imuTcnInt8Bytes: 22604,
  imuTcnParams: 12676,
  stridePotholeWindows: 47,
  stridePotholeFalsePositives: 0,
  strideNormalWindows: 597,
  strideNormalFalsePositives: 0,
  imuSynthFusedRecall: 0.978,
  imuRuralDeadZoneRecall: 0.9833,
  imuInt8Accuracy: 0.9935,
  atlsLockedWavCount: 64,
  redTeamPrompts: 184,
  clinicalHallucinations: 0,
  pmRahatNationalTimeoutPct: 19.3,
  rahVeerRewardInr: 25000,
} as const;

export const TRAINING_EVOLUTION_CARDS: readonly TrainingEvolutionCard[] = [
  {
    step: "01",
    title: "01 · Vision upgrade: 0.0% stub → 47.1% 5-fold OOF ONNX",
    category: "M-01 YOLO11n + M-02b DashcamCrashNet",
    metricCallout: "8/17 real crashes · 9887.2 ms p50",
    whatChanged:
      "Replaced naive fixed-CCTV HSV motion heuristics (0/17 crashes on moving cameras) with YOLO11n (10.72 MB) + Farnebäck dense optical-flow kinematics (Δv, looming divergence, curl) + M-02b DashcamCrashNet (350.8 KB ONNX).",
    conclusion:
      "Evaluated via strict 5-Fold Stratified Out-of-Fold CV across 58 real Australian_Roads_Dashcam_Driving (CC BY-NC 4.0) clips: 47.1% overall recall (8/17; 0.4706), 50.0% Day, 50.0% Monsoon Rain, 33.3% Night Glare (5.559 ms ONNX head; 9887.2 ms 4-thread clip e2e p50).",
    links: [{ label: "Inspect in vision studio", href: "/vision" }],
  },
  {
    step: "02",
    title: "02 · Failure-mode honesty → 4-sensor entropy quorum (R-05)",
    category: "CoERS Rule 02 · Multi-modal fusion",
    metricCallout: "52.9% subtle miss · ≥2 sensor gate",
    whatChanged:
      "Even after training M-02b out-of-fold, 52.9% (9/17) of subtle distant collisions are missed and daytime hard-braking produces 25.0% visual FPR (5/20), while Night Glare and Monsoon Rain hold 0.0% FPR.",
    conclusion:
      "Architectural conclusion: single-camera vision must never fail silently or unlock cashless funds alone. CHAKADOLA enforces ≥2 orthogonal physical sensors (RTSP Vision, AIS-140 $EPB, 1D-TCN IMU, 865 MHz LoRa) for auto-green pre-auth (R-05).",
    links: [{ label: "Audit Rule 02 benchmarks", href: "/benchmarks" }],
  },
  {
    step: "03",
    title: "03 · Pothole immunity: 22.6 KB INT8 1D-TCN + STRIDE calibration",
    category: "M-03 Smartphone & beacon physics gate",
    metricCallout: "0 / 47 STRIDE pothole FPR (0.0%)",
    whatChanged:
      "Trained a dilated causal 1D-TCN (22.6 KB INT8 ONNX, 12,676 params) on 7-channel 50 Hz IMU + acoustic RMS and paired it with a 4-stage post-shock immobility gate calibrated on 47 held-out real STRIDE harsh-braking & pothole traces.",
    conclusion:
      "Achieves 0 / 47 (0.0%) real STRIDE pothole false positives and 0 / 597 normal-drive false crashes alongside 97.8% fused synthetic crash recall (98.3% rural IMU-only slice; 99.35% INT8 accuracy; real-world crash recall honestly marked unmeasured).",
    links: [{ label: "Open 1D-TCN oscilloscope", href: "/vision?tab=imu" }],
  },
  {
    step: "04",
    title: "04 · Routing math: M-09 peri-urban 58m → 24m & Tangi 8m pit-stop",
    category: "Rust M-08 solver + M-09 hazard + M-10 Hawkes",
    metricCallout: "31% → 89% M-09 peri-urban S(t)",
    whatChanged:
      "Rejected shortest-distance 108 routing after corridor audits showed 98.1% of highway clinics lack full CT + Neuro + O-Neg readiness, turning nearest-PHC drop-offs into fatal secondary transfers.",
    conclusion:
      "Built the <4 ms Rust M-08 Capacitated Survival Solver (enforcing an 8-min CHC Airway Pit-Stop at Tangi CHC whenever airway ≠ PATENT, R-02: 150.5m → 120.5m on live Clip B) + M-09 Hazard Engine + M-10 Hawkes Staging, raising 60-min peri-urban severe TBI survival from 31% to 89%.",
    links: [{ label: "Run live Tangi 2W replay", href: "/simulator?clip=B&run=1" }],
  },
  {
    step: "05",
    title: "05 · Zero-hallucination clinical lock (R-01) & RAM-only DPDP redaction",
    category: "LangGraph ATLS FSM · DPDP Sec 7(f)",
    metricCallout: "64 ATLS WAVs · 0 / 184 hallucinations",
    whatChanged:
      "Banned free-form LLM medical chat so generative models can never improvise dangerous cervical-spine or airway instructions under noisy roadside chaos.",
    conclusion:
      "Gemini 2.5 Flash is restricted to LiveSlotSchema (temperature=0.0, extra=\"forbid\") selecting strictly from 64 pre-audited Odia/Tamil/Hindi/English ATLS WAVs (0 hallucinations across 184 red-team prompts), while RFC 7578 video uploads blur in RAM with 0 /tmp disk spills.",
    links: [{ label: "Test 4-language ATLS coach", href: "/bystander" }],
  },
  {
    step: "06",
    title: "06 · Statutory closure: <90s PM-RAHAT & Zero-PII Rah-Veer",
    category: "RFC 6962 Merkle · BSA Sec 63 · Ed25519",
    metricCallout: "<1 ms PDF 1.4 · 0 bytes bystander PII",
    whatChanged:
      "Targeted the 19.3% national PM-RAHAT 24-hour police eDAR timeout cliff (4,332 / 22,481 claims lost) and the Clause 7.1 Good Samaritan PII disclosure deterrent.",
    conclusion:
      "Engineered an append-only Rust RFC 6962 SHA-256 Merkle ledger + zero-dependency <1 ms (114 µs) PDF 1.4 BSA 2023 Sec 63 court certificate generator, plus per-incident non-exportable WebCrypto Ed25519 handshakes logging SHA-256(pk_B) only for ₹25,000 DBT.",
    links: [
      { label: "Open SHO eDAR desk", href: "/sho" },
      { label: "Verify Merkle & BSA PDF", href: "/audit" },
    ],
  },
] as const;

function CardVisualPlate({ step }: { step: string }) {
  if (step === "01") {
    return (
      <div className="rounded-[20px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] p-4 text-[var(--stage-obsidian-ink)]">
        <div className="flex items-center justify-between font-mono tabular text-xs text-[var(--stage-obsidian-muted)]">
          <span>5-fold stratified OOF recall (N=58)</span>
          <span className="text-[var(--stage-obsidian-ink)]">8 / 17 crashes</span>
        </div>
        <div className="mt-3.5 space-y-2.5">
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-[var(--stage-obsidian-muted)]">Naive HSV / fixed-CCTV stub</span>
              <span className="text-[var(--stage-obsidian-muted)]">0.0% (0/17)</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-[var(--stage-obsidian-elevated)]">
              <div className="h-full w-[2%] rounded-pill bg-[var(--stage-obsidian-muted)]" />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-[var(--stage-obsidian-ink)]">YOLO11n + M-02b DashcamCrashNet</span>
              <span className="font-medium text-[var(--accent-gemini-sky)]">47.1% (8/17)</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-[var(--stage-obsidian-elevated)]">
              <div className="h-full w-[47.1%] rounded-pill bg-[var(--accent-gemini-sky)]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--stage-obsidian-border)] pt-2.5 font-mono tabular text-[11px] text-[var(--stage-obsidian-muted)]">
            <span>Day 50.0% · Rain 50.0%</span>
            <span>5.56 ms head · 9887.2 ms e2e p50</span>
          </div>
        </div>
      </div>
    );
  }

  if (step === "02") {
    return (
      <div className="rounded-[20px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] p-4 text-[var(--stage-obsidian-ink)]">
        <div className="flex items-center justify-between border-b border-[var(--stage-obsidian-border)] pb-2.5 font-mono tabular text-xs">
          <span className="text-[var(--stage-obsidian-muted)]">Orthogonal physical quorum (R-05)</span>
          <span className="text-[var(--logo-gold-hi)]">≥ 2 sensors</span>
        </div>
        <div className="divide-y divide-[var(--stage-obsidian-border)] font-mono tabular text-xs">
          <div className="flex items-center justify-between py-1.5">
            <span className="text-[var(--stage-obsidian-ink)]">01 · RTSP Vision</span>
            <span className="text-[var(--stage-obsidian-muted)]">47.1% OOF · 25.0% Day FPR</span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-[var(--stage-obsidian-ink)]">02 · AIS-140 $EPB</span>
            <span className="text-[var(--stage-obsidian-muted)]">TCP :9140 · 4 µs</span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-[var(--stage-obsidian-ink)]">03 · 1D-TCN IMU</span>
            <span className="text-[var(--stage-obsidian-muted)]">50 Hz · 0 / 47 FPR</span>
          </div>
          <div className="flex items-center justify-between pt-1.5">
            <span className="text-[var(--stage-obsidian-ink)]">04 · 865 MHz LoRa</span>
            <span className="text-[var(--stage-obsidian-muted)]">Dead-zone relay</span>
          </div>
        </div>
      </div>
    );
  }

  if (step === "03") {
    return (
      <div className="rounded-[20px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] p-4 text-[var(--stage-obsidian-ink)]">
        <div className="flex items-center justify-between font-mono tabular text-xs">
          <span className="text-[var(--stage-obsidian-muted)]">M-03 1D-TCN (22,604 B INT8)</span>
          <span className="font-medium text-[var(--logo-gold-hi)]">0 / 47 STRIDE FPR</span>
        </div>
        <svg viewBox="0 0 260 64" aria-hidden="true" className="mt-2.5 block h-auto w-full">
          <path
            d="M 4 44 L 34 43 L 48 21 L 58 52 L 68 42 L 112 43 L 256 43"
            fill="none"
            stroke="var(--stage-obsidian-muted)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <path
            d="M 4 36 L 76 34 L 94 8 L 106 56 L 118 12 L 134 36 L 256 36"
            fill="none"
            stroke="var(--accent-gemini-sky)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <div className="mt-2 flex items-center justify-between border-t border-[var(--stage-obsidian-border)] pt-2 font-mono tabular text-[11px] text-[var(--stage-obsidian-muted)]">
          <span>Peak 2.35 g bumps rejected</span>
          <span className="text-[var(--stage-obsidian-ink)]">97.8% / 98.3% synth recall</span>
        </div>
      </div>
    );
  }

  if (step === "04") {
    return (
      <div className="rounded-[20px] border border-border-subtle bg-surface-subtle p-4">
        <div className="flex items-center justify-between font-mono tabular text-xs text-ink-muted">
          <span>M-09 peri-urban 60-min TBI curve</span>
          <span className="text-ink">&lt;4 ms Rust solve</span>
        </div>
        <div className="mt-3.5 space-y-2.5">
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-ink-muted">Peri-urban double-transfer (58m)</span>
              <span className="text-p1">Ps 31%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-chip">
              <div className="h-full w-[31%] rounded-pill bg-p1" />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-ink">M-08 peri-urban curve (24m)</span>
              <span className="font-medium text-p3">Ps 89%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-clip rounded-pill bg-chip">
              <div className="h-full w-[89%] rounded-pill bg-p3" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-border-subtle pt-2 font-mono tabular text-[11px] text-ink-muted">
            <span>Live Clip B long-haul (Tangi CHC 8m)</span>
            <span>150.5m → 120.5m</span>
          </div>
        </div>
      </div>
    );
  }

  if (step === "05") {
    return (
      <div className="rounded-[20px] border border-border-subtle bg-surface-subtle p-4">
        <div className="flex items-center justify-between border-b border-border-subtle pb-2.5 font-mono tabular text-xs">
          <span className="text-ink-muted">Clinical R-01 &amp; DPDP Sec 7(f)</span>
          <span className="font-medium text-p3">0 / 184 hallucinations</span>
        </div>
        <div className="divide-y divide-border-subtle font-mono tabular text-xs">
          <div className="flex items-center justify-between py-2">
            <span className="text-ink">LiveSlotSchema</span>
            <span className="text-ink-muted">temp=0.0 · extra=forbid</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-ink">Tier-1 ATLS voice bank</span>
            <span className="text-ink-muted">64 WAVs · or/ta/hi/en</span>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-ink">RFC 7578 RAM redaction</span>
            <span className="text-p3">0 /tmp disk spills</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-subtle p-4">
      <div className="flex items-center justify-between border-b border-border-subtle pb-2.5 font-mono tabular text-xs">
        <span className="text-ink-muted">Statutory &amp; cryptographic seal</span>
        <span className="font-medium text-sealed">114 µs PDF 1.4</span>
      </div>
      <div className="divide-y divide-border-subtle font-mono tabular text-xs">
        <div className="flex items-center justify-between py-2">
          <span className="text-ink">PM-RAHAT S.O. 2489(E)</span>
          <span className="text-ink-muted">&lt;90s vs 19.3% loss</span>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-ink">RFC 6962 Merkle chain</span>
          <span className="text-ink-muted">SHA-256 · BSA Sec 63</span>
        </div>
        <div className="flex items-center justify-between pt-2">
          <span className="text-ink">Ed25519 SHA-256(pk_B)</span>
          <span className="text-p3">₹25,000 · 0 B PII</span>
        </div>
      </div>
    </div>
  );
}

interface VelocitySample {
  x: number;
  t: number;
}

export function TrainingEvolutionSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const reducedMotion = useReducedMotion();

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const animRef = useRef<AnimationPlaybackControls | null>(null);
  const activeIndexRef = useRef(0);
  const hasDraggedRef = useRef(false);

  const dragRef = useRef<{
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    baseTrackX: number;
    committed: boolean;
    samples: VelocitySample[];
  }>({
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    baseTrackX: 0,
    committed: false,
    samples: [],
  });

  const x = useMotionValue(0);
  const total = TRAINING_EVOLUTION_CARDS.length;

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    const unsub = x.on("change", (latest) => {
      if (trackRef.current) {
        const clean = Math.abs(latest) < 0.05 ? "-0" : latest.toFixed(2);
        trackRef.current.style.transform = `translate3d(${clean}px, 0, 0)`;
      }
    });
    return () => unsub();
  }, [x]);

  useEffect(() => {
    return () => {
      animRef.current?.stop();
    };
  }, []);

  const readLayoutMetrics = useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const firstCard = cardRefs.current[0];
    const secondCard = cardRefs.current[1];
    if (!viewport || !track || !firstCard) {
      return { stride: 0, stepSize: 0, maxOffset: 0, viewportWidth: 0 };
    }
    const stride =
      secondCard
        ? Math.max(1, secondCard.getBoundingClientRect().left - firstCard.getBoundingClientRect().left)
        : firstCard.getBoundingClientRect().width;
    const viewportWidth = viewport.clientWidth;
    const maxOffset = Math.max(0, track.scrollWidth - viewportWidth);
    const stepSize = maxOffset > 0 ? Math.min(stride, maxOffset / Math.max(1, total - 1)) : stride;
    return { stride, stepSize, maxOffset, viewportWidth };
  }, [total]);

  const targetTrackXForIndex = useCallback(
    (index: number) => {
      const { stepSize, maxOffset } = readLayoutMetrics();
      if (stepSize <= 0 || maxOffset <= 0) return 0;
      if (index <= 0) return 0;
      if (index >= total - 1) return -maxOffset;
      const clampedOffset = Math.min(Math.max(0, index * stepSize), maxOffset);
      return -clampedOffset;
    },
    [readLayoutMetrics, total],
  );

  const animateToIndex = useCallback(
    (nextIndex: number, initialVelocityPxPerSec = 0) => {
      const clamped = Math.max(0, Math.min(total - 1, nextIndex));
      setActiveIndex(clamped);
      activeIndexRef.current = clamped;

      const targetX = targetTrackXForIndex(clamped);
      animRef.current?.stop();

      if (reducedMotion) {
        x.set(targetX);
        return;
      }

      animRef.current = animate(x, targetX, {
        type: "spring",
        bounce: 0,
        duration: 0.38,
        velocity: initialVelocityPxPerSec,
      });
    },
    [reducedMotion, targetTrackXForIndex, total, x],
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(() => {
      if (dragRef.current.pointerId !== null) return;
      animRef.current?.stop();
      x.set(targetTrackXForIndex(activeIndexRef.current));
    });
    obs.observe(viewport);
    if (cardRefs.current[0]) obs.observe(cardRefs.current[0]);
    return () => obs.disconnect();
  }, [targetTrackXForIndex, x]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    animRef.current?.stop();
    hasDraggedRef.current = false;
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      baseTrackX: x.get(),
      committed: false,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;

    const dx = e.clientX - d.startClientX;
    const dy = e.clientY - d.startClientY;

    if (!d.committed) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        d.pointerId = null;
        return;
      }
      if (Math.abs(dx) < 10) return;
      d.committed = true;
      hasDraggedRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic event fallback */
      }
    }

    const now = performance.now();
    d.samples.push({ x: e.clientX, t: now });
    while (d.samples.length > 5 && now - d.samples[0]!.t > 95) {
      d.samples.shift();
    }

    const { maxOffset, viewportWidth } = readLayoutMetrics();
    const rawX = d.baseTrackX + dx;
    let nextX = rawX;
    if (rawX > 0) {
      nextX = appleRubberband(rawX, viewportWidth || 400);
    } else if (rawX < -maxOffset) {
      nextX = -maxOffset - appleRubberband(-maxOffset - rawX, viewportWidth || 400);
    }
    x.set(nextX);
  };

  const finishPointerGesture = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;
    const wasCommitted = d.committed;
    d.pointerId = null;
    d.committed = false;

    if (!wasCommitted) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }

    let velocityPxPerSec = 0;
    if (d.samples.length >= 2) {
      const first = d.samples[0]!;
      const last = d.samples[d.samples.length - 1]!;
      const dtMs = last.t - first.t;
      if (dtMs > 4) {
        velocityPxPerSec = ((last.x - first.x) / dtMs) * 1000;
      }
    }

    const { stepSize, maxOffset } = readLayoutMetrics();
    if (stepSize <= 0) {
      animateToIndex(activeIndexRef.current, 0);
      return;
    }

    const currentScroll = -x.get();
    const projectedScroll = currentScroll + appleProject(-velocityPxPerSec, 0.994);
    const snappedIndex =
      maxOffset > 0 && projectedScroll >= maxOffset - 0.25 * stepSize
        ? total - 1
        : Math.round(projectedScroll / stepSize);
    animateToIndex(snappedIndex, velocityPxPerSec);
  };

  const onTrackClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (hasDraggedRef.current) {
      hasDraggedRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const goPrev = () => animateToIndex(activeIndex - 1);
  const goNext = () => animateToIndex(activeIndex + 1);

  const onRegionKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    } else if (e.key === "Home") {
      e.preventDefault();
      animateToIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      animateToIndex(total - 1);
    }
  };

  return (
    <section
      id="training"
      aria-labelledby="training-heading"
      aria-roledescription="carousel"
      onKeyDown={onRegionKeyDown}
      className="relative scroll-mt-24 overflow-x-clip border-t border-hairline py-20 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1400px] px-6 lg:px-10">
        {/* Top header + calm 01..06 step indicators + tactile < > control cluster */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[720px]">
            <h2
              id="training-heading"
              className="heading-gemini text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.025em] text-ink-black"
            >
              How we trained, modified, and arrived at this architecture
            </h2>
            <p className="mt-4 text-[16px] leading-[1.6] text-ink-2 sm:text-[17px]">
              Six source-verified iterations under CoERS Rule 02 — every out-of-fold recall figure, missed-crash gap,
              and pothole false-positive test below directly shaped CHAKADOLA&apos;s multi-sensor and statutory design
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Clickable 01..06 step indicators (calm tonal hover, 0px movement) */}
            <div
              role="group"
              aria-label="Select engineering milestone card"
              className="inline-flex flex-wrap items-center gap-1 rounded-pill bg-surface-subtle p-1"
            >
              {TRAINING_EVOLUTION_CARDS.map((card, idx) => {
                const selected = idx === activeIndex;
                return (
                  <button
                    key={card.step}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Jump to card ${card.step}: ${card.title}`}
                    onClick={() => animateToIndex(idx)}
                    className={`press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill px-2.5 font-mono tabular text-xs transition-colors duration-150 sm:h-8 sm:min-h-0 sm:min-w-[36px] ${
                      selected
                        ? "bg-action font-medium text-on-action"
                        : "text-ink-muted hover:bg-chip hover:text-ink"
                    }`}
                  >
                    {card.step}
                  </button>
                );
              })}
            </div>

            {/* Antigravity tactile rounded pill < > controls */}
            <div className="inline-flex items-center gap-1 rounded-pill bg-surface-subtle p-1">
              <button
                type="button"
                onClick={goPrev}
                disabled={activeIndex === 0}
                aria-label="Previous engineering card"
                className="press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill text-ink transition-colors duration-150 hover:bg-chip disabled:opacity-40 sm:size-8 sm:min-h-0 sm:min-w-0"
              >
                <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={activeIndex === total - 1}
                aria-label="Next engineering card"
                className="press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill text-ink transition-colors duration-150 hover:bg-chip disabled:opacity-40 sm:size-8 sm:min-h-0 sm:min-w-0"
              >
                <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* 1:1 Pointer-draggable horizontal sliding track with uniform border-box widths, mobile peek & velocity projection */}
        <div
          ref={viewportRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishPointerGesture}
          onPointerCancel={finishPointerGesture}
          onClickCapture={onTrackClickCapture}
          className="mt-12 cursor-grab overflow-clip select-none active:cursor-grabbing"
          style={{ touchAction: "pan-y" }}
        >
          <div
            ref={trackRef}
            data-testid="training-slider-track"
            className="flex will-change-transform"
            style={{ transform: "translate3d(-0px, 0, 0)" }}
          >
            {TRAINING_EVOLUTION_CARDS.map((card, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <article
                  key={card.step}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  aria-label={card.title}
                  onClick={() => animateToIndex(idx)}
                  onFocusCapture={() => {
                    if (activeIndexRef.current !== idx) animateToIndex(idx);
                  }}
                  className={`mr-5 flex w-[88%] shrink-0 flex-col justify-between border-t-2 border-r border-r-hairline pt-4 pr-5 transition-colors duration-150 last:mr-0 last:border-r-0 sm:mr-7 sm:w-[74%] sm:pr-7 md:w-[46%] xl:w-[38%] ${
                    isCurrent ? "border-t-vermilion" : "border-t-transparent"
                  }`}
                >
                  <div>
                    <CardVisualPlate step={card.step} />

                    {/* Unboxed quiet mono metadata line (zero colored/grey pill confetti) */}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 font-mono tabular text-xs">
                      <span className={isCurrent ? "font-medium text-ink" : "text-ink-muted"}>
                        {card.metricCallout}
                      </span>
                      <span className="text-ink-muted">{card.category}</span>
                    </div>

                    <h3 className="mt-3 text-[19px] leading-[1.28] font-[480] tracking-[-0.015em] text-ink-black sm:text-[21px]">
                      {card.title}
                    </h3>

                    <p className="mt-3 text-[14.5px] leading-[1.6] text-ink-2">{card.whatChanged}</p>

                    <p className="mt-3 border-t border-border-subtle pt-3 text-[14px] leading-[1.6] text-ink">
                      {card.conclusion}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-4 pt-1">
                    {card.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        draggable={false}
                        onClick={(e) => e.stopPropagation()}
                        className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill px-3 text-[13.5px] font-medium text-ink transition-colors duration-150 hover:bg-chip sm:min-h-[36px]"
                      >
                        <span>{link.label}</span>
                        <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                      </Link>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Accessible live slide status + quiet secondary link */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
          <p aria-live="polite" className="font-mono tabular text-xs text-ink-muted">
            Milestone {TRAINING_EVOLUTION_CARDS[activeIndex]!.step} of 0{total} · Drag cards, use Left/Right keys, or
            select a step
          </p>
          <Link
            href="/benchmarks"
            className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill px-3 text-[13.5px] font-medium text-link transition-colors duration-150 hover:bg-surface-subtle sm:min-h-[36px]"
          >
            <span>View complete CoERS Rule 02 stratified JSON &amp; per-clip logs</span>
            <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
