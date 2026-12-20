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
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
      "Live 96 km Odisha NH-16 trauma mesh uniting 4-microsecond Rust AIS-140 $EPB telemetry, capacitated M-08 hospital routing, two-tier 8-minute airway pit-stops, and M-10 Hawkes ambulance staging.",
    highlights: [
      "AIIMS Bhubaneswar Ps 89% vs 31% Euclidean clinic transfer",
      "Tangi CHC 8-min airway pit-stop (R-02) with ALS hold",
      "M-10 Hawkes corridor staging & AIS-140 $EPB 4 µs parse",
    ],
    ctas: [
      { label: "Go to command dashboard", href: "/console", primary: true },
      { label: "Replay S1 vs legacy", href: "/simulator" },
    ],
  },
  {
    id: "vision",
    index: "02",
    title: "Vision & ML studio",
    routeBadge: "/vision",
    summary:
      "Interactive ONNX laboratory running YOLO11n detection, M-02b DashcamCrashNet optical-flow shockwave curves, 50 Hz 7-channel 1D-TCN oscilloscopes, and in-RAM DPDP Sec 7(f) Gaussian redaction.",
    highlights: [
      "YOLO11n (10.72 MB) + M-02b DashcamCrashNet (350.8 KB ONNX)",
      "50 Hz 1D-TCN 7-ch IMU + audio waveform (0/47 STRIDE FPR)",
      "DPDP Sec 7(f) in-RAM face & plate blur (0 /tmp disk spills)",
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
      "Zero-install Workbox field companion engineered for ₹8,000 highway phones: 5.67 MB offline precache, 64 deterministic Indic ATLS voice WAVs, 160-byte 2G SMS cascade, and Zero-PII Rah-Veer handshakes.",
    highlights: [
      "5.67 MB / 12.00 MB precache with 64 Odia/Tamil/Hindi/English WAVs",
      "0% LLM hallucination lock (R-01) + 160B CHK1 2G sms:112 fallback",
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
      return <Radio size={17} strokeWidth={1.75} aria-hidden="true" />;
    case "vision":
      return <ScanEye size={17} strokeWidth={1.75} aria-hidden="true" />;
    case "desks":
      return <ShieldCheck size={17} strokeWidth={1.75} aria-hidden="true" />;
    case "pwa":
      return <Smartphone size={17} strokeWidth={1.75} aria-hidden="true" />;
  }
}

function SurfaceActionLinks({ ctas, darkStage = false }: { ctas: readonly SurfaceCta[]; darkStage?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {ctas.map((cta) => {
        const cls = cta.primary
          ? darkStage
            ? "press inline-flex min-h-[40px] items-center gap-2 rounded-pill bg-[var(--accent-gemini-sky)] px-4.5 text-[13.5px] leading-5 font-medium text-[var(--ink-on-sky)] hover:brightness-95"
            : "press inline-flex min-h-[40px] items-center gap-2 rounded-pill bg-action px-4.5 text-[13.5px] leading-5 font-medium text-on-action hover:opacity-92"
          : darkStage
            ? "press inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] px-4 text-[13.5px] leading-5 font-medium text-[var(--stage-obsidian-ink)] hover:opacity-90"
            : "press inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border border-hairline bg-surface px-4 text-[13.5px] leading-5 font-medium text-ink hover:bg-chip";

        if (cta.external) {
          return (
            <a key={cta.label} href={cta.href} target="_blank" rel="noreferrer" className={cls}>
              <span>{cta.label}</span>
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
          );
        }

        return (
          <Link key={cta.label} href={cta.href} className={cls}>
            <span>{cta.label}</span>
            {cta.primary ? (
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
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
      className="relative overflow-clip rounded-[32px] border border-hairline bg-surface bg-[image:var(--aura-card-glow)] p-5 shadow-[var(--shadow-card)] sm:rounded-[40px] sm:p-7"
    >
      <div className="rounded-[24px] border border-hairline bg-surface p-4 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <EyeEmblem active={true} size={28} />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-[540] text-ink">NH-16 Tangi–Bhubaneswar–Cuttack survival mesh</p>
              <p className="font-mono tabular text-xs text-ink-muted">96 km corridor · 18 HFR trauma bays · live SSE</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-tint-p3 px-3 py-1 font-mono tabular text-xs font-medium text-p3">
            <Radio size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>AIS-140 $EPB · 4 µs</span>
          </span>
        </div>

        {/* Schematic NH-16 survival trajectory miniature */}
        <div className="tactical-grid my-4 overflow-clip rounded-[18px] border border-hairline bg-surface-subtle p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="font-mono tabular">Incident S1 · Km 364+200 LHS (Tangi)</span>
            <span className="font-mono tabular font-medium text-ink-2">M-08 solve: 12 µs · +58 pts survival delta</span>
          </div>

          <svg
            viewBox="0 0 560 156"
            role="img"
            aria-label="NH-16 trajectory comparing legacy 58-minute double-transfer with CHAKADOLA 8-minute Tangi CHC airway pit-stop to AIIMS Bhubaneswar at 89 percent survival"
            className="mt-2 block h-auto w-full"
          >
            {/* Legacy rejected Euclidean transfer path */}
            <path
              d="M 48 98 Q 178 134 294 122 T 504 118"
              fill="none"
              stroke="var(--state-p1-critical)"
              strokeWidth="2"
              strokeDasharray="5 5"
              opacity="0.72"
            />
            {/* CHAKADOLA M-08 8-min airway pit-stop -> Level-1 trauma bay */}
            <path
              d="M 48 98 C 122 68, 176 58, 224 58 C 314 58, 404 42, 504 38"
              fill="none"
              stroke="var(--state-p3-ready)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Hawkes M-10 staging halo */}
            <circle cx="152" cy="66" r="16" fill="var(--accent-gemini-sky)" opacity="0.28" />
            <circle cx="152" cy="66" r="4.5" fill="var(--vortex-cobalt)" />

            {/* Crash origin */}
            <circle cx="48" cy="98" r="8" fill="var(--brand-vermilion)" />
            <circle cx="48" cy="98" r="3.5" fill="var(--logo-sclera-hi)" />

            {/* Tangi CHC 8-min Airway Pit-Stop */}
            <circle cx="224" cy="58" r="8" fill="var(--brand-gold)" />
            <circle cx="224" cy="58" r="3.5" fill="var(--logo-sclera-hi)" />

            {/* AIIMS Bhubaneswar Level-1 Bay */}
            <circle cx="504" cy="38" r="9" fill="var(--state-p3-ready)" />
            <circle cx="504" cy="38" r="3.8" fill="var(--logo-sclera-hi)" />

            {/* Labels */}
            <text x="28" y="122" style={{ fill: "var(--ink-primary)", fontSize: "11px", fontWeight: 600 }}>
              P1 crash (T0)
            </text>
            <text x="160" y="38" style={{ fill: "var(--ink-primary)", fontSize: "11px", fontWeight: 600 }}>
              Tangi CHC · 8-min airway pit-stop
            </text>
            <text x="348" y="24" style={{ fill: "var(--state-p3-ready)", fontSize: "11.5px", fontWeight: 700 }}>
              AIIMS Bhubaneswar · Ps 89%
            </text>
            <text x="242" y="144" style={{ fill: "var(--ink-muted)", fontSize: "10.5px" }}>
              Bypassed unequipped clinic · Legacy 58 min double-transfer (Ps 31%)
            </text>
          </svg>
        </div>

        {/* 4 live corridor telemetry cells */}
        <dl className="grid grid-cols-2 gap-3 border-b border-hairline pb-4 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-ink-muted">Optimal Level-1 bay</dt>
            <dd className="mt-0.5 font-mono tabular text-[13.5px] font-semibold text-p3">AIIMS · Ps 89%</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">R-02 stabilization</dt>
            <dd className="mt-0.5 font-mono tabular text-[13.5px] font-semibold text-ink">Tangi CHC 8-min</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Corridor staging</dt>
            <dd className="mt-0.5 font-mono tabular text-[13.5px] font-semibold text-ink">M-10 Hawkes λ(x,t)</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Hot-path telemetry</dt>
            <dd className="mt-0.5 font-mono tabular text-[13.5px] font-semibold text-ink">AIS-140 $EPB 4 µs</dd>
          </div>
        </dl>

        <div className="pt-4">
          <SurfaceActionLinks ctas={ctas} />
        </div>
      </div>
    </div>
  );
}

function VisionStudioStage({ ctas }: { ctas: readonly SurfaceCta[] }) {
  return (
    <div
      data-testid="surface-stage-vision"
      className="relative overflow-clip rounded-[32px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian)] p-5 text-[var(--stage-obsidian-ink)] shadow-[var(--shadow-card)] sm:rounded-[40px] sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--stage-obsidian-border)] pb-4">
        <div className="flex items-center gap-2">
          <ScanEye size={17} strokeWidth={1.75} aria-hidden="true" className="text-[var(--accent-gemini-sky)]" />
          <span className="font-mono tabular text-xs font-medium text-[var(--stage-obsidian-ink)]">
            yolo11n.onnx · M-02b DashcamCrashNet · 50 Hz 1D-TCN
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-pill border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] px-3 py-1 font-mono tabular text-xs text-[var(--logo-gold-hi)]">
          DPDP Sec 7(f) · RAM face/plate blur
        </span>
      </div>

      {/* Simulated ONNX bounding box + optical flow viewport */}
      <div className="mt-4 overflow-clip rounded-[20px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular text-xs text-[var(--stage-obsidian-muted)]">
          <span>Clip A · NH-16 Km 388+400 · 640×360 ONNX tensor</span>
          <span className="text-[var(--accent-gemini-sky)]">0 /tmp unredacted disk spills</span>
        </div>

        <svg
          viewBox="0 0 560 172"
          role="img"
          aria-label="YOLO11n ONNX vehicle bounding boxes with in-RAM Gaussian license plate and face redaction and optical flow velocity vectors"
          className="mt-3 block h-auto w-full"
        >
          {/* Perspective highway lane markers */}
          <line x1="250" y1="24" x2="54" y2="164" stroke="var(--stage-obsidian-border)" strokeWidth="2" />
          <line x1="310" y1="24" x2="506" y2="164" stroke="var(--stage-obsidian-border)" strokeWidth="2" />
          <line
            x1="280"
            y1="28"
            x2="280"
            y2="164"
            stroke="var(--stage-obsidian-border)"
            strokeWidth="1.5"
            strokeDasharray="7 7"
          />

          {/* YOLO11n Detection Box 1: Impacting vehicle */}
          <rect
            x="166"
            y="48"
            width="136"
            height="82"
            rx="6"
            fill="none"
            stroke="var(--logo-vermilion-hi)"
            strokeWidth="2"
          />
          <text x="172" y="42" style={{ fill: "var(--logo-vermilion-hi)", fontSize: "11px", fontWeight: 600 }}>
            YOLO11n car 0.92 · Δv 46.2 km/h
          </text>

          {/* YOLO11n Detection Box 2: Adjacent two-wheeler */}
          <rect
            x="336"
            y="64"
            width="92"
            height="74"
            rx="6"
            fill="none"
            stroke="var(--accent-gemini-sky)"
            strokeWidth="1.8"
          />
          <text x="338" y="57" style={{ fill: "var(--accent-gemini-sky)", fontSize: "10.5px", fontWeight: 600 }}>
            2W rider 0.89 · Track 07
          </text>

          {/* Optical flow shock vectors */}
          <line x1="234" y1="88" x2="292" y2="74" stroke="var(--logo-gold-hi)" strokeWidth="2.2" />
          <circle cx="292" cy="74" r="3" fill="var(--logo-gold-hi)" />

          {/* DPDP Sec 7(f) Gaussian blur redaction masks */}
          <rect
            x="206"
            y="104"
            width="56"
            height="16"
            rx="4"
            fill="var(--stage-obsidian)"
            stroke="var(--logo-gold-hi)"
            strokeWidth="1.2"
          />
          <text x="212" y="115" style={{ fill: "var(--logo-gold-hi)", fontSize: "9.5px", fontWeight: 600 }}>
            VRN blur
          </text>
          <rect
            x="366"
            y="72"
            width="32"
            height="18"
            rx="9"
            fill="var(--stage-obsidian)"
            stroke="var(--logo-gold-hi)"
            strokeWidth="1.2"
          />
          <text x="371" y="84" style={{ fill: "var(--logo-gold-hi)", fontSize: "9px", fontWeight: 600 }}>
            Face
          </text>
        </svg>
      </div>

      {/* Dual ML telemetry curves: M-02b optical-flow shockwave + 50 Hz 1D-TCN 7-ch IMU */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[18px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] p-3.5">
          <div className="flex items-center justify-between gap-2 font-mono tabular text-xs">
            <span className="text-[var(--stage-obsidian-ink)]">M-02b DashcamCrashNet</span>
            <span className="text-[var(--logo-vermilion-hi)]">P(crash) 0.93</span>
          </div>
          <svg viewBox="0 0 240 54" aria-hidden="true" className="mt-2 block h-auto w-full">
            <path
              d="M 4 46 L 44 45 L 82 42 L 114 38 L 138 10 L 162 16 L 196 30 L 236 34"
              fill="none"
              stroke="var(--logo-vermilion-hi)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="4"
              y1="27"
              x2="236"
              y2="27"
              stroke="var(--stage-obsidian-border)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
          </svg>
          <p className="mt-1 font-mono tabular text-[11.5px] text-[var(--stage-obsidian-muted)]">
            Optical-flow shockwave · 5-fold OOF 47.1% (8/17)
          </p>
        </div>

        <div className="rounded-[18px] border border-[var(--stage-obsidian-border)] bg-[var(--stage-obsidian-elevated)] p-3.5">
          <div className="flex items-center justify-between gap-2 font-mono tabular text-xs">
            <span className="text-[var(--stage-obsidian-ink)]">50 Hz 1D-TCN (7-ch IMU)</span>
            <span className="text-[var(--accent-gemini-sky)]">22.6 KB INT8</span>
          </div>
          <svg viewBox="0 0 240 54" aria-hidden="true" className="mt-2 block h-auto w-full">
            <path
              d="M 4 32 L 32 30 L 56 34 L 78 29 L 98 8 L 108 48 L 118 14 L 132 33 L 176 32 L 236 32"
              fill="none"
              stroke="var(--accent-gemini-sky)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <p className="mt-1 font-mono tabular text-[11.5px] text-[var(--stage-obsidian-muted)]">
            4-stage stillness gate · 0 / 47 STRIDE pothole FPR
          </p>
        </div>
      </div>

      <div className="mt-5">
        <SurfaceActionLinks ctas={ctas} darkStage={true} />
      </div>
    </div>
  );
}

function StatutoryDesksStage({ ctas }: { ctas: readonly SurfaceCta[] }) {
  return (
    <div
      data-testid="surface-stage-desks"
      className="relative overflow-clip rounded-[32px] border border-hairline bg-surface-subtle p-5 shadow-[var(--shadow-card)] sm:rounded-[40px] sm:p-7"
    >
      <div className="rounded-[24px] border border-hairline bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        {/* Top row: PM-RAHAT S.O. 2489(E) 24h Countdown Ring + ₹1,50,000 NHA TMS 2.0 Unlock */}
        <div className="flex flex-col gap-5 border-b border-hairline pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative flex size-20 shrink-0 items-center justify-center">
              <svg viewBox="0 0 80 80" aria-hidden="true" className="size-20 -rotate-90">
                <circle cx="40" cy="40" r="33" fill="none" stroke="var(--bg-surface-chip)" strokeWidth="6" />
                <circle
                  cx="40"
                  cy="40"
                  r="33"
                  fill="none"
                  stroke="var(--state-rahat-sealed)"
                  strokeWidth="6"
                  strokeDasharray="207.3"
                  strokeDashoffset="18.6"
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute font-mono tabular text-xs font-semibold text-ink">23:58h</span>
            </div>
            <div>
              <span className="inline-flex items-center rounded-pill bg-tint-sealed px-2.5 py-0.5 font-mono text-xs font-medium text-sealed">
                PM-RAHAT S.O. 2489(E) · 24h window
              </span>
              <p className="mt-1.5 text-[17px] font-[540] text-ink">₹1,50,000 NHA TMS 2.0 cashless cover</p>
              <p className="text-[13px] text-ink-muted">
                1-tap SHO eDAR Victim ID sign-off in &lt;90s prevents the 19.3% national timeout cliff
              </p>
            </div>
          </div>
        </div>

        {/* Middle row: CoERS TPL shift pulse + e-RaktKosh O-Neg soft-lock + BSA Sec 63 PDF 1.4 */}
        <div className="divide-y divide-hairline py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <div className="flex items-center gap-2.5">
              <HeartPulse size={17} strokeWidth={1.75} aria-hidden="true" className="text-p3" />
              <div>
                <p className="text-[14px] font-[540] text-ink">CoERS TPL shift pulse &amp; e-RaktKosh O-Neg soft-lock</p>
                <p className="text-xs text-ink-muted">
                  CT functional · Neurosurgeon on-call · 4 units O-Neg PRBC reserved (UHI nic2008:86906)
                </p>
              </div>
            </div>
            <span className="rounded-pill bg-tint-p3 px-3 py-1 font-mono tabular text-xs font-medium text-p3">
              30-min bay lock
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
            <div className="flex items-center gap-2.5">
              <FileCheck2 size={17} strokeWidth={1.75} aria-hidden="true" className="text-sealed" />
              <div>
                <p className="text-[14px] font-[540] text-ink">RFC 6962 Merkle chain &amp; BSA 2023 Sec 63 PDF 1.4</p>
                <p className="font-mono tabular text-xs text-ink-muted">
                  T0 Crash -&gt; T4 eDAR seal · zero-dependency Rust generator (&lt;1 ms / 114 µs)
                </p>
              </div>
            </div>
            <span className="rounded-pill bg-chip px-3 py-1 font-mono tabular text-xs font-medium text-ink">
              %PDF-1.4 · Ed25519
            </span>
          </div>
        </div>

        <div className="border-t border-hairline pt-4">
          <SurfaceActionLinks ctas={ctas} />
        </div>
      </div>
    </div>
  );
}

function OfflinePwaStage({ ctas }: { ctas: readonly SurfaceCta[] }) {
  return (
    <div
      data-testid="surface-stage-pwa"
      className="relative overflow-clip rounded-[32px] border border-hairline bg-surface-subtle p-5 shadow-[var(--shadow-card)] sm:rounded-[40px] sm:p-7"
    >
      <div className="grid items-center gap-6 lg:grid-cols-12">
        {/* Matte-obsidian smartphone chassis miniature using --phone-chassis tokens */}
        <div className="flex justify-center lg:col-span-6">
          <div
            className="relative w-full max-w-[300px] rounded-[42px] bg-[var(--phone-chassis)] p-2.5"
            style={{
              boxShadow:
                "inset 0 0 0 1.5px var(--phone-rim-highlight), 0 0 0 2px var(--phone-rim), var(--phone-shadow)",
            }}
          >
            <div className="overflow-clip rounded-[32px] border border-[var(--phone-bezel-inner)] bg-canvas text-ink">
              {/* Phone status bar */}
              <div className="flex h-9 items-center justify-between bg-surface px-4 text-ink">
                <span className="font-mono tabular text-[11px] font-semibold">10:08</span>
                <span
                  aria-hidden="true"
                  className="flex h-5 w-20 items-center justify-end rounded-pill bg-[var(--phone-island)] pr-2"
                >
                  <span className="size-2 rounded-pill bg-[var(--phone-camera-ring)]" />
                </span>
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <Signal size={11} strokeWidth={1.75} aria-hidden="true" />
                  <WifiOff size={11} strokeWidth={1.75} aria-hidden="true" />
                </span>
              </div>

              {/* Phone body */}
              <div className="space-y-3 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono tabular text-[11px] font-medium text-p3">
                    Workbox · 5.67 / 12.00 MB
                  </span>
                  <span className="rounded-pill bg-chip px-2 py-0.5 font-mono text-[10.5px] font-medium text-ink">
                    Airplane ready
                  </span>
                </div>

                {/* Deterministic Odia ATLS prompt */}
                <div className="rounded-[16px] border border-hairline bg-surface p-3">
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-ink-muted">
                    <span className="inline-flex items-center gap-1 text-ink">
                      <Languages size={12} strokeWidth={1.75} aria-hidden="true" />
                      <span>64 locked ATLS WAVs</span>
                    </span>
                    <span className="font-mono text-p3">0% LLM</span>
                  </div>
                  <p lang="or" className="font-odia mt-1.5 text-xs font-medium text-ink">
                    ହେଲମେଟ୍ ଜମା ଖୋଲନ୍ତୁ ନାହିଁ। ମୁଣ୍ଡକୁ ଦେହ ସହିତ ସିଧା ସ୍ଥିର ଧରି ରଖନ୍ତୁ।
                  </p>
                </div>

                {/* 160B CHK1 2G SMS fallback */}
                <div className="rounded-[14px] bg-chip px-3 py-2 font-mono tabular text-[10.5px] text-ink-2">
                  160B 2G SMS · CHK1|20.091|85.512|19.6|93|2B|04A9
                </div>

                {/* Zero-PII Ed25519 Rah-Veer QR row */}
                <div className="flex items-center gap-2.5 rounded-[16px] border border-hairline bg-surface p-2.5">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-tint-sealed text-sealed">
                    <QrCode size={18} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">Rah-Veer ₹25,000 PoA</p>
                    <p className="truncate font-mono text-[10.5px] text-ink-muted">Ed25519 · SHA-256(pk_B)</p>
                  </div>
                </div>
              </div>

              <div aria-hidden="true" className="flex h-4 items-center justify-center bg-surface">
                <span className="h-1 w-20 rounded-pill bg-ink/25" />
              </div>
            </div>
          </div>
        </div>

        {/* Right telemetry breakdown + action pills */}
        <div className="space-y-4 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <Cpu size={17} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-p3" />
              <div>
                <p className="text-[14px] font-[540] text-ink">5.67 MB / 12.00 MB Workbox offline bundle</p>
                <p className="text-xs leading-relaxed text-ink-2">
                  Includes 22.6 KB INT8 1D-TCN crash gate and 4.70 MB 4-language ATLS voice bank with 64×64 px bloody-hand controls.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Activity size={17} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-indigo" />
              <div>
                <p className="text-[14px] font-[540] text-ink">Zero-PII Ed25519 Rah-Veer (₹25,000) QR</p>
                <p className="text-xs leading-relaxed text-ink-2">
                  Per-incident non-exportable WebCrypto keypair co-signed by arriving 108 EMT — zero name, phone, or address sent to police eDAR.
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-hairline pt-4">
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
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeSurface = OPERATIONAL_SURFACES.find((s) => s.id === activeId) ?? OPERATIONAL_SURFACES[0]!;

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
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
      tabRefs.current[next]?.focus();
    }
  };

  return (
    <section
      id="surfaces"
      aria-labelledby="surfaces-heading"
      className="relative scroll-mt-20 overflow-x-clip border-t border-hairline py-20 sm:py-24"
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
            vision studio to statutory hospital-police desks and the offline field PWA.
          </p>
        </div>

        <div className="mt-12 grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left asymmetric column: Antigravity-style vertical surface switcher */}
          <div className="lg:col-span-5">
            <div
              role="tablist"
              aria-orientation="vertical"
              aria-label="CHAKADOLA deployable operational surfaces"
              className="divide-y divide-hairline border-y border-hairline"
            >
              {OPERATIONAL_SURFACES.map((surface, idx) => {
                const selected = surface.id === activeSurface.id;
                return (
                  <button
                    key={surface.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    id={`surface-tab-${surface.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`surface-panel-${surface.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveId(surface.id)}
                    onKeyDown={(e) => onTabKeyDown(e, idx)}
                    className="press group flex w-full flex-col items-stretch py-5 text-left"
                  >
                    <span className="flex w-full items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className={`mt-1 h-7 w-[3px] shrink-0 rounded-pill transition-opacity duration-200 ${
                          selected ? "bg-[image:var(--cursor-spectral)] opacity-100" : "bg-hairline opacity-45"
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-[21px] leading-[1.24] tracking-[-0.018em] sm:text-[24px] ${
                              selected ? "font-[480] text-ink-black" : "font-[380] text-ink-muted group-hover:text-ink"
                            }`}
                          >
                            {surface.title}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-pill bg-chip px-2.5 py-1 font-mono tabular text-xs text-ink-2">
                            {renderSurfaceIcon(surface.id)}
                            <span>{surface.routeBadge}</span>
                          </span>
                        </span>
                        <span
                          className={`mt-2 block text-[14.5px] leading-[1.6] ${
                            selected ? "text-ink-2" : "line-clamp-2 text-ink-muted"
                          }`}
                        >
                          {surface.summary}
                        </span>
                      </span>
                    </span>

                    {selected ? (
                      <span className="mt-3.5 block space-y-1.5 pl-[17px] text-[13.5px] leading-snug text-ink-2">
                        {surface.highlights.map((item) => (
                          <span key={item} className="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              className="mt-2 inline-block size-1.5 shrink-0 rounded-pill bg-vermilion"
                            />
                            <span>{item}</span>
                          </span>
                        ))}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right asymmetric column: Smooth sliding preview stage (bounce: 0, duration: 0.35, transform + opacity only) */}
          <div className="min-w-0 lg:sticky lg:top-24 lg:col-span-7">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeSurface.id}
                id={`surface-panel-${activeSurface.id}`}
                role="tabpanel"
                aria-labelledby={`surface-tab-${activeSurface.id}`}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.99 }}
                transition={
                  reducedMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.35 }
                }
              >
                {activeSurface.id === "console" ? <CommandDashboardStage ctas={activeSurface.ctas} /> : null}
                {activeSurface.id === "vision" ? <VisionStudioStage ctas={activeSurface.ctas} /> : null}
                {activeSurface.id === "desks" ? <StatutoryDesksStage ctas={activeSurface.ctas} /> : null}
                {activeSurface.id === "pwa" ? <OfflinePwaStage ctas={activeSurface.ctas} /> : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
