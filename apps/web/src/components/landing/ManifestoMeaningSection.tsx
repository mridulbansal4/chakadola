"use client";

import {
  Activity,
  Ambulance,
  ArrowUpRight,
  ChevronDown,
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
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EyeEmblem } from "@/components/shell/EyeEmblem";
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
    meaning: "Machined sovereign housing calibrated for daylight glare and 2:00 AM ambulance cab vision",
  },
  {
    index: "02",
    part: "8-Spoke Nilachakra Gold Indices",
    meaning: "Directional bearings of the Puri Sudarshana wheel orienting corridor telemetry",
  },
  {
    index: "03",
    part: "Hingula Vermilion Crash Ring",
    meaning: "Activates strictly when an unstabilized highway impact enters the live Golden-Hour loop",
  },
  {
    index: "04",
    part: "Golden-Hour Trauma Cross Aperture",
    meaning: "Optical reticle binding crash detection directly to a verified surgical resuscitation bay",
  },
  {
    index: "05",
    part: "Bada-Danda Highway Pedestal",
    meaning: "Twin NH-16 carriageways converging on a single zero-transfer survival trajectory",
  },
] as const;

export interface EmpiricalProofCell {
  id: string;
  label: string;
  figure: string;
  unit: string;
  headline: string;
  submetric: string;
  explanation: string;
  citation: string;
}

export const EMPIRICAL_PROOF_CELLS: readonly EmpiricalProofCell[] = [
  {
    id: "india-daily",
    label: "National daily mortality",
    figure: "506",
    unit: "deaths / day",
    headline: "506 deaths/day",
    submetric: "1,84,769 road deaths · 5,03,945 crashes",
    explanation:
      "National severity climbed from 21.6 in 2005 to 36.7 deaths per 100 crashes in 2025.",
    citation: "MoRTH Road Accidents in India 2025",
  },
  {
    id: "odisha-severity",
    label: "Odisha crash severity",
    figure: "50.7",
    unit: "deaths / 100 crashes",
    headline: "50.7 severity in Odisha",
    submetric: "6,483 deaths · >1 life lost per 2 crashes",
    explanation:
      "More than one life is lost for every two reported crashes; 66.1% are working-age adults aged 18–45.",
    citation: "MoRTH 2025 · Host state of PanIIT Summit 2027",
  },
  {
    id: "corridor-clinics",
    label: "Corridor trauma gap",
    figure: "98.1%",
    unit: "clinics unready",
    headline: "98.1% corridor clinics",
    submetric: "58-min double-transfer · 27-min Odisha lag",
    explanation:
      "Lack full CT + Neuro + O-Neg readiness, turning Euclidean nearest-PHC routing into fatal secondary transfers.",
    citation: "19-Corridor Audit (Injury Prevention) & CoERS TPL",
  },
  {
    id: "pmrahat-cliff",
    label: "PM-RAHAT 24h timeout loss",
    figure: "19.3%",
    unit: "claims stripped",
    headline: "19.3% PM-RAHAT loss",
    submetric: "4,332 / 22,481 victims stripped of ₹1.5L",
    explanation:
      "Overloaded Police SHOs miss the 24h eDAR verification deadline, cancelling NHA TMS 2.0 cashless cover.",
    citation: "Lok Sabha Unstarred Reply AU3077 (31 Jul 2026)",
  },
] as const;

const VGHDTA_CONDITIONS = [
  {
    code: "01 · Temporal",
    formula: "t_definitive - t_crash <= 60 min",
    detail: "Severe trauma patient crosses a definitive surgical bay within 60 minutes of T0",
  },
  {
    code: "02 · Clinical",
    formula: "CapMatch(h*, s_hat) = 1",
    detail: "Shift-verified CoERS TPL (CT + Neuro + Vent) and e-RaktKosh O-Neg blood match injury vector",
  },
  {
    code: "03 · Financial",
    formula: "PM_RAHAT_Unlocked = 1",
    detail: "Cryptographic SHO eDAR sign-off unlocks ₹1,50,000 cashless NHA TMS 2.0 care with ₹0 deposit",
  },
] as const;

function sineUnit(index: number, count: number): number {
  const angle = (index / Math.max(1, count - 1)) * Math.PI * 2 - 0.45;
  return Math.sin(angle);
}

function SineWaveOrb({
  organ,
  index,
  total,
  progress,
  reducedMotion,
}: {
  organ: GoldenHourOrgan;
  index: number;
  total: number;
  progress: MotionValue<number>;
  reducedMotion: boolean;
}) {
  const Icon = organ.icon;
  const unit = sineUnit(index, total);
  const yCompressedIn = Math.round(unit * 6);
  const yExtendedMid = Math.round(unit * 20);
  const yCompressedOut = Math.round(unit * -10);
  const yStatic = Math.round(unit * 14);

  const y = useTransform(
    progress,
    [0, 0.48, 1],
    reducedMotion ? [yStatic, yStatic, yStatic] : [yCompressedIn, yExtendedMid, yCompressedOut],
  );

  return (
    <motion.div
      title={`${organ.code} · ${organ.label}`}
      style={{ y }}
      className={`${organ.visibilityClass} size-12 shrink-0 items-center justify-center rounded-pill border border-border-subtle bg-surface text-ink-icon shadow-[var(--shadow-card)] transition-colors duration-150 hover:bg-chip hover:text-ink-black sm:size-14`}
    >
      <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
    </motion.div>
  );
}

function statCellBorderClass(idx: number): string {
  if (idx === 0) return "";
  if (idx === 1) return "border-t border-border-subtle sm:border-t-0 sm:border-l";
  if (idx === 2) return "border-t border-border-subtle lg:border-t-0 lg:border-l";
  return "border-t border-border-subtle sm:border-l lg:border-t-0";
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
  const reducedMotion = Boolean(useReducedMotion());

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    mass: 0.8,
  });

  const [typedStep, setTypedStep] = useState<number>(TOTAL_TYPING_STEPS);
  const [formulaExpanded, setFormulaExpanded] = useState<boolean>(false);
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
        const durationMs = 1750;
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
      <div className="mx-auto max-w-[1400px] px-6 sm:px-8 lg:px-12">
        {/* Scroll-Scrubbed Sine-Wave Compression/Extension Ribbon (zero idle looping animation) */}
        <div
          aria-hidden="true"
          className="overflow-clip py-8"
          data-testid="meaning-sine-ribbon"
        >
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            {GOLDEN_HOUR_ORGANS.map((organ, idx) => (
              <SineWaveOrb
                key={organ.id}
                organ={organ}
                index={idx}
                total={GOLDEN_HOUR_ORGANS.length}
                progress={smoothScroll}
                reducedMotion={reducedMotion}
              />
            ))}
          </div>
        </div>

        {/* Antigravity Typed Manifesto with Settling Spectral Cursor */}
        <div className="mt-10 sm:mt-14">
          <h2
            id="meaning-manifesto-heading"
            ref={manifestoRef}
            data-testid="manifesto-typed-heading"
            className="max-w-[1160px] text-[clamp(1.75rem,3.4vw,2.85rem)] leading-[1.22] font-[380] tracking-[-0.02em] text-ink-black"
          >
            <span className="sr-only">{MANIFESTO_STATEMENT}</span>
            <span aria-hidden="true" className="grid">
              <span className="pointer-events-none invisible col-start-1 row-start-1 select-none">
                {renderTypedManifestoSlice(TOTAL_TYPING_STEPS)}
                <span className="ml-2 inline-block h-[1.05em] w-[3px] align-baseline" />
              </span>
              <span className="col-start-1 row-start-1">
                {renderTypedManifestoSlice(typedStep)}
                <span
                  aria-hidden="true"
                  className={`ml-2 inline-block h-[1.05em] w-[3px] translate-y-[0.1em] rounded-pill bg-vermilion bg-[image:var(--cursor-spectral)] align-baseline transition-opacity duration-300 ${
                    isTypingComplete ? "opacity-65" : "opacity-100"
                  }`}
                />
              </span>
            </span>
          </h2>
        </div>

        {/* Open 4-Column Hairline Empirical Stat Ledger (zero nested card-in-card boxes) */}
        <div
          data-testid="meaning-stat-ledger"
          className="mt-14 overflow-clip rounded-[28px] border border-border-subtle bg-surface shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-border-subtle px-6 py-6 sm:flex-row sm:items-end sm:px-8">
            <div className="min-w-0">
              <p className="font-mono tabular text-xs text-ink-muted">
                Empirical baseline · 2025–2026 statutory record
              </p>
              <h3 className="mt-1 text-[20px] leading-7 font-[500] tracking-[-0.015em] text-ink-black sm:text-[22px]">
                Why India&apos;s highways cannot blink
              </h3>
              <p className="mt-1 max-w-2xl text-[14px] leading-6 text-ink-2">
                India and IIT Madras CoERS built eDAR, TPL, 108 fleets, 30,000+ Odisha Rakshaks, and
                NHA TMS 2.0—yet zero sub-second nervous system binds them between Minute 0 and Minute 60
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <PillLink
                href="/simulator"
                tone="chip"
                size="sm"
                icon={<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                Replay 58-min vs 24-min save
              </PillLink>
              <PillLink
                href="/sho"
                tone="ghost"
                size="sm"
                icon={<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                Inspect SHO eDAR desk
              </PillLink>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {EMPIRICAL_PROOF_CELLS.map((cell, idx) => (
              <div
                key={cell.id}
                className={`flex min-w-0 flex-col justify-between p-6 transition-colors duration-150 hover:bg-surface-subtle/60 sm:p-7 ${statCellBorderClass(idx)}`}
              >
                <div>
                  <p className="text-xs leading-4 text-ink-muted">{cell.label}</p>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-mono tabular text-[32px] leading-9 font-[500] tracking-[-0.025em] text-ink-black">
                      {cell.figure}
                    </span>
                    <span className="font-mono tabular text-xs text-ink-muted">{cell.unit}</span>
                  </div>
                  <p className="mt-2 font-mono tabular text-xs text-ink">{cell.submetric}</p>
                  <p className="mt-2 text-[13px] leading-5 text-ink-2">{cell.explanation}</p>
                </div>
                <p className="mt-4 font-mono text-[11px] leading-4 text-ink-muted">{cell.citation}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Open Architectural Split: Sacred Etymology + Optical Anatomy Hairline Table */}
        <div className="mt-12 grid grid-cols-1 gap-8 border-t border-border-subtle pt-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Etymology & Compressible VGHDTA-C Invariant */}
          <div className="min-w-0 lg:col-span-5">
            <p className="font-mono text-xs text-ink-muted">
              <span lang="or" className="font-odia font-sans">
                ଚକାଡୋଳା
              </span>{" "}
              · Bada Danda to NH-16
            </p>

            <h3 className="mt-2 text-[21px] leading-7 font-[500] tracking-[-0.015em] text-ink-black sm:text-[23px]">
              Chaka (wheel) + Dola (unblinking pupil)
            </h3>

            <p className="mt-3 text-[15px] leading-6 text-ink-2">
              In Kalinga iconography, <span className="font-medium text-ink">Chaka</span> denotes the
              round Nilachakra wheel of Puri and <span className="font-medium text-ink">Dola</span>{" "}
              the sleepless pupil watching every soul on the Bada Danda Grand Road. Chakadola
              translates that covenant onto NH-16 as a deterministic trauma reflex arc.
            </p>

            <div className="mt-6 border-t border-border-subtle pt-5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[14px] font-[500] text-ink">
                  <span aria-hidden="true" className="inline-block size-1.5 rounded-pill bg-sealed" />
                  <span>
                    North-star invariant · <span className="font-mono tabular">VGHDTA-C</span>
                  </span>
                </span>
                <button
                  type="button"
                  aria-expanded={formulaExpanded}
                  aria-controls="vghdta-conditions-disclosure"
                  onClick={() => setFormulaExpanded((v) => !v)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-pill px-3 text-xs font-medium text-ink-muted transition-colors duration-150 hover:bg-chip hover:text-ink-black active:scale-[0.98]"
                >
                  <span>{formulaExpanded ? "Minimize terms" : "Inspect 3 terms"}</span>
                  <ChevronDown
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={`transition-transform duration-200 ${formulaExpanded ? "rotate-180" : ""}`}
                  />
                </button>
              </div>

              <p className="mt-2 font-mono tabular text-xs leading-5 text-ink-2">
                VGHDTA-C = I(t_definitive &lt;= 60 min) × I(CapMatch = 1) × I(PM-RAHAT ₹1.5L = 1)
              </p>

              {/* Smooth grid-template-rows compression / extension */}
              <div
                id="vghdta-conditions-disclosure"
                inert={!formulaExpanded || undefined}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  formulaExpanded ? "mt-4 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="min-h-0 overflow-clip">
                  <dl className="divide-y divide-border-subtle border-t border-border-subtle">
                    {VGHDTA_CONDITIONS.map((term) => (
                      <div key={term.code} className="py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <dt className="font-mono tabular text-xs font-medium text-ink">
                            {term.code}
                          </dt>
                          <span className="font-mono tabular text-xs text-ink-muted">
                            {term.formula}
                          </span>
                        </div>
                        <dd className="mt-1 text-[13px] leading-5 text-ink-2">{term.detail}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Emblem Optical Anatomy Hairline Table (zero nested card boxes) */}
          <div className="min-w-0 lg:col-span-7">
            <div className="flex items-center gap-4 pb-4">
              <EyeEmblem active={false} size={56} />
              <div className="min-w-0">
                <p className="font-mono tabular text-xs text-ink-muted">
                  Sacred-tech optical geometry
                </p>
                <p className="mt-0.5 text-[15px] font-[500] text-ink-black">
                  Five functional components of the unblinking emblem
                </p>
              </div>
            </div>

            <dl className="divide-y divide-border-subtle border-t border-b border-border-subtle">
              {EMBLEM_ANATOMY_CALLOUTS.map((item) => (
                <div
                  key={item.index}
                  className="grid grid-cols-[28px_1fr] items-baseline gap-3 py-3 text-[13.5px] leading-5 sm:grid-cols-[32px_236px_1fr]"
                >
                  <dt className="font-mono tabular text-xs text-ink-muted">{item.index}</dt>
                  <dd className="font-[500] text-ink">{item.part}</dd>
                  <dd className="col-start-2 text-ink-2 sm:col-start-3">{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
