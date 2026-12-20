"use client";

import {
  Activity,
  Ambulance,
  ArrowUpRight,
  Cpu,
  Droplets,
  Eye,
  FileCheck2,
  GitBranch,
  Hospital,
  KeyRound,
  Radio,
  ShieldCheck,
  Smartphone,
  Video,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useVisibilityGate } from "@/components/mesh/use-visibility-gate";
import { EyeEmblem } from "@/components/shell/EyeEmblem";
import { Badge } from "@/components/ui/Badge";
import { PillLink } from "@/components/ui/Pill";

export const MANIFESTO_STATEMENT =
  "Chakadola (ଚକାଡୋଳା) means the round, eyelid-less eyes of Mahaprabhu Shree Jagannath — carved without eyelids because in the fraction of a second a protector blinks, a traveller on the Grand Road falls unseen.";

const MANIFESTO_PREFIX = "Chakadola (";
const MANIFESTO_ODIA_SYLLABLES = ["ଚ", "କା", "ଡୋ", "ଳା"] as const;
const MANIFESTO_SUFFIX =
  ") means the round, eyelid-less eyes of Mahaprabhu Shree Jagannath — carved without eyelids because in the fraction of a second a protector blinks, a traveller on the Grand Road falls unseen.";

const TOTAL_TYPING_STEPS =
  MANIFESTO_PREFIX.length + MANIFESTO_ODIA_SYLLABLES.length + MANIFESTO_SUFFIX.length;

const INITIAL_SCROLL_REVEAL_STEP = MANIFESTO_PREFIX.length + MANIFESTO_ODIA_SYLLABLES.length + 2;

export interface GoldenHourOrgan {
  id: string;
  code: string;
  label: string;
  icon: LucideIcon;
  visibilityClass: string;
}

export const GOLDEN_HOUR_ORGANS: readonly GoldenHourOrgan[] = [
  { id: "core", code: "T0", label: "Unblinking Chakadola core", icon: Eye, visibilityClass: "inline-flex" },
  { id: "rtsp", code: "F-01", label: "Roadside RTSP vision kinematics", icon: Video, visibilityClass: "inline-flex" },
  { id: "ais140", code: "F-02", label: "AIS-140 $EPB and 865 MHz LoRa", icon: Radio, visibilityClass: "inline-flex" },
  {
    id: "mobile",
    code: "F-03",
    label: "Offline 22.6 KB 1D-TCN crash gate",
    icon: Smartphone,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "voice",
    code: "F-05",
    label: "64-WAV Odia, Tamil, Hindi ATLS voice",
    icon: Volume2,
    visibilityClass: "hidden sm:inline-flex",
  },
  { id: "triage", code: "E-04", label: "Deterministic ATLS clinical state", icon: Activity, visibilityClass: "inline-flex" },
  { id: "emas", code: "F-06", label: "108 EMAS survival dispatch", icon: Ambulance, visibilityClass: "inline-flex" },
  { id: "tpl", code: "E-05", label: "Live CoERS TPL trauma bay", icon: Hospital, visibilityClass: "inline-flex" },
  {
    id: "blood",
    code: "E-06",
    label: "e-RaktKosh O-Neg blood reserve",
    icon: Droplets,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "dpdp",
    code: "F-14",
    label: "DPDP Sec 7(f) in-RAM face and plate guard",
    icon: ShieldCheck,
    visibilityClass: "hidden lg:inline-flex",
  },
  {
    id: "rahveer",
    code: "F-08",
    label: "Zero-PII Ed25519 Rah-Veer token",
    icon: KeyRound,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "pmrahat",
    code: "F-07",
    label: "Sub-5-min PM-RAHAT cashless pre-auth",
    icon: FileCheck2,
    visibilityClass: "hidden lg:inline-flex",
  },
  {
    id: "solver",
    code: "M-08",
    label: "Sub-4 ms Rust survival solver",
    icon: Cpu,
    visibilityClass: "hidden lg:inline-flex",
  },
  {
    id: "merkle",
    code: "F-09",
    label: "RFC 6962 Merkle and BSA Sec 63 PDF",
    icon: GitBranch,
    visibilityClass: "hidden lg:inline-flex",
  },
] as const;

export const EMBLEM_ANATOMY_CALLOUTS = [
  {
    index: "01",
    part: "Grade-5 Titanium Bezel",
    meaning: "Machined sovereign housing calibrated for daylight glare and 2:00 AM ambulance cab vision.",
  },
  {
    index: "02",
    part: "8-Spoke Nilachakra Gold Indices",
    meaning: "Directional bearings of the Puri Sudarshana wheel orienting corridor telemetry.",
  },
  {
    index: "03",
    part: "Hingula Vermilion Crash Ring",
    meaning: "Activates strictly when an unstabilized highway impact enters the live Golden-Hour loop.",
  },
  {
    index: "04",
    part: "Golden-Hour Trauma Cross Aperture",
    meaning: "Optical reticle binding crash detection directly to a verified surgical resuscitation bay.",
  },
  {
    index: "05",
    part: "Bada-Danda Highway Pedestal",
    meaning: "Twin NH-16 carriageways converging on a single zero-transfer survival trajectory.",
  },
] as const;

export interface EmpiricalProofCell {
  id: string;
  headline: string;
  submetric: string;
  explanation: string;
  citation: string;
  tone: "critical" | "urgent";
}

export const EMPIRICAL_PROOF_CELLS: readonly EmpiricalProofCell[] = [
  {
    id: "india-daily",
    headline: "506 deaths/day",
    submetric: "1,84,769 road deaths · 5,03,945 crashes",
    explanation: "National severity climbed from 21.6 (2005) to an all-time high of 36.7 deaths per 100 crashes in 2025.",
    citation: "MoRTH Road Accidents in India 2025",
    tone: "critical",
  },
  {
    id: "odisha-severity",
    headline: "50.7 severity in Odisha",
    submetric: "6,483 deaths · >1 life lost per 2 crashes",
    explanation: "More than one human life is extinguished for every two reported crashes; 66.1% are breadwinners aged 18–45.",
    citation: "MoRTH 2025 · Host state of PanIIT Summit 2027",
    tone: "critical",
  },
  {
    id: "corridor-clinics",
    headline: "98.1% corridor clinics",
    submetric: "58-min double-transfer · 27-min Odisha lag",
    explanation: "Lack full CT + Neuro + O-Neg readiness, turning Euclidean nearest-PHC routing into fatal secondary transfers.",
    citation: "19-Corridor Audit (Injury Prevention) & CoERS TPL",
    tone: "urgent",
  },
  {
    id: "pmrahat-cliff",
    headline: "19.3% PM-RAHAT loss",
    submetric: "4,332 / 22,481 victims stripped of ₹1.5L",
    explanation: "Overloaded Police SHOs miss the 24h eDAR verification deadline, auto-cancelling NHA TMS 2.0 cashless cover.",
    citation: "Lok Sabha Unstarred Reply AU3077 (31 Jul 2026)",
    tone: "urgent",
  },
] as const;

function sineWaveOffsetPx(index: number, count: number): number {
  const angle = (index / Math.max(1, count - 1)) * Math.PI * 2 - 0.45;
  return Math.round(Math.sin(angle) * 16);
}

function renderTypedManifestoSlice(step: number) {
  const clamped = Math.max(0, Math.min(TOTAL_TYPING_STEPS, step));
  const prefixText = MANIFESTO_PREFIX.slice(0, Math.min(clamped, MANIFESTO_PREFIX.length));

  const afterPrefix = clamped - MANIFESTO_PREFIX.length;
  const odiaCount = Math.max(0, Math.min(MANIFESTO_ODIA_SYLLABLES.length, afterPrefix));
  const odiaText = MANIFESTO_ODIA_SYLLABLES.slice(0, odiaCount).join("");

  const afterOdia = afterPrefix - MANIFESTO_ODIA_SYLLABLES.length;
  const suffixText = afterOdia > 0 ? MANIFESTO_SUFFIX.slice(0, afterOdia) : "";

  return (
    <>
      {prefixText}
      {odiaCount > 0 ? (
        <span lang="or" className="font-odia font-[430]">
          {odiaText}
        </span>
      ) : null}
      {suffixText}
    </>
  );
}

export function ManifestoMeaningSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const manifestoRef = useRef<HTMLHeadingElement | null>(null);
  const reducedMotion = useReducedMotion();
  const canAnimate = useVisibilityGate(sectionRef);

  const [typedStep, setTypedStep] = useState<number>(TOTAL_TYPING_STEPS);
  const hasPlayedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      setTypedStep(TOTAL_TYPING_STEPS);
      return;
    }
    const target = manifestoRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;

    let rafId = 0;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || hasPlayedRef.current) return;
        hasPlayedRef.current = true;
        io.disconnect();

        const startTs = performance.now();
        const durationMs = 1850;
        const fromStep = INITIAL_SCROLL_REVEAL_STEP;
        const span = TOTAL_TYPING_STEPS - fromStep;
        setTypedStep(fromStep);

        const tick = (now: number) => {
          const t = Math.min(1, (now - startTs) / durationMs);
          const eased = 1 - Math.pow(1 - t, 1.35);
          const next = Math.min(TOTAL_TYPING_STEPS, fromStep + Math.round(span * eased));
          setTypedStep(next);
          if (t < 1) {
            rafId = window.requestAnimationFrame(tick);
          }
        };
        rafId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.18 },
    );

    io.observe(target);
    return () => {
      io.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const isTypingComplete = typedStep >= TOTAL_TYPING_STEPS;

  return (
    <section
      id="meaning"
      ref={sectionRef}
      aria-labelledby="meaning-manifesto-heading"
      className="relative scroll-mt-20 overflow-x-clip py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 lg:px-12">
        {/* Top Sine-Wave Floating Icon Ribbon (14 Golden-Hour Loop Organs) */}
        <div
          aria-hidden="true"
          className="overflow-clip py-7"
          data-testid="meaning-sine-ribbon"
        >
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            {GOLDEN_HOUR_ORGANS.map((organ, idx) => {
              const Icon = organ.icon;
              const baseY = sineWaveOffsetPx(idx, GOLDEN_HOUR_ORGANS.length);
              return (
                <motion.div
                  key={organ.id}
                  title={`${organ.code} · ${organ.label}`}
                  initial={false}
                  animate={
                    canAnimate && !reducedMotion
                      ? { y: [baseY - 4, baseY + 4, baseY - 4] }
                      : { y: baseY }
                  }
                  transition={
                    canAnimate && !reducedMotion
                      ? {
                          duration: 4.0 + (idx % 4) * 0.42,
                          repeat: Number.POSITIVE_INFINITY,
                          ease: "easeInOut",
                          delay: idx * 0.14,
                        }
                      : { duration: 0 }
                  }
                  className={`${organ.visibilityClass} size-14 shrink-0 items-center justify-center rounded-pill border border-hairline bg-surface text-ink-icon shadow-[var(--shadow-card)]`}
                >
                  <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Antigravity Typed Manifesto with Spectral Vertical Blinking Cursor */}
        <div className="mt-10 sm:mt-14">
          <h2
            id="meaning-manifesto-heading"
            ref={manifestoRef}
            data-testid="manifesto-typed-heading"
            className="max-w-[1160px] text-[clamp(1.75rem,3.4vw,2.85rem)] leading-[1.22] font-[380] tracking-[-0.02em] text-ink-black"
          >
            <span className="sr-only">{MANIFESTO_STATEMENT}</span>
            <span aria-hidden="true" className="grid">
              {/* Layout-locking invisible twin prevents vertical layout shift during typing */}
              <span className="pointer-events-none invisible col-start-1 row-start-1 select-none">
                {renderTypedManifestoSlice(TOTAL_TYPING_STEPS)}
                <span className="ml-1.5 inline-block h-[1.05em] w-[3px] align-baseline" />
              </span>
              {/* Live typed foreground + Antigravity spectral cursor bar */}
              <span className="col-start-1 row-start-1">
                {renderTypedManifestoSlice(typedStep)}
                <motion.span
                  aria-hidden="true"
                  initial={false}
                  animate={
                    isTypingComplete && canAnimate && !reducedMotion
                      ? { opacity: [1, 0.22, 1] }
                      : { opacity: 1 }
                  }
                  transition={
                    isTypingComplete && canAnimate && !reducedMotion
                      ? { duration: 1.15, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }
                      : { duration: 0 }
                  }
                  className="ml-1.5 inline-block h-[1.05em] w-[3px] translate-y-[0.1em] rounded-pill bg-vermilion bg-[image:var(--cursor-spectral)] align-baseline"
                />
              </span>
            </span>
          </h2>
        </div>

        {/* Two-Column Meaning & Empirical Urgency Bento */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Card: Sacred Etymology & Cultural Anchor */}
          <article className="bezel-card min-w-0 overflow-clip rounded-panel p-6 sm:p-8 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="neutral">
                <span lang="or" className="font-odia">
                  ଚକାଡୋଳା
                </span>{" "}
                · Bada Danda to NH-16
              </Badge>
              <span className="font-mono tabular text-xs text-ink-muted">
                Sacred-tech optical architecture
              </span>
            </div>

            <h3 className="mt-3.5 text-[21px] leading-[1.28] font-[520] tracking-[-0.015em] text-ink-black sm:text-[23px]">
              Chaka (wheel) + Dola (unblinking pupil)
            </h3>

            <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-2">
              In Kalinga iconography,{" "}
              <span className="font-medium text-ink">Chaka</span> evokes the sacred round wheel (
              <em>Nilachakra</em>) and{" "}
              <span className="font-medium text-ink">Dola</span> the sleepless pupil watching the{" "}
              <em>Bada Danda</em> (Grand Road). Chakadola carries that exact covenant onto NH-16 and
              national highways as a deterministic cyber-physical reflex arc.
            </p>

            {/* Emblem Optical Anatomy Callouts */}
            <div className="mt-5 rounded-card bg-surface-subtle p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 items-center gap-3.5 sm:flex-col sm:items-center sm:pr-2">
                  <div className="inline-flex size-20 items-center justify-center rounded-card bg-surface">
                    <EyeEmblem active={true} size={64} />
                  </div>
                  <span className="font-mono tabular text-[11.5px] leading-4 text-ink-muted">
                    Live pulse lock
                  </span>
                </div>

                <dl className="min-w-0 flex-1 space-y-2">
                  {EMBLEM_ANATOMY_CALLOUTS.map((item) => (
                    <div key={item.index} className="flex items-baseline gap-2.5 text-[13px] leading-[1.45]">
                      <dt className="shrink-0 font-mono tabular text-xs font-medium text-ink-muted">
                        {item.index}
                      </dt>
                      <dd className="min-w-0 text-ink-2">
                        <span className="font-[540] text-ink">{item.part}:</span> {item.meaning}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* Compound North-Star Metric (VGHDTA-C) */}
            <div className="mt-5 border-t border-hairline pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13.5px] font-[540] text-ink">
                  Compound north-star metric · <span className="font-mono tabular">VGHDTA-C</span>
                </span>
                <Badge tone="sealed">Multiplicative survival lock</Badge>
              </div>

              <p className="mt-2 font-mono tabular text-xs leading-5 text-ink-2">
                VGHDTA-C = I(t_definitive &lt;= 60 min) × I(CapMatch = 1) × I(PM-RAHAT ₹1.5L = 1)
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="sky">&lt;= 60 min definitive bay</Badge>
                <Badge tone="ready">CapMatch = 1 (TPL + O-Neg)</Badge>
                <Badge tone="sealed">PM-RAHAT ₹1.5L unlocked</Badge>
              </div>
            </div>
          </article>

          {/* Right Card: Verified MoRTH 2025 & Lok Sabha AU3077 Reality */}
          <article className="bezel-card flex min-w-0 flex-col justify-between overflow-clip rounded-panel p-6 sm:p-8 lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone="critical">Empirical baseline · 2025–2026</Badge>
                <span className="font-mono tabular text-xs text-ink-muted">
                  MoRTH 2025 &amp; Lok Sabha AU3077
                </span>
              </div>

              <h3 className="mt-3.5 text-[21px] leading-[1.28] font-[520] tracking-[-0.015em] text-ink-black sm:text-[23px]">
                Why India&apos;s highways cannot blink
              </h3>

              <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-2">
                India and IIT Madras CoERS built the essential static organs—eDAR, TPL, 108 fleets,
                30,000+ Odisha Rakshaks, and NHA TMS 2.0—yet zero real-time nervous system binds them
                between Minute 0 and Minute 60.
              </p>

              {/* 4 Tabular Empirical Proof Cells */}
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {EMPIRICAL_PROOF_CELLS.map((cell) => (
                  <div
                    key={cell.id}
                    className="min-w-0 rounded-card bg-surface-subtle p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-mono tabular text-[19px] leading-[1.2] font-[560] tracking-[-0.015em] text-ink-black">
                        {cell.headline}
                      </p>
                    </div>
                    <p className="mt-1 font-mono tabular text-xs font-medium text-ink">
                      {cell.submetric}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-[1.48] text-ink-2">
                      {cell.explanation}
                    </p>
                    <p className="mt-2 text-[11.5px] leading-4 text-ink-muted">
                      Source: {cell.citation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Statutory Action Footer */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
              <p className="text-xs leading-relaxed text-ink-muted">
                Addresses Odisha Oct 2026 Development Commissioner directive on eDAR verification delays.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <PillLink
                  href="/simulator"
                  tone="chip"
                  size="sm"
                  icon={<ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" />}
                >
                  Replay 58-min vs 24-min save
                </PillLink>
                <PillLink
                  href="/sho"
                  tone="ghost"
                  size="sm"
                  icon={<ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" />}
                >
                  Inspect SHO eDAR desk
                </PillLink>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
