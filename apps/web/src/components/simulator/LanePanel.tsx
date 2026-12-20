"use client";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { useId, useState } from "react";
import { Divider } from "@/components/ui/Card";
import { formatInr, formatLatency, formatPct } from "@/lib/format";
import type { LaneSummary, TimelineStep } from "@/lib/replay";
import { SEED_HOSPITALS } from "@/lib/seed";
import { Timeline } from "./Timeline";

function clamp01(v: number | null | undefined): number {
  if (v === null || v === undefined || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v <= 1 ? v : v / 100));
}

function formatMinutes(m: number | null): string {
  if (m === null || !Number.isFinite(m)) return "not reported";
  if (m >= 120) return `${(m / 60).toFixed(1)} h`;
  return `${m.toFixed(1)} min`;
}

const REASON_LABELS: Record<string, string> = {
  O_NEG_LT_2: "O-neg < 2u",
  O_NEG_ZERO: "no O-neg blood",
  BLOOD_INSUFFICIENT: "low O-neg blood",
  OT_UNAVAILABLE: "no trauma OT",
  NO_OT: "no trauma OT",
  CT_DOWN: "CT offline",
  CT_UNAVAILABLE: "CT offline",
  NO_CT: "CT offline",
  NEURO_OFF_CALL: "no neurosurgeon",
  NO_NEURO: "no neurosurgeon",
  ORTHO_OFF_CALL: "no ortho on call",
  TIER_INSUFFICIENT_CHC: "CHC tier",
  CHC_TIER: "CHC tier",
  VENTILATORS_ZERO: "ICU ventilators full",
  NO_VENTILATOR: "ICU ventilators full",
  ICU_FULL: "ICU ventilators full",
};

function shortFacilityName(rawIdOrName: string): string {
  const trimmed = rawIdOrName.trim();
  const found = SEED_HOSPITALS.find(
    (h) => h.hfr_id.toUpperCase() === trimmed.toUpperCase() || h.name.toLowerCase() === trimmed.toLowerCase(),
  );
  const n = found ? found.name : trimmed;
  if (n.startsWith("Community Health Centre, ")) return `${n.replace("Community Health Centre, ", "")} CHC`;
  if (n.startsWith("District Headquarters Hospital, ")) return `${n.replace("District Headquarters Hospital, ", "")} DHH`;
  if (n.startsWith("City Hospital (DHH), ")) return `${n.replace("City Hospital (DHH), ", "")} DHH`;
  if (n.startsWith("SCB Medical College")) return "SCB Cuttack";
  if (n.startsWith("AIIMS Bhubaneswar")) return "AIIMS Bhubaneswar";
  if (n.startsWith("KIMS Trauma Centre")) return "KIMS Bhubaneswar";
  return found ? n.split(",")[0]!.trim() : trimmed;
}

function mapReasonCode(rawCode: string): string {
  const up = rawCode.trim().toUpperCase();
  if (REASON_LABELS[up]) return REASON_LABELS[up]!;
  if (up.includes("O_NEG")) return "O-neg < 2u";
  if (up.includes("OT_UNAVAILABLE") || up.includes("NO_OT")) return "no trauma OT";
  if (up.includes("CT_DOWN") || up.includes("CT_")) return "CT offline";
  if (up.includes("NEURO")) return "no neurosurgeon";
  if (up.includes("CHC") || up.includes("TIER")) return "CHC tier";
  if (up.includes("VENT") || up.includes("ICU")) return "ICU ventilators full";
  return rawCode.toLowerCase().replace(/_/g, " ");
}

export interface BypassAuditSummary {
  clinicCount: number;
  summaryText: string;
  entries: Array<{ facility: string; reasons: string[] }>;
}

/** Formats raw router codes like BYPASSED_IN0410000182_O_NEG_LT_2 into readable clinical audit entries. */
export function formatBypassReasons(rawList: string[]): BypassAuditSummary | null {
  if (!rawList.length) return null;
  const byFacility = new Map<string, Set<string>>();
  const uniqueReasons = new Set<string>();

  for (const item of rawList) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const match = /^BYPASSED_(IN[0-9A-Z]+)_(.+)$/i.exec(trimmed);
    if (match) {
      const facility = shortFacilityName(match[1]!);
      const reason = mapReasonCode(match[2]!);
      if (!byFacility.has(facility)) byFacility.set(facility, new Set());
      byFacility.get(facility)!.add(reason);
      uniqueReasons.add(reason);
    } else {
      const clean = trimmed.replace(/^BYPASSED_/i, "").replace(/_/g, " ").toLowerCase();
      if (!byFacility.has("Nearer clinic")) byFacility.set("Nearer clinic", new Set());
      byFacility.get("Nearer clinic")!.add(clean);
      uniqueReasons.add(clean);
    }
  }

  const entries = [...byFacility.entries()].map(([facility, set]) => ({
    facility,
    reasons: [...set],
  }));
  if (!entries.length) return null;

  const topReasons = [...uniqueReasons].slice(0, 2).join(", ");
  const noun = entries.length === 1 ? "nearer clinic" : "nearer clinics";
  const summaryText = topReasons
    ? `Bypassed ${entries.length} ${noun} (${topReasons})`
    : `Bypassed ${entries.length} ${noun}`;

  return { clinicCount: entries.length, summaryText, entries };
}

export interface LanePanelProps {
  tone: "legacy" | "chakadola";
  lane: LaneSummary;
  steps: TimelineStep[];
  runKey: string;
  clock?: number;
  isCrash?: boolean;
  isPreview?: boolean;
  survivalDelta?: number | null;
  timeSavedMin?: number | null;
  solveMicros?: number | null;
  bypassReasons?: string[];
  pmRahatCapInr?: number | null;
  mvafBucket?: string | null;
  legacyTimeoutRate?: number | null;
}

/**
 * Spacious side-by-side comparison lane.
 * Uses open hairline columns instead of nested rounded-rectangle boxes, keeping semantic red/green
 * strictly on delayed failure vs definitive survival and locking vertical alignment across both lanes.
 */
export function LanePanel({
  tone,
  lane,
  steps,
  runKey,
  clock,
  isCrash = true,
  isPreview = false,
  survivalDelta = null,
  timeSavedMin = null,
  solveMicros = null,
  bypassReasons = [],
  pmRahatCapInr = null,
  mvafBucket = null,
  legacyTimeoutRate = null,
}: LanePanelProps) {
  const bypassPanelId = useId();
  const [bypassOpen, setBypassOpen] = useState(false);

  const legacy = tone === "legacy";
  const survivalScale = clamp01(lane.survival_prob);
  const etaScale =
    lane.time_to_definitive_min !== null && Number.isFinite(lane.time_to_definitive_min)
      ? Math.max(0.04, Math.min(1, lane.time_to_definitive_min / 150))
      : 0;
  const bypassAudit = !legacy ? formatBypassReasons(bypassReasons) : null;
  const legacyDelayed = legacy && (lane.time_to_definitive_min ?? 0) > 40;

  return (
    <section
      aria-labelledby={`${tone}-title`}
      className={`flex flex-col gap-5 overflow-clip rounded-card border border-hairline p-6 ${
        legacy ? "bg-surface-subtle" : "bg-surface shadow-[var(--shadow-card)]"
      }`}
    >
      <header className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 id={`${tone}-title`} className="text-[18px] font-medium tracking-[-0.01em] text-ink">
            {legacy ? "Legacy Euclidean 108" : "Chakadola capacitated solver"}
          </h2>

          <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular">
            {legacy ? (
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${isPreview ? "bg-ink-muted" : "bg-p1"}`}
                />
                <span>{isPreview ? "Preview · distance-only" : "Live · distance-only"}</span>
              </span>
            ) : isPreview ? (
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-ink-muted" />
                <span>Preview · seed reference</span>
              </span>
            ) : isCrash && survivalDelta !== null ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-p3">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-p3" />
                <span>
                  Live · {survivalDelta >= 0 ? "+" : ""}
                  {formatPct(survivalDelta)} survival
                  {timeSavedMin !== null && timeSavedMin > 0 ? ` · ${timeSavedMin.toFixed(1)}m faster` : ""}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-ink-muted">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-p3" />
                <span>Live · TPL + blood</span>
              </span>
            )}
          </div>
        </div>

        <p className="mt-1.5 text-sm text-ink-muted sm:truncate">
          {legacy
            ? "Nearest clinic by road distance — blind to CT, neurosurgeon, and O-negative blood"
            : solveMicros !== null
              ? `Live CoERS TPL + e-RaktKosh solver (${formatLatency(solveMicros)}) · S.O. 2489(E) pre-auth`
              : "Live CoERS TPL + e-RaktKosh solver with 8-min airway pit-stop & S.O. 2489(E) pre-auth"}
        </p>
      </header>

      {!isCrash ? (
        <div className="flex items-start gap-3 border-y border-hairline py-4 text-sm text-ink">
          <ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-icon" />
          <div>
            <p className="font-medium text-ink">Hard-negative control — zero false ambulance dispatch</p>
            <p className="mt-0.5 text-ink-2">
              Classified as non-crash road noise; emergency units held in corridor reserve
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Open hairline-divided 2-column metric ledger (zero nested rounded-rectangle sub-boxes) */}
          <div className="grid border-y border-hairline py-4 sm:grid-cols-2 sm:divide-x sm:divide-hairline">
            <div className="pb-4 sm:pb-0 sm:pr-5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">Modelled survival</span>
                <span className="font-mono text-[28px] font-semibold leading-none tabular whitespace-nowrap text-ink">
                  {formatPct(lane.survival_prob)}
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
                <div
                  style={{ transform: `scaleX(${survivalScale})` }}
                  className={`h-full w-full origin-left rounded-pill transition-transform duration-300 ease-out motion-reduce:transition-none ${
                    legacy ? "bg-p1" : "bg-p3"
                  }`}
                />
              </div>
            </div>

            <div className="border-t border-hairline pt-4 sm:border-t-0 sm:pt-0 sm:pl-5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">Definitive CT / OT</span>
                <span
                  className={`font-mono text-[28px] font-semibold leading-none tabular whitespace-nowrap ${
                    legacyDelayed ? "text-p1" : !legacy ? "text-p3" : "text-ink"
                  }`}
                >
                  {lane.time_to_definitive_min !== null ? `${lane.time_to_definitive_min.toFixed(1)} min` : "not reported"}
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-clip rounded-pill bg-chip" aria-hidden="true">
                <div
                  style={{ transform: `scaleX(${etaScale})` }}
                  className={`h-full w-full origin-left rounded-pill transition-transform duration-300 ease-out motion-reduce:transition-none ${
                    legacyDelayed ? "bg-p1" : !legacy ? "bg-p3" : "bg-ink-muted"
                  }`}
                />
              </div>
            </div>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2 sm:divide-x sm:divide-hairline">
            <div className="min-w-0 sm:pr-5">
              <dt className="text-xs text-ink-muted">Destination &amp; transfer audit</dt>
              <dd className="mt-1 truncate font-medium text-ink" title={lane.hospital ?? undefined}>
                {lane.hospital ?? "not reported"}
              </dd>
              <dd className="mt-1 flex items-center gap-2 overflow-x-clip text-xs text-ink-2">
                {lane.pitstop ? (
                  <>
                    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-ink-muted" />
                    <span className="truncate">8m pit-stop: {shortFacilityName(lane.pitstop)}</span>
                  </>
                ) : lane.transfers !== null ? (
                  lane.transfers > 0 ? (
                    <>
                      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-p1" />
                      <span>
                        <span className="font-mono tabular text-p1">{lane.transfers}</span> secondary transfer
                      </span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-p3" />
                      <span>Direct trauma bay</span>
                    </>
                  )
                ) : (
                  <span className="text-ink-muted">Pending</span>
                )}
              </dd>
            </div>

            <div className="min-w-0 sm:pl-5">
              <dt className="text-xs text-ink-muted">PM-RAHAT cashless cover</dt>
              <dd className="mt-1 flex items-center gap-2 font-mono font-medium tabular text-ink">
                {lane.pm_rahat_unlock_min !== null ? (
                  <>
                    <span
                      aria-hidden="true"
                      className={`size-1.5 shrink-0 rounded-full ${legacy ? "bg-p1" : "bg-p3"}`}
                    />
                    <span className={legacy ? "text-p1" : "text-ink"}>{formatMinutes(lane.pm_rahat_unlock_min)}</span>
                  </>
                ) : (
                  <span className="truncate font-sans">{lane.pm_rahat_status ?? "not reported"}</span>
                )}
                {!legacy && pmRahatCapInr !== null ? (
                  <span className="text-ink-2">· {formatInr(pmRahatCapInr)}</span>
                ) : null}
              </dd>
              <dd className="mt-1 truncate text-xs text-ink-muted">
                {legacy
                  ? legacyTimeoutRate !== null
                    ? `${formatPct(legacyTimeoutRate)} national 24h police timeout cliff`
                    : "24h police eDAR timeout exposure"
                  : mvafBucket
                    ? `1-tap SHO eDAR · ${mvafBucket.replace(/_/g, " ").toLowerCase()}`
                    : "1-tap SHO cryptographic dossier"}
              </dd>
            </div>
          </dl>

          {/* Matched single-line routing-gate audit strip on >=sm so T+00:00 aligns horizontally */}
          <div className="min-h-6 text-xs leading-6 text-ink-muted">
            {legacy ? (
              <p className="sm:truncate">
                No TPL or e-RaktKosh check — nearest clinic selected regardless of CT or blood stock
              </p>
            ) : bypassAudit ? (
              <div>
                <button
                  type="button"
                  aria-expanded={bypassOpen}
                  aria-controls={bypassPanelId}
                  onClick={() => setBypassOpen((v) => !v)}
                  className="inline-flex min-h-[44px] max-w-full cursor-pointer items-center gap-1.5 rounded-pill px-2 -mx-2 font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:min-h-6"
                >
                  <span className="sm:truncate">{bypassAudit.summaryText}</span>
                  <ChevronDown
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={`shrink-0 text-ink-icon transition-transform duration-200 ease-out motion-reduce:transition-none ${
                      bypassOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  id={bypassPanelId}
                  data-open={bypassOpen}
                  inert={!bypassOpen}
                  style={{
                    transition: bypassOpen
                      ? "grid-template-rows 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, visibility 0ms linear 0ms"
                      : "grid-template-rows 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, visibility 0ms linear 260ms",
                  }}
                  className={`grid motion-reduce:!transition-none ${
                    bypassOpen ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="min-h-0 min-w-0 overflow-clip">
                    <ul className="mt-2 space-y-1 border-l border-hairline pl-3 text-xs leading-relaxed text-ink-2">
                      {bypassAudit.entries.map((e) => (
                        <li key={e.facility}>
                          <span className="font-medium text-ink">{e.facility}:</span> {e.reasons.join(", ")}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <p className="sm:truncate">
                Verified Level-1 CoERS TPL trauma bay + e-RaktKosh O-negative blood soft-locked
              </p>
            )}
          </div>
        </>
      )}

      <Divider className="!my-0" />
      <Timeline steps={steps} runKey={runKey} tone={tone} clock={clock} />
    </section>
  );
}
