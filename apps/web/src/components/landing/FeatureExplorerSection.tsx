"use client";

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Cpu,
  ExternalLink,
  FileCheck2,
  HeartPulse,
  Languages,
  QrCode,
  Radio,
  ScanEye,
  ShieldCheck,
  Signal,
  Smartphone,
  WifiOff,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import React, { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { EyeEmblem } from "@/components/shell/EyeEmblem";
import { pwaUrl } from "@/lib/config";

export type SurfaceId = "console" | "vision" | "desks" | "pwa";

export interface SurfaceCta {
  label: string;
  href: string;
  primary?: boolean;
  external?: boolean;
}

export interface OperationalSurface {
  id: SurfaceId;
  index: string;
  title: string;
  routeBadge: string;
  summary: string;
  highlights: readonly string[];
  ctas: readonly SurfaceCta[];
}

export const OPERATIONAL_SURFACES: readonly OperationalSurface[] = [
  {
    id: "console",
    index: "01",
    title: "Command dashboard",
    routeBadge: "/console · /simulator",
    summary:
      "Live 96 km Odisha NH-16 trauma mesh uniting 4-microsecond Rust AIS-140 $EPB telemetry, ≤1.5 km Rakshak R-tree dispatch, capacitated M-08 hospital routing, 300 m ATCS green-waves, and Sanjaya/RATH GeoJSON export.",
    highlights: [
      "AIIMS Bhubaneswar M-09 60-min Ps 89% vs 31% Euclidean clinic transfer",
      "Tangi CHC 8-min airway pit-stop (R-02) & ≤1.5 km 3-Rakshak dispatch (F-04)",
      "300 m ATCS preemption + VEERA extrication (F-12) & Sanjaya GeoJSON (F-15)",
    ],
    ctas: [
      { label: "Go to command dashboard", href: "/console", primary: true },
      { label: "Run live Tangi 2W replay", href: "/simulator?clip=B&run=1" },
    ],
  },
  {
    id: "vision",
    index: "02",
    title: "Vision & ML studio",
    routeBadge: "/vision",
    summary:
      "Interactive ONNX laboratory running YOLO11n detection, M-02b DashcamCrashNet optical-flow shockwave curves, 50 Hz 7-channel 1D-TCN oscilloscopes, ₹690 Kavach-Tag hardware specs, and in-RAM DPDP Sec 7(f) redaction.",
    highlights: [
      "YOLO11n (10.72 MB) + M-02b DashcamCrashNet (350.8 KB 5-fold OOF ONNX)",
      "50 Hz 1D-TCN 7-ch IMU + ₹690 Kavach-Tag 865 MHz LoRa (0/47 STRIDE FPR, F-16)",
      "DPDP Sec 7(f) in-RAM Gaussian face & plate blur (0 /tmp disk spills)",
    ],
    ctas: [
      { label: "Launch vision & ML studio", href: "/vision", primary: true },
      { label: "Inspect Rule 02 matrix", href: "/benchmarks" },
    ],
  },
  {
    id: "desks",
    index: "03",
    title: "ER & SHO statutory desks",
    routeBadge: "/sho · /er · /audit",
    summary:
      "Synchronized clinical and police workstations closing the 19.3% PM-RAHAT 24-hour timeout cliff with 90-second SHO eDAR sign-off, live CoERS TPL shift pulses, e-RaktKosh O-Neg locks, and court-ready PDFs.",
    highlights: [
      "PM-RAHAT S.O. 2489(E) 24h countdown ring (₹1,50,000 NHA TMS 2.0)",
      "CoERS TPL 8-hour shift pulse + e-RaktKosh O-Neg 30-min soft-lock",
      "<1 ms (114 µs) Rust PDF 1.4 BSA 2023 Sec 63 court certificate",
    ],
    ctas: [
      { label: "Open SHO eDAR desk", href: "/sho", primary: true },
      { label: "Open ER trauma bay", href: "/er" },
      { label: "Verify Merkle & BSA PDF", href: "/audit" },
    ],
  },
  {
    id: "pwa",
    index: "04",
    title: "Offline Rakshak field PWA",
    routeBadge: ":3001 · /bystander",
    summary:
      "Zero-install Workbox field companion engineered for ₹8,000 highway phones: 5.67 MB offline precache, 64 deterministic Indic ATLS voice WAVs, 160-byte 2G SMS + Kavach-Tag LoRa cascade, and Zero-PII Rah-Veer handshakes.",
    highlights: [
      "5.67 MB / 12.00 MB precache with 64 Odia/Tamil/Hindi/English WAVs",
      "0% LLM hallucination lock (R-01) + 160B CHK1 2G SMS & ₹690 Kavach-Tag LoRa",
      "Non-exportable Ed25519 Rah-Veer (₹25,000) QR · SHA-256(pk_B) only",
    ],
    ctas: [
      { label: "Open bystander stage", href: "/bystander", primary: true },
      { label: "Launch standalone :3001", href: pwaUrl({ fast: true, lang: "or" }), external: true },
    ],
  },
] as const;

function renderSurfaceIcon(id: SurfaceId): ReactNode {
  switch (id) {
    case "console":
      return <Radio size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />;
    case "vision":
      return <ScanEye size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />;
    case "desks":
      return <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />;
    case "pwa":
      return <Smartphone size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />;
  }
}

function SurfaceActionLinks({
  ctas,
  darkStage = false,
  compact = false,
}: {
  ctas: readonly SurfaceCta[];
  darkStage?: boolean;
  compact?: boolean;
}) {
  const heightCls = compact
    ? "min-h-[44px] sm:min-h-[36px] px-3.5 text-[13px]"
    : "min-h-[44px] sm:min-h-[40px] px-4 text-[13.5px]";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {ctas.map((cta) => {
        const cls = cta.primary
          ? darkStage
            ? `press inline-flex ${heightCls} items-center gap-2 rounded-pill bg-[var(--logo-sclera-hi)] leading-5 font-medium text-[var(--ink-on-sky)] hover:opacity-92`
            : `press inline-flex ${heightCls} items-center gap-2 rounded-pill bg-action leading-5 font-medium text-on-action hover:opacity-92`
          : darkStage
            ? `press inline-flex ${heightCls} items-center gap-1.5 rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] leading-5 font-medium text-[var(--stage-obsidian-ink)] hover:opacity-90`
            : `press inline-flex ${heightCls} items-center gap-1.5 rounded-pill border border-hairline bg-surface leading-5 font-medium text-ink hover:bg-chip`;

        if (cta.external) {
          return (
            <a key={cta.label} href={cta.href} target="_blank" rel="noreferrer" className={cls}>
              <span>{cta.label}</span>
              <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
            </a>
          );
        }

        return (
          <Link key={cta.label} href={cta.href} className={cls}>
            <span>{cta.label}</span>
            {cta.primary ? (
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
          </Link>
        );
      })}
    </div>
  );
}

function CommandDashboardStage({ ctas }: { ctas: readonly SurfaceCta[] }) {
  return (
    <div
      data-testid="surface-stage-console"
      className="relative overflow-clip rounded-[28px] border border-border-subtle bg-surface bg-[image:var(--aura-card-glow)] p-6 shadow-[var(--shadow-card)] sm:rounded-[32px] sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <EyeEmblem active={true} size={28} />
          <div className="min-w-0">
            <p className="text-[14.5px] leading-snug font-medium text-ink sm:truncate">
              NH-16 Tangi–Bhubaneswar–Cuttack survival mesh
            </p>
            <p className="font-mono tabular text-xs text-ink-muted">
              96 km corridor · 18 HFR bays · ATCS + VEERA + Rakshak ≤1.5 km
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-2 font-mono tabular text-xs font-medium text-p3">
          <span aria-hidden="true" className="size-1.5 rounded-pill bg-p3" />
          <span>AIS-140 $EPB · 4 µs</span>
        </span>
      </div>

      {/* Unboxed schematic NH-16 survival trajectory miniature (>=14px SVG user-unit labels) */}
      <div className="tactical-grid border-b border-border-subtle py-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-mono tabular">M-09 60-min S(t) &amp; Tangi Km 364+200 pit-stop</span>
          <span className="font-mono tabular text-ink-2">M-08 solve 12 µs · Sanjaya GeoJSON sink</span>
        </div>

        <svg
          viewBox="0 0 560 168"
          role="img"
          aria-label="NH-16 trajectory comparing legacy double-transfer at 31 percent modeled 60-minute survival with CHAKADOLA 8-minute Tangi CHC airway pit-stop to AIIMS Bhubaneswar at 89 percent modeled 60-minute survival"
          className="mt-2 block h-auto w-full"
        >
          {/* Legacy rejected Euclidean transfer path */}
          <path
            d="M 48 104 Q 178 138 294 126 T 508 122"
            fill="none"
            stroke="var(--state-p1-critical)"
            strokeWidth="1.75"
            strokeDasharray="5 5"
            opacity="0.7"
          />
          {/* CHAKADOLA M-08 8-min airway pit-stop -> Level-1 trauma bay */}
          <path
            d="M 48 104 C 122 72, 176 62, 224 62 C 314 62, 404 46, 508 42"
            fill="none"
            stroke="var(--state-p3-ready)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Hawkes M-10 staging halo */}
          <circle cx="148" cy="70" r="14" fill="var(--accent-gemini-sky)" opacity="0.22" />
          <circle cx="148" cy="70" r="4" fill="var(--vortex-cobalt)" />

          {/* Crash origin */}
          <circle cx="48" cy="104" r="7.5" fill="var(--brand-vermilion)" />
          <circle cx="48" cy="104" r="3.2" fill="var(--logo-sclera-hi)" />

          {/* Tangi CHC 8-min Airway Pit-Stop */}
          <circle cx="224" cy="62" r="7.5" fill="var(--brand-gold)" />
          <circle cx="224" cy="62" r="3.2" fill="var(--logo-sclera-hi)" />

          {/* AIIMS Bhubaneswar Level-1 Bay */}
          <circle cx="508" cy="42" r="8.5" fill="var(--state-p3-ready)" />
          <circle cx="508" cy="42" r="3.5" fill="var(--logo-sclera-hi)" />

          <text x="16" y="132" style={{ fill: "var(--ink-primary)", fontSize: "14px", fontWeight: 500 }}>
            P1 crash (T0)
          </text>
          <text x="136" y="42" style={{ fill: "var(--ink-primary)", fontSize: "14px", fontWeight: 500 }}>
            Tangi CHC · 8-min pit-stop
          </text>
          <text x="316" y="24" style={{ fill: "var(--state-p3-ready)", fontSize: "14px", fontWeight: 600 }}>
            AIIMS Bhubaneswar · Ps 89%
          </text>
          <text x="172" y="156" style={{ fill: "var(--ink-muted)", fontSize: "14px" }}>
            Legacy clinic double-transfer · Ps 31% (60-min M-09)
          </text>
        </svg>
      </div>

      {/* 4 hairline corridor telemetry cells */}
      <dl className="grid grid-cols-2 divide-y divide-border-subtle border-b border-border-subtle sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="py-3.5 pr-3 sm:py-4">
          <dt className="text-xs text-ink-muted">M-09 60-min bay</dt>
          <dd className="mt-1 font-mono tabular text-[13.5px] font-medium text-p3">AIIMS · Ps 89%</dd>
        </div>
        <div className="py-3.5 sm:px-3.5 sm:py-4">
          <dt className="text-xs text-ink-muted">R-02 stabilization</dt>
          <dd className="mt-1 font-mono tabular text-[13.5px] font-medium text-ink">Tangi CHC 8-min</dd>
        </div>
        <div className="py-3.5 pr-3 sm:px-3.5 sm:py-4">
          <dt className="text-xs text-ink-muted">Corridor staging</dt>
          <dd className="mt-1 font-mono tabular text-[13.5px] font-medium text-ink">M-10 Hawkes λ(x,t)</dd>
        </div>
        <div className="py-3.5 sm:py-4 sm:pl-3.5">
          <dt className="text-xs text-ink-muted">Hot-path telemetry</dt>
          <dd className="mt-1 font-mono tabular text-[13.5px] font-medium text-ink">AIS-140 $EPB 4 µs</dd>
        </div>
      </dl>

      <div className="pt-5">
        <SurfaceActionLinks ctas={ctas} />
      </div>
    </div>
  );
}

function VisionStudioStage({ ctas }: { ctas: readonly SurfaceCta[] }) {
  return (
    <div
      data-testid="surface-stage-vision"
      className="relative overflow-clip rounded-[28px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] p-6 text-[var(--stage-obsidian-ink)] shadow-[var(--shadow-card)] [--ring-focus:var(--accent-gemini-sky)] sm:rounded-[32px] sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--stage-obsidian-border)] pb-4">
        <div className="flex items-center gap-2.5">
          <ScanEye size={16} strokeWidth={1.5} aria-hidden="true" className="text-[var(--stage-obsidian-muted)]" />
          <span className="font-mono tabular text-xs text-[var(--stage-obsidian-ink)]">
            yolo11n.onnx · M-02b DashcamCrashNet · 50 Hz 1D-TCN
          </span>
        </div>
        <span className="inline-flex items-center gap-2 font-mono tabular text-xs text-[var(--stage-obsidian-muted)]">
          <span aria-hidden="true" className="size-1.5 rounded-pill bg-[var(--logo-gold-hi)]" />
          <span>DPDP Sec 7(f) · RAM face/plate blur</span>
        </span>
      </div>

      {/* Unboxed ONNX bounding box + optical flow viewport (>=14px SVG user-unit labels) */}
      <div className="border-b border-[var(--stage-obsidian-border)] py-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular text-xs text-[var(--stage-obsidian-muted)]">
          <span>Clip A · NH-16 Km 388+400 · 640×360 ONNX tensor</span>
          <span className="text-[var(--stage-obsidian-ink)]">0 /tmp unredacted disk spills</span>
        </div>

        <svg
          viewBox="0 0 560 176"
          role="img"
          aria-label="YOLO11n ONNX vehicle bounding boxes with in-RAM Gaussian license plate and face redaction and optical flow velocity vectors"
          className="mt-3 block h-auto w-full"
        >
          <line x1="250" y1="26" x2="50" y2="168" stroke="var(--stage-obsidian-border)" strokeWidth="1.5" />
          <line x1="310" y1="26" x2="510" y2="168" stroke="var(--stage-obsidian-border)" strokeWidth="1.5" />
          <line
            x1="280"
            y1="30"
            x2="280"
            y2="168"
            stroke="var(--stage-obsidian-border)"
            strokeWidth="1.5"
            strokeDasharray="7 7"
          />

          <rect
            x="112"
            y="48"
            width="164"
            height="88"
            rx="6"
            fill="none"
            stroke="var(--logo-vermilion-hi)"
            strokeWidth="1.75"
          />
          <text x="112" y="36" style={{ fill: "var(--logo-vermilion-hi)", fontSize: "14px", fontWeight: 500 }}>
            YOLO11n car 0.92 · Δv 46.2 km/h
          </text>

          <rect
            x="352"
            y="72"
            width="118"
            height="80"
            rx="6"
            fill="none"
            stroke="var(--accent-gemini-sky)"
            strokeWidth="1.5"
          />
          <text x="352" y="64" style={{ fill: "var(--accent-gemini-sky)", fontSize: "14px", fontWeight: 500 }}>
            2W rider 0.89 · Track 07
          </text>

          <line x1="224" y1="90" x2="296" y2="76" stroke="var(--logo-gold-hi)" strokeWidth="2" />
          <circle cx="296" cy="76" r="2.8" fill="var(--logo-gold-hi)" />

          <rect
            x="156"
            y="108"
            width="86"
            height="22"
            rx="5"
            fill="var(--stage-obsidian-elevated)"
            stroke="var(--stage-obsidian-border)"
            strokeWidth="1"
          />
          <text x="166" y="124" style={{ fill: "var(--stage-obsidian-ink)", fontSize: "14px", fontWeight: 500 }}>
            VRN blur
          </text>
          <rect
            x="374"
            y="80"
            width="58"
            height="22"
            rx="9"
            fill="var(--stage-obsidian-elevated)"
            stroke="var(--stage-obsidian-border)"
            strokeWidth="1"
          />
          <text x="385" y="96" style={{ fill: "var(--stage-obsidian-ink)", fontSize: "14px", fontWeight: 500 }}>
            Face
          </text>
        </svg>
      </div>

      {/* Dual ML telemetry curves on a clean 2-column hairline grid (zero nested boxes) */}
      <div className="grid divide-y divide-[var(--stage-obsidian-border)] border-b border-[var(--stage-obsidian-border)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="py-4 sm:pr-5">
          <div className="flex items-center justify-between gap-2 font-mono tabular text-xs">
            <span className="text-[var(--stage-obsidian-ink)]">M-02b DashcamCrashNet</span>
            <span className="text-[var(--logo-vermilion-hi)]">P(crash) 0.93</span>
          </div>
          <svg viewBox="0 0 240 52" aria-hidden="true" className="mt-2 block h-auto w-full">
            <path
              d="M 4 44 L 44 43 L 82 40 L 114 36 L 138 10 L 162 16 L 196 29 L 236 33"
              fill="none"
              stroke="var(--logo-vermilion-hi)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="4"
              y1="26"
              x2="236"
              y2="26"
              stroke="var(--stage-obsidian-border)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
          </svg>
          <p className="mt-1 font-mono tabular text-[11.5px] text-[var(--stage-obsidian-muted)]">
            Optical-flow shockwave · 5-fold OOF 47.1% (8/17)
          </p>
        </div>

        <div className="py-4 sm:pl-5">
          <div className="flex items-center justify-between gap-2 font-mono tabular text-xs">
            <span className="text-[var(--stage-obsidian-ink)]">50 Hz 1D-TCN · Kavach-Tag</span>
            <span className="text-[var(--stage-obsidian-muted)]">22.6 KB · ₹690</span>
          </div>
          <svg viewBox="0 0 240 52" aria-hidden="true" className="mt-2 block h-auto w-full">
            <path
              d="M 4 31 L 32 29 L 56 33 L 78 28 L 98 8 L 108 46 L 118 14 L 132 32 L 176 31 L 236 31"
              fill="none"
              stroke="var(--accent-gemini-sky)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <p className="mt-1 font-mono tabular text-[11.5px] text-[var(--stage-obsidian-muted)]">
            0 / 47 STRIDE pothole FPR · 865 MHz LoRa (F-16)
          </p>
        </div>
      </div>

      <div className="pt-5">
        <SurfaceActionLinks ctas={ctas} darkStage={true} />
      </div>
    </div>
  );
}

function StatutoryDesksStage({ ctas }: { ctas: readonly SurfaceCta[] }) {
  return (
    <div
      data-testid="surface-stage-desks"
      className="relative overflow-clip rounded-[28px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:rounded-[32px] sm:p-8"
    >
      {/* Top row: PM-RAHAT S.O. 2489(E) 24h Countdown Ring + ₹1,50,000 NHA TMS 2.0 Unlock */}
      <div className="flex flex-col gap-5 border-b border-border-subtle pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative flex size-20 shrink-0 items-center justify-center">
            <svg viewBox="0 0 80 80" aria-hidden="true" className="size-20 -rotate-90">
              <circle cx="40" cy="40" r="33" fill="none" stroke="var(--bg-surface-chip)" strokeWidth="5.5" />
              <circle
                cx="40"
                cy="40"
                r="33"
                fill="none"
                stroke="var(--state-rahat-sealed)"
                strokeWidth="5.5"
                strokeDasharray="207.3"
                strokeDashoffset="18.6"
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute font-mono tabular text-xs font-medium text-ink">23:58h</span>
          </div>
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-xs text-sealed">
              <span aria-hidden="true" className="size-1.5 rounded-pill bg-sealed" />
              <span>PM-RAHAT S.O. 2489(E) · 24h verification clock</span>
            </p>
            <p className="mt-1 text-[17px] font-medium text-ink">₹1,50,000 NHA TMS 2.0 cashless cover</p>
            <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-muted">
              1-tap SHO eDAR Victim ID sign-off in &lt;90s prevents the 19.3% national timeout cliff
            </p>
          </div>
        </div>
      </div>

      {/* Hairline clinical-legal telemetry rows (zero nested bordered boxes) */}
      <div className="divide-y divide-border-subtle border-b border-border-subtle">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-start gap-3">
            <HeartPulse size={18} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-icon" />
            <div>
              <p className="text-[14.5px] font-medium text-ink">CoERS TPL shift pulse &amp; e-RaktKosh O-Neg soft-lock</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                CT functional · Neurosurgeon on-call · 4 units O-Neg PRBC reserved (UHI nic2008:86906)
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono tabular text-xs font-medium text-p3">
            <span aria-hidden="true" className="size-1.5 rounded-pill bg-p3" />
            <span>30-min bay lock</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-start gap-3">
            <FileCheck2 size={18} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-icon" />
            <div>
              <p className="text-[14.5px] font-medium text-ink">RFC 6962 Merkle chain &amp; BSA 2023 Sec 63 PDF 1.4</p>
              <p className="mt-0.5 font-mono tabular text-xs text-ink-muted">
                T0 Crash → T4 eDAR seal · zero-dependency Rust generator (&lt;1 ms / 114 µs)
              </p>
            </div>
          </div>
          <span className="font-mono tabular text-xs text-ink-muted">%PDF-1.4 · Ed25519</span>
        </div>
      </div>

      <div className="pt-5">
        <SurfaceActionLinks ctas={ctas} />
      </div>
    </div>
  );
}

function OfflinePwaStage({ ctas }: { ctas: readonly SurfaceCta[] }) {
  return (
    <div
      data-testid="surface-stage-pwa"
      className="relative overflow-clip rounded-[28px] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:rounded-[32px] sm:p-8"
    >
      <div className="grid items-center gap-8 lg:grid-cols-12">
        {/* Matte-obsidian smartphone hardware object (--phone-chassis) with clean hairline screen */}
        <div className="flex justify-center lg:col-span-6">
          <div
            className="relative w-full max-w-[292px] rounded-[42px] bg-[var(--phone-chassis)] p-2.5"
            style={{
              boxShadow:
                "inset 0 0 0 1.5px var(--phone-rim-highlight), 0 0 0 2px var(--phone-rim), var(--phone-shadow)",
            }}
          >
            <div className="overflow-clip rounded-[32px] border border-[var(--phone-bezel-inner)] bg-canvas text-ink">
              <div className="flex h-9 items-center justify-between border-b border-border-subtle bg-surface px-4 text-ink">
                <span className="font-mono tabular text-[11px] font-medium">10:08</span>
                <span
                  aria-hidden="true"
                  className="flex h-5 w-20 items-center justify-end rounded-pill bg-[var(--phone-island)] pr-2"
                >
                  <span className="size-2 rounded-pill bg-[var(--phone-camera-ring)]" />
                </span>
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <Signal size={12} strokeWidth={1.5} aria-hidden="true" />
                  <WifiOff size={12} strokeWidth={1.5} aria-hidden="true" />
                </span>
              </div>

              <div className="divide-y divide-border-subtle px-4">
                <div className="flex items-center justify-between gap-2 py-3 font-mono tabular text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-p3">
                    <span aria-hidden="true" className="size-1.5 rounded-pill bg-p3" />
                    <span>5.67 / 12.00 MB</span>
                  </span>
                  <span className="text-ink-muted">Airplane ready</span>
                </div>

                <div className="py-3">
                  <div className="flex items-center justify-between gap-1 text-[11px] text-ink-muted">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <Languages size={14} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                      <span>64 locked ATLS WAVs</span>
                    </span>
                    <span className="font-mono text-p3">0% LLM</span>
                  </div>
                  <p lang="or" className="font-odia mt-1.5 text-xs font-medium text-ink">
                    ହେଲମେଟ୍ ଜମା ଖୋଲନ୍ତୁ ନାହିଁ। ମୁଣ୍ଡକୁ ଦେହ ସହିତ ସିଧା ସ୍ଥିର ଧରି ରଖନ୍ତୁ।
                  </p>
                </div>

                <div className="py-2.5 font-mono tabular text-[11px] text-ink-muted">
                  160B CHK1 2G SMS + 865 MHz LoRa
                </div>

                <div className="flex items-center gap-2.5 py-3">
                  <QrCode size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-ink">Rah-Veer ₹25,000 PoA</p>
                    <p className="truncate font-mono text-[11px] text-ink-muted">Ed25519 · SHA-256(pk_B)</p>
                  </div>
                </div>
              </div>

              <div aria-hidden="true" className="flex h-4 items-center justify-center bg-surface">
                <span className="h-1 w-20 rounded-pill bg-ink/20" />
              </div>
            </div>
          </div>
        </div>

        {/* Right telemetry breakdown + action pills */}
        <div className="lg:col-span-6">
          <div className="divide-y divide-border-subtle border-b border-border-subtle">
            <div className="flex items-start gap-3 pb-4">
              <Cpu size={18} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-icon" />
              <div>
                <p className="text-[14.5px] font-medium text-ink">5.67 MB Workbox + ₹690 Kavach-Tag (F-16)</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-2">
                  22.6 KB INT8 1D-TCN crash gate, 4.70 MB 4-language ATLS voice bank (64×64 px controls), and optional ESP32-C3 + SX1262 LoRa beacon
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 py-4">
              <Activity size={18} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-icon" />
              <div>
                <p className="text-[14.5px] font-medium text-ink">Zero-PII Ed25519 Rah-Veer (₹25,000) QR</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-2">
                  Per-incident non-exportable WebCrypto keypair co-signed by arriving 108 EMT — zero name, phone, or address sent to police eDAR
                </p>
              </div>
            </div>
          </div>

          <div className="pt-5">
            <SurfaceActionLinks ctas={ctas} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeatureExplorerSection() {
  const [activeId, setActiveId] = useState<SurfaceId>("console");
  const reducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const rawPreviewY = useTransform(scrollYProgress, [0, 0.5, 1], [16, 0, -10]);
  const rawPreviewScale = useTransform(scrollYProgress, [0, 0.25, 0.85, 1], [0.97, 1, 1, 0.985]);
  const previewY = useSpring(rawPreviewY, { stiffness: 260, damping: 32, mass: 0.8 });
  const previewScale = useSpring(rawPreviewScale, { stiffness: 260, damping: 32, mass: 0.8 });

  const activeSurface = OPERATIONAL_SURFACES.find((s) => s.id === activeId) ?? OPERATIONAL_SURFACES[0]!;

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      next = (index + 1) % OPERATIONAL_SURFACES.length;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      next = (index - 1 + OPERATIONAL_SURFACES.length) % OPERATIONAL_SURFACES.length;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = OPERATIONAL_SURFACES.length - 1;
    }

    if (next >= 0) {
      e.preventDefault();
      const target = OPERATIONAL_SURFACES[next]!;
      setActiveId(target.id);
      triggerRefs.current[next]?.focus();
    }
  };

  return (
    <section
      ref={sectionRef}
      id="surfaces"
      aria-labelledby="surfaces-heading"
      className="relative scroll-mt-24 overflow-x-clip border-t border-hairline py-20 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1400px] px-6 lg:px-10">
        <div className="max-w-[740px]">
          <h2
            id="surfaces-heading"
            className="heading-gemini text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.025em] text-ink-black"
          >
            Four deployable surfaces, one closed golden-hour loop
          </h2>
          <p className="mt-4 text-[16px] leading-[1.6] text-ink-2 sm:text-[17px]">
            Switch across every live workstation in the repository — from the 96 km NH-16 survival console and ONNX
            vision studio to statutory hospital-police desks and the offline field PWA
          </p>
        </div>

        <div className="mt-12 grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left asymmetric column: Smooth accordion compression/extension (0px hover movement) */}
          <div className="lg:col-span-5">
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {OPERATIONAL_SURFACES.map((surface, idx) => {
                const selected = surface.id === activeSurface.id;
                return (
                  <div key={surface.id}>
                    <h3>
                      <button
                        ref={(el) => {
                          triggerRefs.current[idx] = el;
                        }}
                        id={`surface-tab-${surface.id}`}
                        type="button"
                        aria-expanded={selected}
                        aria-controls={`surface-disclosure-${surface.id}`}
                        onClick={() => setActiveId(surface.id)}
                        onKeyDown={(e) => onTriggerKeyDown(e, idx)}
                        className="press flex w-full items-center justify-between gap-3 px-3 py-4 text-left transition-colors duration-150 hover:bg-surface-subtle/60"
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`h-5 w-[2px] shrink-0 rounded-pill transition-colors duration-200 ${
                              selected ? "bg-vermilion" : "bg-border-subtle"
                            }`}
                          />
                          <span className="font-mono tabular text-xs text-ink-muted">{surface.index}</span>
                          <span className="min-w-0">
                            <span
                              className={`block truncate text-[19px] leading-[1.24] tracking-[-0.015em] transition-colors duration-150 sm:text-[21px] ${
                                selected ? "font-medium text-ink-black" : "font-[380] text-ink-muted hover:text-ink"
                              }`}
                            >
                              {surface.title}
                            </span>
                            <span className="mt-0.5 block font-mono tabular text-xs text-ink-muted sm:hidden">
                              {surface.routeBadge}
                            </span>
                          </span>
                        </span>

                        <span className="hidden shrink-0 items-center gap-1.5 font-mono tabular text-xs text-ink-muted sm:inline-flex">
                          {renderSurfaceIcon(surface.id)}
                          <span>{surface.routeBadge}</span>
                        </span>
                      </button>
                    </h3>

                    {/* Smooth CSS Grid 0fr <-> 1fr compression/extension disclosure (unconditional mount + inert prevents frame-0 snap) */}
                    <div
                      id={`surface-disclosure-${surface.id}`}
                      aria-hidden={!selected}
                      inert={!selected || undefined}
                      style={{
                        display: "grid",
                        gridTemplateRows: selected ? "1fr" : "0fr",
                        opacity: selected ? 1 : 0,
                        transition: reducedMotion
                          ? "none"
                          : "grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease",
                      }}
                    >
                      <div className="min-h-0 min-w-0 overflow-clip">
                        <div className="space-y-4 px-3 pt-1 pb-5 pl-8">
                          <p className="text-[14.5px] leading-[1.6] text-ink-2">{surface.summary}</p>
                          <ul className="space-y-1.5 text-[13.5px] leading-snug text-ink-2">
                            {surface.highlights.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <span
                                  aria-hidden="true"
                                  className="mt-2 inline-block size-1.5 shrink-0 rounded-pill bg-ink-muted"
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                          <SurfaceActionLinks ctas={surface.ctas} compact={true} />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right asymmetric column: Scroll-polished preview stage (bounce: 0, duration: 0.35, transform + opacity only) */}
          <motion.div
            style={reducedMotion ? undefined : { y: previewY, scale: previewScale }}
            className="min-w-0 will-change-transform lg:sticky lg:top-24 lg:col-span-7"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeSurface.id}
                id={`surface-panel-${activeSurface.id}`}
                role="region"
                aria-labelledby={`surface-tab-${activeSurface.id}`}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.99 }}
                transition={reducedMotion ? { duration: 0.15 } : { type: "spring", bounce: 0, duration: 0.35 }}
              >
                {activeSurface.id === "console" ? <CommandDashboardStage ctas={activeSurface.ctas} /> : null}
                {activeSurface.id === "vision" ? <VisionStudioStage ctas={activeSurface.ctas} /> : null}
                {activeSurface.id === "desks" ? <StatutoryDesksStage ctas={activeSurface.ctas} /> : null}
                {activeSurface.id === "pwa" ? <OfflinePwaStage ctas={activeSurface.ctas} /> : null}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
