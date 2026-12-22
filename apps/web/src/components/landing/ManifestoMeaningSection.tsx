"use client";

import {
  Activity,
  Ambulance,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EyeEmblem } from "@/components/shell/EyeEmblem";
import { PillLink } from "@/components/ui/Pill";

export const MANIFESTO_STATEMENT =
  "Chakadola (ଚକାଡୋଳା) means the round, eyelid-less eyes of Mahaprabhu Shree Jagannath - carved without eyelids because in the fraction of a second a protector blinks, a traveller on the Grand Road falls unseen.";

const MANIFESTO_PREFIX = "Chakadola (";
const MANIFESTO_ODIA_SYLLABLES = ["ଚ", "କା", "ଡୋ", "ଳା"] as const;
const MANIFESTO_SUFFIX =
  ") means the round, eyelid-less eyes of Mahaprabhu Shree Jagannath - carved without eyelids because in the fraction of a second a protector blinks, a traveller on the Grand Road falls unseen.";

const TOTAL_TYPING_STEPS =
  MANIFESTO_PREFIX.length + MANIFESTO_ODIA_SYLLABLES.length + MANIFESTO_SUFFIX.length;

const INITIAL_SCROLL_REVEAL_STEP = MANIFESTO_PREFIX.length + MANIFESTO_ODIA_SYLLABLES.length + 2;

export interface GoldenHourOrgan {
  id: string;
  code: string;
  label: string;
  detail: string;
  href: string;
  ctaLabel: string;
  icon: LucideIcon;
  visibilityClass: string;
}

export const GOLDEN_HOUR_ORGANS: readonly GoldenHourOrgan[] = [
  {
    id: "core",
    code: "T0",
    label: "Unblinking Chakadola core",
    detail: "Sub-second sensor fusion across 96 km NH-16 Balugaon–Cuttack mesh",
    href: "/console",
    ctaLabel: "Open live NH-16 mesh",
    icon: Eye,
    visibilityClass: "inline-flex",
  },
  {
    id: "rtsp",
    code: "F-01",
    label: "Roadside RTSP vision kinematics",
    detail: "YOLO11n + M-02b 5-fold OOF crash detector (47.1% recall, 8/17)",
    href: "/vision",
    ctaLabel: "Open Vision & ML studio",
    icon: Video,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "ais140",
    code: "F-02",
    label: "AIS-140 $EPB & 865 MHz LoRa",
    detail: "Rust TCP :9140 XOR-verified collision frames parsed in <1.8 ms",
    href: "/console",
    ctaLabel: "Inject AIS-140 $EPB",
    icon: Radio,
    visibilityClass: "inline-flex",
  },
  {
    id: "mobile",
    code: "F-03",
    label: "Offline 22.6 KB 1D-TCN crash gate",
    detail: "50 Hz IMU + acoustic gate with 0 / 47 real STRIDE pothole false alarms",
    href: "/bystander",
    ctaLabel: "Test offline 1D-TCN gate",
    icon: Smartphone,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "voice",
    code: "F-05",
    label: "64-WAV Odia, Tamil, Hindi ATLS voice",
    detail: "Deterministic R-01 locked audio prompts with 0% LLM hallucination",
    href: "/vision",
    ctaLabel: "Audition 64-WAV bank",
    icon: Volume2,
    visibilityClass: "inline-flex",
  },
  {
    id: "triage",
    code: "E-04",
    label: "Deterministic ATLS clinical state",
    detail: "4-turn Platinum-10 airway, hemorrhage, consciousness & entrapment FSM",
    href: "/bystander",
    ctaLabel: "Open Rakshak ATLS coach",
    icon: Activity,
    visibilityClass: "hidden lg:inline-flex",
  },
  {
    id: "emas",
    code: "F-06",
    label: "108 EMAS survival dispatch",
    detail: "Routes ALS/BLS units with 8-min CHC airway pit-stop when airway ≠ PATENT",
    href: "/simulator?clip=B&run=1",
    ctaLabel: "Run live Tangi 2W replay",
    icon: Ambulance,
    visibilityClass: "inline-flex",
  },
  {
    id: "tpl",
    code: "E-05",
    label: "Live CoERS TPL trauma bay",
    detail: "18 real NH-16 ABDM HFR hospitals with shift-verified CT, Neuro & OT",
    href: "/er",
    ctaLabel: "Open ER trauma bay desk",
    icon: Hospital,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "blood",
    code: "E-06",
    label: "e-RaktKosh O-Neg blood reserve",
    detail: "ABDM UHI nic2008:86906 live O-Negative & PRBC 30-min soft-lock",
    href: "/er",
    ctaLabel: "Check e-RaktKosh stock",
    icon: Droplets,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "dpdp",
    code: "F-14",
    label: "DPDP Sec 7(f) RAM privacy guard",
    detail: "In-RAM Gaussian face and license-plate blur with 0 /tmp disk spills",
    href: "/vision",
    ctaLabel: "Inspect DPDP Sec 7(f) log",
    icon: ShieldCheck,
    visibilityClass: "hidden lg:inline-flex",
  },
  {
    id: "rahveer",
    code: "F-08",
    label: "Zero-PII Ed25519 Rah-Veer token",
    detail: "₹25,000 Good Samaritan DBT with SHA-256(pk_B) and 0 bytes PII in eDAR",
    href: "/audit",
    ctaLabel: "Verify Zero-PII PoA claim",
    icon: KeyRound,
    visibilityClass: "hidden sm:inline-flex",
  },
  {
    id: "pmrahat",
    code: "F-07",
    label: "Sub-5-min PM-RAHAT cashless pre-auth",
    detail: "1-tap Police SHO eDAR Victim ID sign-off unlocking ₹1.5L NHA TMS 2.0 care",
    href: "/sho",
    ctaLabel: "Open Police SHO eDAR desk",
    icon: FileCheck2,
    visibilityClass: "inline-flex",
  },
  {
    id: "solver",
    code: "M-08",
    label: "Sub-4 ms Rust survival solver",
    detail: "Constrained non-linear survival maximizer + M-09 hazard & M-10 staging",
    href: "/benchmarks",
    ctaLabel: "Inspect <4 ms SLA gates",
    icon: Cpu,
    visibilityClass: "hidden lg:inline-flex",
  },
  {
    id: "merkle",
    code: "F-09",
    label: "RFC 6962 Merkle & BSA Sec 63 PDF",
    detail: "Tamper-evident T0–T4 hash chain + <1 ms in-process PDF 1.4 certificate",
    href: "/audit",
    ctaLabel: "Inspect BSA Sec 63 PDF",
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
      "National severity climbed from 21.6 in 2005 to 36.7 deaths per 100 crashes in 2025 (~50% dying in the Platinum 10 Minutes)",
    citation: "MoRTH Road Accidents in India 2025",
  },
  {
    id: "odisha-severity",
    label: "Odisha crash severity",
    figure: "50.7",
    unit: "deaths / 100 crashes",
    headline: "50.7 severity in Odisha",
    submetric: "49.6 (2024) → 50.7 (2025) vs 36.7 national",
    explanation:
      "38% higher crash lethality than national average - 6,483 deaths in 2025 (>1 life lost per 2 crashes; 66.1% aged 18–45)",
    citation: "MoRTH 2025 · Host state of PanIIT Summit 2027",
  },
  {
    id: "corridor-clinics",
    label: "Corridor & bystander gap",
    figure: "98.1%",
    unit: "clinics unready",
    headline: "98.1% corridor clinics",
    submetric: "58-min double-transfer · 33% PII bystander fear",
    explanation:
      "Lack full CT + Neuro + O-Neg (27-min Odisha lag), while Rah-Veer ₹25k Clause 7.1 letterhead PII deters 33% of witnesses",
    citation: "19-Corridor Audit, CoERS TPL & Rah-Veer 2025",
  },
  {
    id: "pmrahat-cliff",
    label: "PM-RAHAT 24h timeout loss",
    figure: "19.3%",
    unit: "claims stripped",
    headline: "19.3% PM-RAHAT loss",
    submetric: "4,332 / 22,481 (3,674 timeouts + 658 rejected)",
    explanation:
      "24h police eDAR delays strip ₹1.5L NHA TMS 2.0 cover - prompting Odisha's Oct 2026 DC → DGP emergency directive",
    citation: "Lok Sabha Unstarred Reply AU3077 (31 Jul 2026)",
  },
] as const;

const VGHDTA_CONDITIONS = [
  {
    code: "01 · Temporal",
    formula: "t_definitive − t_crash ≤ 60 min",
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
  selected,
  onSelect,
  progress,
  reducedMotion,
}: {
  organ: GoldenHourOrgan;
  index: number;
  total: number;
  selected: boolean;
  onSelect: () => void;
  progress: MotionValue<number>;
  reducedMotion: boolean;
}) {
  const Icon = organ.icon;
  const unit = sineUnit(index, total);
  const yCompressedIn = Math.round(unit * 6);
  const yExtendedMid = Math.round(unit * 18);
  const yCompressedOut = Math.round(unit * -10);
  const yStatic = Math.round(unit * 12);

  const y = useTransform(
    progress,
    [0, 0.48, 1],
    reducedMotion ? [yStatic, yStatic, yStatic] : [yCompressedIn, yExtendedMid, yCompressedOut],
  );

  return (
    <motion.button
      type="button"
      style={{ y }}
      aria-pressed={selected}
      aria-label={`${organ.code}: ${organ.label}`}
      onClick={onSelect}
      className={`press ${organ.visibilityClass} size-[44px] shrink-0 items-center justify-center rounded-pill border shadow-[var(--shadow-card)] focus-visible:z-10 focus-visible:-outline-offset-2 sm:size-11 md:size-12 xl:size-14 ${
        selected
          ? "border-ink bg-chip text-ink-black"
          : "border-hairline bg-surface text-ink-icon hover:bg-chip hover:text-ink-black"
      }`}
    >
      <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
    </motion.button>
  );
}

function statCellBorderClass(idx: number): string {
  if (idx === 0) return "";
  if (idx === 1) return "border-t border-hairline sm:border-t-0 sm:border-l";
  if (idx === 2) return "border-t border-hairline lg:border-t-0 lg:border-l";
  return "border-t border-hairline sm:border-l lg:border-t-0";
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

  const [selectedOrganIdx, setSelectedOrganIdx] = useState<number>(0);
  const [typedStep, setTypedStep] = useState<number>(TOTAL_TYPING_STEPS);
  const [formulaExpanded, setFormulaExpanded] = useState<boolean>(false);
  const hasPlayedRef = useRef(false);

  const stepOrgan = useCallback((delta: number) => {
    setSelectedOrganIdx(
      (prev) => (prev + delta + GOLDEN_HOUR_ORGANS.length) % GOLDEN_HOUR_ORGANS.length,
    );
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setTypedStep(TOTAL_TYPING_STEPS);
      return;
    }
    const target = manifestoRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;

    // Guard against flash-erase if already in viewport on initial mount / deep-link (#meaning)
    const initialRect = target.getBoundingClientRect();
    if (initialRect.top < window.innerHeight * 0.92 && initialRect.bottom > 0) {
      hasPlayedRef.current = true;
      return;
    }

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
  const activeOrgan = GOLDEN_HOUR_ORGANS[selectedOrganIdx] ?? GOLDEN_HOUR_ORGANS[0]!;
  const organPositionText = `${String(selectedOrganIdx + 1).padStart(2, "0")} / ${String(GOLDEN_HOUR_ORGANS.length).padStart(2, "0")}`;

  return (
    <section
      id="meaning"
      ref={sectionRef}
      aria-labelledby="meaning-manifesto-heading"
      className="relative scroll-mt-24 overflow-x-clip py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1400px] px-6 sm:px-8 lg:px-12">
        {/* Interactive Scroll-Scrubbed Sine-Wave Organ Ribbon + Hairline Readout */}
        <div data-testid="meaning-sine-ribbon">
          <div className="overflow-clip py-7">
            <div
              role="group"
              aria-label="Golden-hour trauma mesh organs"
              className="flex items-center justify-between gap-1.5 sm:gap-2 md:gap-2.5 lg:gap-3"
            >
              {GOLDEN_HOUR_ORGANS.map((organ, idx) => (
                <SineWaveOrb
                  key={organ.id}
                  organ={organ}
                  index={idx}
                  total={GOLDEN_HOUR_ORGANS.length}
                  selected={idx === selectedOrganIdx}
                  onSelect={() => setSelectedOrganIdx(idx)}
                  progress={smoothScroll}
                  reducedMotion={reducedMotion}
                />
              ))}
            </div>
          </div>

          {/* Compact Hairline Organ Readout + 14/14 Mobile/Keyboard Stepper + 1-Click Route */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-hairline py-3">
            <div className="flex min-w-0 items-center gap-2.5 text-[13px] leading-5">
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepOrgan(-1)}
                  aria-label="Previous golden-hour organ"
                  className="press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black sm:size-9 sm:min-h-0 sm:min-w-0"
                >
                  <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                </button>
                <span className="font-mono tabular text-xs text-ink-muted">{organPositionText}</span>
                <button
                  type="button"
                  onClick={() => stepOrgan(1)}
                  aria-label="Next golden-hour organ"
                  className="press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black sm:size-9 sm:min-h-0 sm:min-w-0"
                >
                  <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <span aria-hidden="true" className="text-ink-muted">
                ·
              </span>
              <p className="min-w-0 text-ink-2">
                <span className="font-mono tabular text-xs font-medium text-ink">
                  {activeOrgan.code}
                </span>{" "}
                <span className="font-[500] text-ink-black">{activeOrgan.label}</span>
                <span className="hidden text-ink-muted md:inline"> - {activeOrgan.detail}</span>
              </p>
            </div>

            <Link
              href={activeOrgan.href}
              className="press inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-pill px-3.5 text-[13px] font-medium text-link hover:bg-tint-sky sm:min-h-[36px]"
            >
              <span>{activeOrgan.ctaLabel}</span>
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Antigravity Typed Manifesto with Solid Hingula Vermilion Cursor */}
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
                  className={`ml-2 inline-block h-[1.05em] w-[3px] translate-y-[0.1em] rounded-pill bg-vermilion align-baseline transition-opacity duration-500 ${
                    isTypingComplete ? "opacity-0" : "opacity-100"
                  }`}
                />
              </span>
            </span>
          </h2>
        </div>

        {/* Open 4-Column Hairline Empirical Stat Ledger (zero nested card-in-card boxes) */}
        <div
          data-testid="meaning-stat-ledger"
          className="mt-12 overflow-clip rounded-[28px] border border-hairline bg-surface shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-hairline px-6 py-6 lg:flex-row lg:items-end sm:px-8">
            <div className="min-w-0">
              <p className="font-mono tabular text-xs text-ink-muted">
                Empirical baseline · 2025–2026 statutory record
              </p>
              <h3 className="mt-1 text-[20px] leading-7 font-[500] tracking-[-0.015em] text-ink-black sm:text-[22px]">
                Why India&apos;s highways cannot blink
              </h3>
              <p className="mt-1 max-w-2xl text-[14px] leading-6 text-ink-2">
                India and IIT Madras CoERS built eDAR, TPL, 108 fleets, 30,000+ Odisha Rakshaks, and
                NHA TMS 2.0 - yet zero sub-second nervous system binds them between Minute 0 and Minute 60.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <PillLink
                href="/simulator?clip=B&run=1"
                tone="chip"
                size="sm"
                className="min-h-[44px] sm:min-h-9"
                icon={<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                Run live Tangi 2W replay
              </PillLink>
              <PillLink
                href="/sho"
                tone="ghost"
                size="sm"
                className="min-h-[44px] sm:min-h-9"
                icon={<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                SHO eDAR desk
              </PillLink>
              <PillLink
                href="/audit"
                tone="ghost"
                size="sm"
                className="min-h-[44px] sm:min-h-9"
                icon={<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                Zero-PII Rah-Veer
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
        <div className="mt-12 grid grid-cols-1 gap-8 border-t border-hairline pt-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Etymology & Compressible VGHDTA-C Invariant */}
          <div className="min-w-0 lg:col-span-5">
            <p className="text-xs text-ink-muted">
              <span lang="or" className="font-odia">
                ଚକାଡୋଳା
              </span>{" "}
              <span className="font-mono">· Bada Danda to NH-16</span>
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

            <div className="mt-6 border-t border-hairline pt-5">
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
                  className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill px-3.5 text-xs font-medium text-ink-muted hover:bg-chip hover:text-ink-black sm:min-h-[36px]"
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
                VGHDTA-C = I(t_definitive ≤ 60 min) × I(CapMatch = 1) × I(PM-RAHAT ₹1.5L = 1)
              </p>

              {/* Smooth grid-template-rows compression / extension */}
              <div
                id="vghdta-conditions-disclosure"
                inert={!formulaExpanded || undefined}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  formulaExpanded ? "mt-4 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="min-h-0 min-w-0 overflow-clip">
                  <dl className="divide-y divide-hairline border-t border-hairline">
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

            <dl className="divide-y divide-hairline border-t border-b border-hairline">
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
