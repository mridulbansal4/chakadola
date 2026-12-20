import { AlertTriangle, CheckCircle2, ChevronDown, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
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

function shortFacilityName(hfrId: string): string {
  const found = SEED_HOSPITALS.find((h) => h.hfr_id.toUpperCase() === hfrId.toUpperCase());
  if (!found) return hfrId;
  const n = found.name;
  if (n.startsWith("Community Health Centre, ")) return `${n.replace("Community Health Centre, ", "")} CHC`;
  if (n.startsWith("District Headquarters Hospital, ")) return `${n.replace("District Headquarters Hospital, ", "")} DHH`;
  if (n.startsWith("City Hospital (DHH), ")) return `${n.replace("City Hospital (DHH), ", "")} DHH`;
  if (n.startsWith("SCB Medical College")) return "SCB Cuttack";
  if (n.startsWith("AIIMS Bhubaneswar")) return "AIIMS Bhubaneswar";
  return n.split(",")[0]!.trim();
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
 * Every block above <Timeline> has matched vertical geometry across Legacy and Chakadola
 * so both metric tiles AND both T+00:00 timelines align on the exact same horizontal y-axis.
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
  const legacy = tone === "legacy";
  const survivalScale = clamp01(lane.survival_prob);
  const etaScale =
    lane.time_to_definitive_min !== null && Number.isFinite(lane.time_to_definitive_min)
      ? Math.max(0.04, Math.min(1, lane.time_to_definitive_min / 60))
      : 0;
  const bypassAudit = !legacy ? formatBypassReasons(bypassReasons) : null;

  return (
    <section
      aria-labelledby={`${tone}-title`}
      className={`flex flex-col gap-5 overflow-clip rounded-card p-6 ${
        legacy
          ? "border border-hairline bg-surface-subtle"
          : "border-[1.5px] border-indigo bg-surface shadow-[var(--shadow-card)]"
      }`}
    >
      <header className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 id={`${tone}-title`} className="min-w-0 truncate text-[18px] font-semibold tracking-[-0.01em] text-ink">
            {legacy ? "Legacy Euclidean 108" : "Chakadola capacitated solver"}
          </h2>

          <div className="flex shrink-0 items-center gap-1.5">
            {legacy ? (
              <Badge tone={isPreview ? "neutral" : "urgent"}>{isPreview ? "Baseline" : "Distance-only"}</Badge>
            ) : isCrash && survivalDelta !== null ? (
              <Badge tone="ready">
                <span className="font-mono font-semibold tabular">
                  {survivalDelta >= 0 ? "+" : ""}
                  {formatPct(survivalDelta)} gain
                </span>
                {timeSavedMin !== null && timeSavedMin > 0 ? (
                  <span className="font-mono tabular"> · {timeSavedMin.toFixed(1)}m faster</span>
                ) : null}
              </Badge>
            ) : (
              <Badge tone={isPreview ? "neutral" : "ready"}>{isPreview ? "Baseline" : "TPL + blood"}</Badge>
            )}
          </div>
        </div>

        <p className="mt-1.5 truncate text-sm text-ink-muted">
          {legacy
            ? "Nearest clinic by road distance — blind to CT, neurosurgeon, and O-negative blood."
            : solveMicros !== null
              ? `Live CoERS TPL + e-RaktKosh solver (${formatLatency(solveMicros)}) · S.O. 2489(E) pre-auth.`
              : "Live CoERS TPL + e-RaktKosh solver with 8-min airway pit-stop & S.O. 2489(E) pre-auth."}
        </p>
      </header>

      {!isCrash ? (
        <div className="flex items-start gap-3 rounded-card bg-chip p-4 text-sm text-ink">
          <ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-p3" />
          <div>
            <p className="font-medium text-ink">Hard-negative control — zero false ambulance dispatch</p>
            <p className="mt-0.5 text-ink-2">
              Classified as non-crash road noise; emergency units held in corridor reserve.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Borderless tonal metric tiles with composited scaleX bars */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-card bg-chip p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">Modelled survival</span>
                <span className="font-mono text-[26px] font-semibold leading-none tabular whitespace-nowrap text-ink">
                  {formatPct(lane.survival_prob)}
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-clip rounded-pill bg-surface" aria-hidden="true">
                <div
                  style={{ transform: `scaleX(${survivalScale})` }}
                  className={`h-full w-full origin-left rounded-pill transition-transform duration-300 ease-out motion-reduce:transition-none ${
                    legacy ? "bg-p2" : "bg-p3"
                  }`}
                />
              </div>
            </div>

            <div className="rounded-card bg-chip p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">Definitive CT / OT</span>
                <span className="font-mono text-[26px] font-semibold leading-none tabular whitespace-nowrap text-ink">
                  {lane.time_to_definitive_min !== null ? `${lane.time_to_definitive_min.toFixed(1)} min` : "not reported"}
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-clip rounded-pill bg-surface" aria-hidden="true">
                <div
                  style={{ transform: `scaleX(${etaScale})` }}
                  className={`h-full w-full origin-left rounded-pill transition-transform duration-300 ease-out motion-reduce:transition-none ${
                    legacy && (lane.time_to_definitive_min ?? 0) > 40 ? "bg-p1" : legacy ? "bg-p2" : "bg-indigo"
                  }`}
                />
              </div>
            </div>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-ink-muted">Destination &amp; transfer audit</dt>
              <dd className="mt-1 truncate font-medium text-ink" title={lane.hospital ?? undefined}>
                {lane.hospital ?? "not reported"}
              </dd>
              <dd className="mt-1.5 flex items-center gap-1.5 overflow-x-clip">
                {lane.pitstop ? (
                  <Badge tone="urgent">8m pit-stop: {shortFacilityName(lane.pitstop)}</Badge>
                ) : lane.transfers !== null ? (
                  lane.transfers > 0 ? (
                    <Badge tone="critical" icon={<AlertTriangle size={12} strokeWidth={1.75} aria-hidden="true" />}>
                      <span className="font-mono tabular">{lane.transfers}</span>&nbsp;secondary transfer
                    </Badge>
                  ) : (
                    <Badge tone="ready" icon={<CheckCircle2 size={12} strokeWidth={1.75} aria-hidden="true" />}>
                      Direct trauma bay
                    </Badge>
                  )
                ) : (
                  <Badge tone="neutral">Pending</Badge>
                )}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-xs text-ink-muted">PM-RAHAT cashless cover</dt>
              <dd className="mt-1 flex items-center gap-1.5">
                {lane.pm_rahat_unlock_min !== null ? (
                  <Badge tone={legacy ? "critical" : "sealed"}>
                    <span className="font-mono tabular">{formatMinutes(lane.pm_rahat_unlock_min)}</span>
                  </Badge>
                ) : (
                  <span className="truncate text-ink">{lane.pm_rahat_status ?? "not reported"}</span>
                )}
                {!legacy && pmRahatCapInr !== null ? (
                  <Badge tone="ready">
                    <span className="font-mono tabular">{formatInr(pmRahatCapInr)}</span>
                  </Badge>
                ) : null}
              </dd>
              <dd className="mt-1.5 truncate text-xs text-ink-muted">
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

          {/* Matched single-line routing-gate audit strip across both columns so T+00:00 aligns to the exact pixel */}
          <div className="min-h-6 text-xs leading-6 text-ink-muted">
            {legacy ? (
              <p className="truncate">
                No TPL or e-RaktKosh check — nearest clinic selected regardless of CT or blood stock.
              </p>
            ) : bypassAudit ? (
              <details className="group">
                <summary className="inline-flex max-w-full cursor-pointer list-none items-center gap-1.5 rounded-pill bg-chip px-3 py-0.5 font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)]">
                  <span className="truncate">{bypassAudit.summaryText}</span>
                  <ChevronDown
                    size={13}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180"
                  />
                </summary>
                <ul className="mt-2 space-y-1 rounded-card bg-chip px-3.5 py-2.5 text-xs leading-relaxed text-ink-2">
                  {bypassAudit.entries.map((e) => (
                    <li key={e.facility}>
                      <span className="font-medium text-ink">{e.facility}:</span> {e.reasons.join(", ")}
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="truncate">
                Verified Level-1 CoERS TPL trauma bay + e-RaktKosh O-negative blood soft-locked.
              </p>
            )}
          </div>
        </>
      )}

      <Divider />
      <Timeline steps={steps} runKey={runKey} tone={tone} clock={clock} />
    </section>
  );
}
