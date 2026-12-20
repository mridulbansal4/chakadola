"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
import React, { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";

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
  visionLatencyP50Ms: 1081.8,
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
  redTeamPrompts: 183,
  clinicalHallucinations: 0,
  pmRahatNationalTimeoutPct: 19.3,
  rahVeerRewardInr: 25000,
} as const;

export const TRAINING_EVOLUTION_CARDS: readonly TrainingEvolutionCard[] = [
  {
    step: "01",
    title: "01 · Vision upgrade: 0.0% stub -> 47.1% 5-fold OOF ONNX",
    category: "M-01 YOLO11n + M-02b DashcamCrashNet",
    metricCallout: "8/17 real crashes · 1081.8 ms p50",
    whatChanged:
      "Replaced naive fixed-CCTV HSV motion heuristics (0/17 crashes on moving cameras) with YOLO11n (10.72 MB) + Farnebäck dense optical-flow kinematics (Δv, looming divergence, curl) + M-02b DashcamCrashNet (350.8 KB ONNX).",
    conclusion:
      "Evaluated via strict 5-Fold Stratified Out-of-Fold CV across 58 real Australian_Roads_Dashcam_Driving (CC BY-NC 4.0) clips: 47.1% overall recall (8/17; 0.4706), 50.0% Day, 50.0% Monsoon Rain, 33.3% Night Glare at 1081.8 ms CPU p50.",
    links: [{ label: "Inspect in vision studio", href: "/vision" }],
  },
  {
    step: "02",
    title: "02 · Failure-mode honesty -> 4-sensor entropy quorum (R-05)",
    category: "CoERS Rule 02 · Multi-modal fusion",
    metricCallout: "52.9% subtle miss · >=2 sensor gate",
    whatChanged:
      "Even after training M-02b out-of-fold, 52.9% (9/17) of subtle distant collisions are missed and daytime hard-braking produces 25.0% visual FPR (5/20), while Night Glare and Monsoon Rain hold 0.0% FPR.",
    conclusion:
      "Architectural conclusion: single-camera vision must never fail silently or unlock cashless funds alone. CHAKADOLA enforces >=2 orthogonal physical sensors (RTSP Vision, AIS-140 $EPB, 1D-TCN IMU, 865 MHz LoRa) for auto-green pre-auth (R-05).",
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
    title: "04 · Routing math: Euclidean 58 min death -> 24 min M-08 + M-09 save",
    category: "Rust M-08 solver + M-09 hazard + M-10 Hawkes",
    metricCallout: "31% -> 89% modeled TBI survival",
    whatChanged:
      "Rejected shortest-distance 108 routing after corridor audits showed 98.1% of highway clinics lack full CT + Neuro + O-Neg readiness, turning nearest-PHC drop-offs into fatal 58-minute secondary transfers.",
    conclusion:
      "Built the <4 ms Rust M-08 Capacitated Survival Solver (enforcing an 8-min CHC Airway Pit-Stop whenever airway != PATENT, R-02) + M-09 Competing-Risks Nelson-Aalen Hazard Engine + M-10 Hawkes Staging, raising modeled severe TBI survival from 31% to 89%.",
    links: [{ label: "Replay Euclidean vs M-08", href: "/simulator" }],
  },
  {
    step: "05",
    title: "05 · Zero-hallucination clinical lock (R-01) & RAM-only DPDP redaction",
    category: "LangGraph ATLS FSM · DPDP Sec 7(f)",
    metricCallout: "64 ATLS WAVs · 0 / 183 hallucinations",
    whatChanged:
      "Banned free-form LLM medical chat so generative models can never improvise dangerous cervical-spine or airway instructions under noisy roadside chaos.",
    conclusion:
      "Gemini 2.5 Flash is restricted to LiveSlotSchema (temperature=0.0, extra=\"forbid\") selecting strictly from 64 pre-audited Odia/Tamil/Hindi/English ATLS WAVs (0 hallucinations across 183 red-team prompts), while RFC 7578 video uploads blur in RAM with 0 /tmp disk spills.",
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
      <div className="rounded-[22px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] p-4 text-[var(--stage-obsidian-ink)]">
        <div className="flex items-center justify-between font-mono tabular text-xs text-[var(--stage-obsidian-muted)]">
          <span>5-fold stratified OOF recall (N=58)</span>
          <span className="text-[var(--accent-gemini-sky)]">8 / 17 crashes</span>
        </div>
        <div className="mt-3.5 space-y-2.5">
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-[var(--stage-obsidian-muted)]">Naive HSV / fixed-CCTV stub</span>
              <span className="text-[var(--stage-obsidian-muted)]">0.0% (0/17)</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-clip rounded-pill bg-[var(--stage-obsidian-elevated)]">
              <div className="h-full w-[2%] rounded-pill bg-[var(--stage-obsidian-muted)]" />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-[var(--stage-obsidian-ink)]">YOLO11n + M-02b DashcamCrashNet</span>
              <span className="font-semibold text-[var(--accent-gemini-sky)]">47.1% (8/17)</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-clip rounded-pill bg-[var(--stage-obsidian-elevated)]">
              <div className="h-full w-[47.1%] rounded-pill bg-[var(--accent-gemini-sky)]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono tabular text-[11px] text-[var(--stage-obsidian-muted)]">
            <span>Day 50.0% · Rain 50.0%</span>
            <span>CPU p50 1081.8 ms</span>
          </div>
        </div>
      </div>
    );
  }

  if (step === "02") {
    return (
      <div className="rounded-[22px] border border-hairline bg-surface-subtle p-4">
        <div className="flex items-center justify-between font-mono tabular text-xs text-ink-muted">
          <span>Orthogonal physical quorum (R-05)</span>
          <span className="font-semibold text-p2">&gt;= 2 sensors required</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="rounded-[12px] border border-hairline bg-surface px-3 py-2 text-ink">
            01 · RTSP Vision
          </div>
          <div className="rounded-[12px] border border-hairline bg-surface px-3 py-2 text-ink">
            02 · AIS-140 $EPB
          </div>
          <div className="rounded-[12px] border border-hairline bg-surface px-3 py-2 text-ink">
            03 · 1D-TCN IMU
          </div>
          <div className="rounded-[12px] border border-hairline bg-surface px-3 py-2 text-ink">
            04 · 865 MHz LoRa
          </div>
        </div>
        <p className="mt-2.5 font-mono tabular text-[11px] text-ink-muted">
          Day FPR 25.0% · Night/Rain FPR 0.0% · Subtle miss 52.9%
        </p>
      </div>
    );
  }

  if (step === "03") {
    return (
      <div className="rounded-[22px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] p-4 text-[var(--stage-obsidian-ink)]">
        <div className="flex items-center justify-between font-mono tabular text-xs">
          <span className="text-[var(--stage-obsidian-muted)]">M-03 1D-TCN (22,604 B INT8)</span>
          <span className="font-semibold text-[var(--logo-gold-hi)]">0 / 47 STRIDE FPR</span>
        </div>
        <svg viewBox="0 0 260 66" aria-hidden="true" className="mt-2.5 block h-auto w-full">
          {/* Pothole transient damped out */}
          <path
            d="M 4 46 L 34 45 L 48 22 L 58 54 L 68 44 L 112 45 L 256 45"
            fill="none"
            stroke="var(--stage-obsidian-muted)"
            strokeWidth="1.6"
            strokeDasharray="3 3"
          />
          {/* Crash impulse + velocity collapse + stillness */}
          <path
            d="M 4 38 L 76 36 L 94 8 L 106 58 L 118 12 L 134 38 L 256 38"
            fill="none"
            stroke="var(--accent-gemini-sky)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
        <div className="mt-1.5 flex items-center justify-between font-mono tabular text-[11px] text-[var(--stage-obsidian-muted)]">
          <span>Peak 2.35 g bumps rejected</span>
          <span className="text-[var(--accent-gemini-sky)]">97.8% / 98.3% synth recall</span>
        </div>
      </div>
    );
  }

  if (step === "04") {
    return (
      <div className="rounded-[22px] border border-hairline bg-surface-subtle p-4">
        <div className="flex items-center justify-between font-mono tabular text-xs text-ink-muted">
          <span>Severe TBI golden-hour survival</span>
          <span className="font-semibold text-p3">&lt;4 ms Rust solve</span>
        </div>
        <div className="mt-3.5 space-y-2.5">
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-ink-muted">Euclidean nearest clinic (58 min)</span>
              <span className="text-p1">Ps 31%</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-clip rounded-pill bg-chip">
              <div className="h-full w-[31%] rounded-pill bg-p1" />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-mono tabular text-xs">
              <span className="text-ink">M-08 + 8-min airway pit-stop (24 min)</span>
              <span className="font-semibold text-p3">Ps 89%</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-clip rounded-pill bg-chip">
              <div className="h-full w-[89%] rounded-pill bg-p3" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === "05") {
    return (
      <div className="rounded-[22px] border border-hairline bg-surface-subtle p-4">
        <div className="flex items-center justify-between font-mono tabular text-xs text-ink-muted">
          <span>Clinical R-01 &amp; DPDP Sec 7(f)</span>
          <span className="font-semibold text-p3">0 / 183 hallucinations</span>
        </div>
        <div className="mt-3 space-y-2 font-mono text-xs">
          <div className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface px-3 py-2">
            <span className="text-ink">LiveSlotSchema (temp=0.0)</span>
            <span className="text-p3">64 WAVs</span>
          </div>
          <div className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface px-3 py-2">
            <span className="text-ink">RFC 7578 RAM Gaussian blur</span>
            <span className="text-sealed">0 /tmp spills</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[22px] border border-hairline bg-surface-subtle p-4">
      <div className="flex items-center justify-between font-mono tabular text-xs text-ink-muted">
        <span>Statutory &amp; cryptographic seal</span>
        <span className="font-semibold text-sealed">114 µs PDF 1.4</span>
      </div>
      <div className="mt-3 space-y-2 font-mono text-xs">
        <div className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface px-3 py-2">
          <span className="text-ink">PM-RAHAT S.O. 2489(E)</span>
          <span className="text-sealed">&lt;90s vs 19.3% loss</span>
        </div>
        <div className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface px-3 py-2">
          <span className="text-ink">Ed25519 SHA-256(pk_B)</span>
          <span className="text-p3">₹25,000 · 0 B PII</span>
        </div>
      </div>
    </div>
  );
}

export function TrainingEvolutionSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [offsetPx, setOffsetPx] = useState(0);
  const reducedMotion = useReducedMotion();

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstCardRef = useRef<HTMLElement | null>(null);

  const total = TRAINING_EVOLUTION_CARDS.length;

  const recomputeOffset = useCallback((index: number) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const firstCard = firstCardRef.current;
    if (!viewport || !track || !firstCard) {
      setOffsetPx(0);
      return;
    }
    const stride = firstCard.getBoundingClientRect().width;
    const maxOffset = Math.max(0, track.scrollWidth - viewport.clientWidth);
    const target = Math.min(index * stride, maxOffset);
    setOffsetPx(Math.max(0, Math.round(target)));
  }, []);

  useEffect(() => {
    recomputeOffset(activeIndex);
  }, [activeIndex, recomputeOffset]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(() => recomputeOffset(activeIndex));
    obs.observe(viewport);
    if (firstCardRef.current) obs.observe(firstCardRef.current);
    return () => obs.disconnect();
  }, [activeIndex, recomputeOffset]);

  const goPrev = () => setActiveIndex((prev) => Math.max(0, prev - 1));
  const goNext = () => setActiveIndex((prev) => Math.min(total - 1, prev + 1));

  const onRegionKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(total - 1);
    }
  };

  return (
    <section
      id="training"
      aria-labelledby="training-heading"
      aria-roledescription="carousel"
      tabIndex={0}
      onKeyDown={onRegionKeyDown}
      className="relative scroll-mt-20 overflow-x-clip border-t border-hairline py-20 outline-none focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--ring-focus)] sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1400px] px-6 lg:px-10">
        {/* Top header + step pills 01..06 + tactile Antigravity < > pill cluster */}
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
              and pothole false-positive test below directly shaped CHAKADOLA&apos;s multi-sensor and statutory design.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Clickable 01..06 step pills */}
            <div role="group" aria-label="Select engineering milestone card" className="flex flex-wrap items-center gap-1.5">
              {TRAINING_EVOLUTION_CARDS.map((card, idx) => {
                const selected = idx === activeIndex;
                return (
                  <button
                    key={card.step}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Jump to card ${card.step}: ${card.title}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`press inline-flex h-9 min-w-[40px] items-center justify-center rounded-pill px-3 font-mono tabular text-xs font-medium ${
                      selected
                        ? "bg-action text-on-action"
                        : "bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink"
                    }`}
                  >
                    {card.step}
                  </button>
                );
              })}
            </div>

            {/* Antigravity tactile rounded pill < > controls */}
            <div className="inline-flex items-center gap-1 rounded-pill bg-chip p-1">
              <button
                type="button"
                onClick={goPrev}
                disabled={activeIndex === 0}
                aria-label="Previous engineering card"
                className="press inline-flex size-9 items-center justify-center rounded-pill text-ink hover:bg-surface disabled:opacity-40"
              >
                <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={activeIndex === total - 1}
                aria-label="Next engineering card"
                className="press inline-flex size-9 items-center justify-center rounded-pill text-ink hover:bg-surface disabled:opacity-40"
              >
                <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal sliding track (transform: translate3d, vertical hairline dividers) */}
        <div ref={viewportRef} className="mt-12 overflow-clip">
          <div
            ref={trackRef}
            data-testid="training-slider-track"
            className="flex will-change-transform transition-transform ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              transform: `translate3d(-${offsetPx}px, 0, 0)`,
              transitionDuration: reducedMotion ? "0ms" : "360ms",
            }}
          >
            {TRAINING_EVOLUTION_CARDS.map((card, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <article
                  key={card.step}
                  ref={idx === 0 ? firstCardRef : undefined}
                  aria-label={card.title}
                  onClick={() => setActiveIndex(idx)}
                  className={`flex w-full shrink-0 flex-col justify-between md:w-1/2 xl:w-1/3 ${
                    idx === 0 ? "pr-5 sm:pr-7" : "border-l border-hairline px-5 sm:px-7"
                  }`}
                >
                  <div>
                    <CardVisualPlate step={card.step} />

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-pill px-2.5 py-0.5 font-mono tabular text-xs font-medium ${
                          isCurrent ? "bg-sky text-on-sky" : "bg-chip text-ink-2"
                        }`}
                      >
                        {card.metricCallout}
                      </span>
                      <span className="text-xs text-ink-muted">{card.category}</span>
                    </div>

                    <h3 className="mt-3.5 text-[19px] leading-[1.28] font-[480] tracking-[-0.015em] text-ink-black sm:text-[21px]">
                      {card.title}
                    </h3>

                    <p className="mt-3 text-[14.5px] leading-[1.6] text-ink-2">{card.whatChanged}</p>

                    <p className="mt-3 border-t border-border-subtle pt-3 text-[14px] leading-[1.6] text-ink">
                      {card.conclusion}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3 pt-1">
                    {card.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={(e) => e.stopPropagation()}
                        className="press inline-flex min-h-[36px] items-center gap-1 rounded-pill bg-chip px-3.5 text-[13.5px] font-medium text-ink hover:bg-surface-subtle"
                      >
                        <span>{link.label}</span>
                        <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" className="text-ink-icon" />
                      </Link>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Accessible live slide status + secondary bottom navigation matching Antigravity blog carousel */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
          <p aria-live="polite" className="font-mono tabular text-xs text-ink-muted">
            Milestone {TRAINING_EVOLUTION_CARDS[activeIndex]!.step} of 0{total} · Use Left/Right arrow keys or step pills to inspect
          </p>
          <Link
            href="/benchmarks"
            className="press inline-flex min-h-[36px] items-center gap-1.5 rounded-pill px-3 text-[13.5px] font-medium text-link hover:bg-tint-sky"
          >
            <span>View complete CoERS Rule 02 stratified JSON &amp; per-clip logs</span>
            <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
