"use client";

import { ArrowUpRight, Check, ChevronDown, FileCode2, Scale, Shield } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { PillLink } from "@/components/ui/Pill";
import { ODISHA_BODY_IDS, OdishaBodyEmblem, type OdishaBodyId } from "./OdishaEmblems";

export interface ProtocolEndpointSpec {
  apiId: string;
  method: "POST" | "GET" | "TCP";
  route: string;
  summary: string;
}

export interface OdishaBodyDossier {
  id: OdishaBodyId;
  domainTag: string;
  odiaTitle: string;
  englishTitle: string;
  shortName: string;
  hook: string;
  roleSummary: string;
  statutoryMandate: readonly string[];
  endpoints: readonly ProtocolEndpointSpec[];
  invariantMetric: string;
  invariantDetail: string;
  workstationHref: string;
  workstationLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
}

export const ODISHA_BODIES: readonly OdishaBodyDossier[] = [
  {
    id: "odisha-gov",
    domainTag: "State executive",
    odiaTitle: "ଓଡ଼ିଶା ସରକାର",
    englishTitle: "Government of Odisha",
    shortName: "Odisha State Executive",
    hook: "NH-16 Khordha–Bhubaneswar–Cuttack 96 km pilot mesh",
    roleSummary:
      "Unifies Transport, Police, Health, and E&IT departments into a single Golden-Hour command loop across Odisha's primary highway corridor without rip-and-replace capex.",
    statutoryMandate: [
      "PanIIT Odisha Summit 2027 host corridor (NH-16 Bhubaneswar–Cuttack–Khordha)",
      "Odisha Development Commissioner Oct 2026 emergency directive resolving eDAR delays",
      "Co-fundable via non-lapsable State Road Safety Fund & NHM 10% Innovation Flexipool",
    ],
    endpoints: [
      {
        apiId: "API-18",
        method: "GET",
        route: "/api/v1/stream/events",
        summary: "Sub-5 ms Rust SSE real-time corridor state fan-out",
      },
      {
        apiId: "API-17",
        method: "POST",
        route: "/api/v1/simulator/replay",
        summary: "Deterministic NH-16 legacy 58-min vs Chakadola 24-min replay",
      },
    ],
    invariantMetric: "50.7 -> <25.0",
    invariantDetail: "Targeted corridor fatality-per-100-crash bend by eliminating double-transfers.",
    workstationHref: "/console",
    workstationLabel: "Open NH-16 command console",
    secondaryHref: "/simulator",
    secondaryLabel: "Replay corridor save",
  },
  {
    id: "sta-odisha",
    domainTag: "Transport · AIS-140",
    odiaTitle: "ରାଜ୍ୟ ପରିବହନ ପ୍ରାଧିକରଣ",
    englishTitle: "Commerce & Transport Dept. · STA Odisha",
    shortName: "STA Odisha",
    hook: "TCP :9140 AIS-140 $EPB + 12,865+ highway Rakshaks",
    roleSummary:
      "Ingests commercial vehicle AIS-140 collision and tilt frames in under 1.8 ms and dispatches the nearest 3 STA-certified roadside Rakshaks within 1.5 km.",
    statutoryMandate: [
      "AIS-140 commercial VLTD mandate (vltd.odishatransport.gov.in Alert ID 10 & 19)",
      "30,000+ trained Odisha Rakshaks (12,865+ certified along primary highway corridors)",
      "VAHAN & Motor Vehicle Accident Fund (MVAF) insurer bucket classification",
    ],
    endpoints: [
      {
        apiId: "API-02",
        method: "TCP",
        route: ":9140 AIS-140 $EPB & POST /api/v1/ingest/ais140",
        summary: "XOR-checksum verified $EPB/$PVT ingestion in <1.8 ms",
      },
      {
        apiId: "API-06",
        method: "POST",
        route: "/api/v1/incidents/{id}/rakshak-dispatch",
        summary: "Spatial R-tree mobilization of nearest 3 certified Rakshaks",
      },
    ],
    invariantMetric: "<1.8 ms parse",
    invariantDetail: "Bounded TCP :9140 & 160-byte GSM CHK1 SMS ingestor in Rust Axum.",
    workstationHref: "/console",
    workstationLabel: "Inject live AIS-140 $EPB",
    secondaryHref: "/bystander",
    secondaryLabel: "Open Rakshak PWA",
  },
  {
    id: "odisha-police",
    domainTag: "Law & eDAR",
    odiaTitle: "ଓଡ଼ିଶା ପୋଲିସ · ୧୧୨ ଓ eDAR",
    englishTitle: "Odisha Police · 112 ERSS & eDAR",
    shortName: "Odisha Police",
    hook: "90-second 1-tap SHO eDAR approval + BSA Sec 63 PDF",
    roleSummary:
      "Equips overloaded Beat IOs and SHOs with multi-sensor cryptographic crash dossiers so genuine crashes are verified on eDAR in minutes instead of timing out at Hour 24.",
    statutoryMandate: [
      "MoRTH Gazette S.O. 2489(E) Clauses 6.3, 6.8 & 7.9 (24h/48h eDAR verification window)",
      "Bharatiya Sakshya Adhiniyam (BSA) 2023 Sec 63(4)(c) Part A & B hash certificate",
      "R-05 anti-fraud lock requiring >=2 orthogonal physical sensors for auto-green pre-auth",
    ],
    endpoints: [
      {
        apiId: "API-11",
        method: "POST",
        route: "/api/v1/pm-rahat/{id}/police-approve",
        summary: "1-tap SHO cryptographic eDAR Victim ID sign-off",
      },
      {
        apiId: "API-14",
        method: "GET",
        route: "/api/v1/incidents/{id}/merkle-proof",
        summary: "RFC 6962 inclusion proof + <1 ms in-process BSA Sec 63 PDF",
      },
    ],
    invariantMetric: "19.3% -> <0.8%",
    invariantDetail: "Eliminates police eDAR timeout cliff without pulling night patrols off duty.",
    workstationHref: "/sho",
    workstationLabel: "Open Police SHO eDAR desk",
    secondaryHref: "/audit",
    secondaryLabel: "Inspect BSA Sec 63 PDF",
  },
  {
    id: "health-108",
    domainTag: "EMS · 108",
    odiaTitle: "ଓଡ଼ିଶା ସ୍ୱାସ୍ଥ୍ୟ ବିଭାଗ · ୧୦୮ EMAS",
    englishTitle: "Health & Family Welfare Dept. · 108 EMAS",
    shortName: "Health & 108 EMAS",
    hook: "Capacitated survival routing + 8-min CHC airway pit-stop",
    roleSummary:
      "Replaces shortest-distance PHC drop-offs with survival-maximizing routing across 18 real NH-16 ABDM HFR hospitals, holding ALS units at CHC bay doors for 8-minute airway stabilization when needed.",
    statutoryMandate: [
      "1,360+ Odisha 108 EMAS BLS/ALS ambulance fleet operational overlay",
      "R-02 Two-Tier 8-Minute CHC Airway Stabilize-and-Roll Pit-Stop when airway != PATENT",
      "R-01 WHO BEC / Indian Red Cross deterministic ATLS lock (CDSCO MDR 2017 non-SaMD)",
    ],
    endpoints: [
      {
        apiId: "API-05",
        method: "POST",
        route: "/api/v1/incidents/{id}/route",
        summary: "Sub-4 ms Rust M-08 TPL + e-RaktKosh survival-probability solver",
      },
      {
        apiId: "API-08",
        method: "POST",
        route: "/api/v1/hospitals/{hfr}/pre-alert",
        summary: "15-min-ahead trauma bay + O-Negative PRBC 30-min soft-lock",
      },
    ],
    invariantMetric: "58 min -> 24 min",
    invariantDetail: "Modeled crash-to-definitive CT/OT resuscitation arrival on NH-16.",
    workstationHref: "/er",
    workstationLabel: "Open Hospital ER trauma desk",
    secondaryHref: "/simulator",
    secondaryLabel: "Test airway pit-stop",
  },
  {
    id: "eit-ocac",
    domainTag: "AI Gazette No. 7662",
    odiaTitle: "ଇଲେକ୍ଟ୍ରୋନିକ୍ସ ଓ ଆଇ.ଟି. ବିଭାଗ · OCAC",
    englishTitle: "Electronics & IT Dept., Odisha · OCAC",
    shortName: "E&IT · OCAC",
    hook: "Gazette No. 7662 PoC/Scale rails + DPDP Sec 7(f) RAM guard",
    roleSummary:
      "Built natively for Odisha's sovereign cloud and March 2026 AI procurement pathway, enforcing in-RAM bystander face and plate Gaussian redaction and NIC NTP clock discipline.",
    statutoryMandate: [
      "Odisha AI Procurement Gazette No. 7662 Clauses 8.3 (₹10L direct PoC) & 8.4 (₹50L scale)",
      "Gazette No. 7662 Clause 7.3.4 guaranteeing 100% startup Intellectual Property retention",
      "DPDP Act 2023 Sec 7(f) vital-interest exemption & CERT-In samay1.nic.in NTP sync",
    ],
    endpoints: [
      {
        apiId: "API-01",
        method: "POST",
        route: "/api/v1/ingest/rtsp-moi",
        summary: "YOLO11n + M-02b kinematics with 0 unredacted /tmp disk spills",
      },
      {
        apiId: "API-04",
        method: "POST",
        route: "/api/v1/incidents/{id}/triage/voice",
        summary: "64-WAV Odia, Tamil, Hindi, English locked ATLS voice state machine",
      },
    ],
    invariantMetric: "0 /tmp spills",
    invariantDetail: "100% in-RAM face and license-plate redaction before storage.",
    workstationHref: "/vision",
    workstationLabel: "Launch Vision & ML studio",
    secondaryHref: "/benchmarks",
    secondaryLabel: "View OOF & red-team gates",
  },
  {
    id: "iitm-coers",
    domainTag: "Scientific DPI",
    odiaTitle: "ଆଇ.ଆଇ.ଟି. ମାଡ୍ରାସ CoERS ଓ RBG ଲ୍ୟାବ୍ସ",
    englishTitle: "IIT Madras CoERS & RBG Labs",
    shortName: "IITM CoERS",
    hook: "Live 0–60 min reflex bridge for TPL, eDAR, VEERA & Sanjaya",
    roleSummary:
      "Zero overlap, 100% amplification: consumes live CoERS TPL shift capabilities, feeds cryptographic proof into eDAR, triggers VEERA on entrapment or fire, and exports MOI GeoJSON to Sanjaya and RATH.",
    statutoryMandate: [
      "IIT Madras CoERS Road Safety Hackathon 2027 (Theme 03, Unstop ID 1849206)",
      "CoERS Rule 02 radical failure-mode honesty (5-fold OOF Day/Night/Monsoon metrics)",
      "CoERS Rule 03 100% single-command local repository reproducibility (just demo)",
    ],
    endpoints: [
      {
        apiId: "API-07",
        method: "POST",
        route: "/api/v1/hospitals/{hfr}/tpl-heartbeat",
        summary: "1-tap 8-hour nursing shift CoERS TPL capability pulse",
      },
      {
        apiId: "API-16",
        method: "GET",
        route: "/api/v1/export/sanjaya-geojson",
        summary: "Sanjaya & Odisha RATH compatible MOI-to-survival GeoJSON sink",
      },
    ],
    invariantMetric: "41 / 41 routes",
    invariantDetail: "OpenAPI 3.1 contract verified across all 18 core DPI operations.",
    workstationHref: "/benchmarks",
    workstationLabel: "Inspect CoERS Rule 02 evals",
    secondaryHref: "/er",
    secondaryLabel: "Toggle CoERS TPL heartbeat",
  },
  {
    id: "nha-pmrahat",
    domainTag: "TMS 2.0 & ABDM",
    odiaTitle: "ଜାତୀୟ ସ୍ୱାସ୍ଥ୍ୟ ପ୍ରାଧିକରଣ · PM-RAHAT",
    englishTitle: "National Health Authority · PM-RAHAT & ABDM",
    shortName: "NHA · ABDM",
    hook: "₹1.5L cashless TMS 2.0 pre-auth + e-RaktKosh UHI blood",
    roleSummary:
      "Auto-drafts Gazette S.O. 2489(E) provisional dossiers at crash T0 and queries ABDM UHI e-RaktKosh blood banks so private and public ICUs start surgery with ₹0 family deposit.",
    statutoryMandate: [
      "MoRTH Gazette S.O. 2489(E) (13 Feb 2026) MV Act Sec 162 & 164B ₹1,50,000 7-day cover",
      "ABDM Health Facility Registry (18 real NH-16 HFR IDs mapped)",
      "ABDM UHI nic2008:86906 e-RaktKosh O-Negative & PRBC real-time discovery",
    ],
    endpoints: [
      {
        apiId: "API-10",
        method: "POST",
        route: "/api/v1/pm-rahat/preauth",
        summary: "Auto-bundles multi-sensor proof + VAHAN bucket for NHA TMS 2.0",
      },
      {
        apiId: "API-09",
        method: "POST",
        route: "/api/v1/uhi/blood-stock/search",
        summary: "Live O-Negative and compatible PRBC unit check across corridor",
      },
    ],
    invariantMetric: "₹1,50,000 lock",
    invariantDetail: "Zero upfront deposit for 7 days of definitive trauma stabilization.",
    workstationHref: "/sho",
    workstationLabel: "Verify PM-RAHAT pre-auth",
    secondaryHref: "/er",
    secondaryLabel: "Inspect e-RaktKosh stock",
  },
  {
    id: "morth-rahveer",
    domainTag: "Sec 134A · Rah-Veer",
    odiaTitle: "ସଡ଼କ ପରିବହନ ଓ ରାଜମାର୍ଗ ମନ୍ତ୍ରଣାଳୟ",
    englishTitle: "MoRTH · Rah-Veer Good Samaritan Sec 134A",
    shortName: "MoRTH · Rah-Veer",
    hook: "₹25,000 DBT via non-exportable Zero-PII Ed25519 proofs",
    roleSummary:
      "Solves Clause 7.1 bystander hesitation: arriving 108 EMTs co-sign a per-incident WebCrypto Ed25519 token within 50m so eDAR logs SHA-256(pk_B) with zero phone numbers or addresses.",
    statutoryMandate: [
      "Motor Vehicles Act Section 134A statutory Good Samaritan legal immunity",
      "MoRTH Rah-Veer Scheme (Apr 2025, ₹25,000 reward) neutralizing Clause 7.1 PII friction",
      "Cryptographic realm separation between Police eDAR (0 PII) and DM/PFMS DBT escrow",
    ],
    endpoints: [
      {
        apiId: "API-12",
        method: "POST",
        route: "/api/v1/rah-veer/poa-handshake",
        summary: "Co-signed EMT-to-bystander Ed25519 Proof-of-Assistance mint",
      },
      {
        apiId: "API-13",
        method: "POST",
        route: "/api/v1/rah-veer/verify-claim",
        summary: "Zero-PII cryptographic signature verification for ₹25,000 PFMS DBT",
      },
    ],
    invariantMetric: "0 bytes PII",
    invariantDetail: "Non-exportable per-incident WebCrypto Ed25519 keys in Rakshak PWA.",
    workstationHref: "/bystander",
    workstationLabel: "Test Good Samaritan PWA",
    secondaryHref: "/audit",
    secondaryLabel: "Verify Ed25519 PoA claim",
  },
] as const;

const CRITICALLY_DAMPED_SPRING = {
  type: "spring",
  bounce: 0,
  duration: 0.32,
} as const;

/** Exact interior 1px hairline borders for 1x8 (mobile), 2x4 (sm), and 4x2 (lg) with zero double seams. */
function matrixCellHairlineClass(idx: number): string {
  switch (idx) {
    case 0:
      return "";
    case 1:
      return "border-t border-border-subtle sm:border-t-0 sm:border-l";
    case 2:
      return "border-t border-border-subtle lg:border-t-0 lg:border-l";
    case 3:
      return "border-t border-border-subtle sm:border-l lg:border-t-0";
    case 4:
      return "border-t border-border-subtle";
    case 5:
      return "border-t border-border-subtle sm:border-l";
    case 6:
      return "border-t border-border-subtle lg:border-l";
    default:
      return "border-t border-border-subtle sm:border-l";
  }
}

export function OdishaEcosystemSection() {
  const [selectedId, setSelectedId] = useState<OdishaBodyId>("odisha-gov");
  const [dossierOpen, setDossierOpen] = useState<boolean>(true);
  const reducedMotion = Boolean(useReducedMotion());
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const activeBody = ODISHA_BODIES.find((b) => b.id === selectedId) ?? ODISHA_BODIES[0]!;

  const selectByIndex = useCallback((nextIndex: number) => {
    const wrapped = (nextIndex + ODISHA_BODY_IDS.length) % ODISHA_BODY_IDS.length;
    const nextId = ODISHA_BODY_IDS[wrapped]!;
    setSelectedId(nextId);
    setDossierOpen(true);
    tabRefs.current[nextId]?.focus();
  }, []);

  const handleCellClick = useCallback(
    (id: OdishaBodyId) => {
      if (id === selectedId) {
        setDossierOpen((open) => !open);
      } else {
        setSelectedId(id);
        setDossierOpen(true);
      }
    },
    [selectedId],
  );

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        selectByIndex(idx + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        selectByIndex(idx - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        selectByIndex(0);
      } else if (e.key === "End") {
        e.preventDefault();
        selectByIndex(ODISHA_BODY_IDS.length - 1);
      }
    },
    [selectByIndex],
  );

  return (
    <section
      id="odisha-dpi"
      aria-labelledby="odisha-dpi-heading"
      className="relative scroll-mt-20 overflow-x-clip border-t border-border-subtle py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1400px] px-6 sm:px-8 lg:px-12">
        {/* Clean Unboxed Institutional Header (zero eyebrow pills) */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-[840px]">
            <h2
              id="odisha-dpi-heading"
              className="heading-gemini text-[clamp(1.85rem,3.3vw,2.65rem)] leading-[1.15] text-ink-black"
            >
              Engineered for Odisha&apos;s sovereign infrastructure &amp; national DPI rails
            </h2>

            <p className="mt-3 text-[16px] leading-6 text-ink-2 sm:text-[17px] sm:leading-7">
              Zero rip-and-replace overlay across 8 state and central authorities — aligned with
              PanIIT Odisha Summit 2027 &amp; Odisha AI Procurement Gazette No. 7662
            </p>
          </div>

          <button
            type="button"
            aria-expanded={dossierOpen}
            aria-controls="odisha-dpi-inspector-panel"
            onClick={() => setDossierOpen((open) => !open)}
            className="inline-flex h-9 shrink-0 self-start items-center gap-2 rounded-pill border border-border-subtle bg-surface px-4 text-[13px] font-medium text-ink-2 transition-colors duration-150 hover:bg-chip hover:text-ink-black active:scale-[0.98] sm:self-auto"
          >
            <span>{dossierOpen ? "Minimize protocol dossier" : "Extend protocol dossier"}</span>
            <ChevronDown
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className={`transition-transform duration-200 ${dossierOpen ? "rotate-180" : ""}`}
            />
          </button>
        </header>

        {/* Unified Architectural Hairline Matrix + Compressible Docked Dossier */}
        <div className="mt-10 overflow-clip rounded-[28px] border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
          {/* 8-Authority Hairline Matrix */}
          <div
            role="tablist"
            aria-label="Odisha government and national DPI authorities"
            data-testid="odisha-lattice-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          >
            {ODISHA_BODIES.map((body, idx) => {
              const isSelected = body.id === activeBody.id;
              return (
                <button
                  key={body.id}
                  ref={(el) => {
                    tabRefs.current[body.id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`odisha-tab-${body.id}`}
                  aria-selected={isSelected}
                  aria-controls="odisha-dpi-inspector-panel"
                  tabIndex={isSelected ? 0 : -1}
                  data-testid={`odisha-card-${body.id}`}
                  onClick={() => handleCellClick(body.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative flex min-h-[164px] min-w-0 flex-col justify-between p-6 text-left transition-colors duration-150 ${matrixCellHairlineClass(idx)} ${
                    isSelected
                      ? "bg-surface-subtle"
                      : "bg-surface hover:bg-surface-subtle/60"
                  }`}
                >
                  {isSelected && !reducedMotion ? (
                    <motion.span
                      layoutId="odisha-lattice-active-bar"
                      aria-hidden="true"
                      transition={CRITICALLY_DAMPED_SPRING}
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-ink-black"
                    />
                  ) : isSelected ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-ink-black"
                    />
                  ) : null}

                  <div className="flex items-start justify-between gap-3">
                    <OdishaBodyEmblem id={body.id} size={44} active={isSelected} />
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                      <span>{body.domainTag}</span>
                      {isSelected ? (
                        <ChevronDown
                          size={16}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className={`transition-transform duration-200 ${
                            dossierOpen ? "rotate-180 text-ink" : "text-ink-muted"
                          }`}
                        />
                      ) : null}
                    </span>
                  </div>

                  <div className="mt-4 min-w-0">
                    <p lang="or" className="font-odia truncate text-xs text-ink-muted">
                      {body.odiaTitle}
                    </p>
                    <p className="mt-1 text-[15px] leading-5 font-[500] text-ink-black">
                      {body.englishTitle}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-ink-2">
                      {body.hook}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Docked Statutory & Live API Dossier Panel (smooth grid-template-rows compression/extension) */}
          <div
            id="odisha-dpi-inspector-panel"
            role="tabpanel"
            aria-labelledby={`odisha-tab-${activeBody.id}`}
            tabIndex={dossierOpen ? 0 : -1}
            inert={!dossierOpen || undefined}
            data-testid="odisha-protocol-inspector"
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              dossierOpen
                ? "grid-rows-[1fr] border-t border-border-subtle opacity-100"
                : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="min-h-0 min-w-0 overflow-clip">
              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={activeBody.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={reducedMotion ? { duration: 0 } : CRITICALLY_DAMPED_SPRING}
                  className="min-w-0"
                >
                  {/* Dossier Header Strip */}
                  <div className="flex flex-col justify-between gap-6 border-b border-border-subtle bg-surface-subtle/45 px-6 py-6 sm:px-8 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 items-start gap-4 sm:items-center">
                      <OdishaBodyEmblem
                        id={activeBody.id}
                        size={56}
                        active={true}
                        decorative={false}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                          <span lang="or" className="font-odia text-[13px] text-ink-2">
                            {activeBody.odiaTitle}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{activeBody.domainTag}</span>
                        </div>
                        <h3 className="mt-1 text-[20px] leading-7 font-[500] tracking-[-0.015em] text-ink-black sm:text-[22px]">
                          {activeBody.englishTitle}
                        </h3>
                        <p className="mt-1 max-w-3xl text-[14px] leading-6 text-ink-2">
                          {activeBody.roleSummary}
                        </p>
                      </div>
                    </div>

                    {/* 1-Click Live Workstation Actions */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <PillLink
                        href={activeBody.workstationHref}
                        tone="sky"
                        size="md"
                        icon={<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
                      >
                        {activeBody.workstationLabel}
                      </PillLink>
                      <PillLink
                        href={activeBody.secondaryHref}
                        tone="chip"
                        size="md"
                        icon={<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
                      >
                        {activeBody.secondaryLabel}
                      </PillLink>
                    </div>
                  </div>

                  {/* Open 3-Column Hairline Breakdown (zero nested bordered boxes) */}
                  <div className="grid grid-cols-1 divide-y divide-border-subtle lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                    {/* Column 1: Statutory & Policy Mandate */}
                    <div className="min-w-0 px-6 py-6 sm:px-8 lg:col-span-5">
                      <div className="flex items-center gap-2 text-[13.5px] font-[500] text-ink">
                        <Scale
                          size={16}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="shrink-0 text-ink-icon"
                        />
                        <span>Statutory &amp; procurement mandate</span>
                      </div>
                      <ul className="mt-4 space-y-3">
                        {activeBody.statutoryMandate.map((clause) => (
                          <li
                            key={clause}
                            className="grid grid-cols-[16px_1fr] items-start gap-2.5 text-[13.5px] leading-5 text-ink-2"
                          >
                            <Check
                              size={16}
                              strokeWidth={1.5}
                              aria-hidden="true"
                              className="mt-0.5 text-ink-muted"
                            />
                            <span className="min-w-0">{clause}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Column 2: Live Protocol Endpoints (API-01..API-18) */}
                    <div className="min-w-0 px-6 py-6 sm:px-8 lg:col-span-4">
                      <div className="flex items-center gap-2 text-[13.5px] font-[500] text-ink">
                        <FileCode2
                          size={16}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="shrink-0 text-ink-icon"
                        />
                        <span>Live protocol endpoints</span>
                      </div>
                      <div className="mt-4 divide-y divide-border-subtle">
                        {activeBody.endpoints.map((ep, epIdx) => (
                          <div
                            key={ep.apiId}
                            className={`min-w-0 ${epIdx === 0 ? "pb-3" : "pt-3"}`}
                          >
                            <p className="font-mono tabular text-xs text-ink-muted">
                              {ep.apiId} · {ep.method}
                            </p>
                            <p className="mt-1 break-all font-mono tabular text-[12.5px] leading-5 font-medium text-ink-black">
                              {ep.route}
                            </p>
                            <p className="mt-1 text-[13px] leading-5 text-ink-2">{ep.summary}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Column 3: Verified Operational Invariant */}
                    <div className="flex min-w-0 flex-col justify-between px-6 py-6 sm:px-8 lg:col-span-3">
                      <div>
                        <div className="flex items-center gap-2 text-[13.5px] font-[500] text-ink">
                          <Shield
                            size={16}
                            strokeWidth={1.5}
                            aria-hidden="true"
                            className="shrink-0 text-ink-icon"
                          />
                          <span>Verified invariant</span>
                        </div>
                        <p className="mt-4 font-mono tabular text-[28px] leading-9 font-[500] tracking-[-0.02em] text-ink-black">
                          {activeBody.invariantMetric}
                        </p>
                        <p className="mt-2 text-[13px] leading-5 text-ink-2">
                          {activeBody.invariantDetail}
                        </p>
                      </div>

                      <div className="mt-6 border-t border-border-subtle pt-4 text-xs leading-5 text-ink-muted">
                        Synced to NIC NTP{" "}
                        <span className="font-mono tabular text-ink">samay1.nic.in</span> · Zero-PII
                        DPDP Sec 7(f)
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
