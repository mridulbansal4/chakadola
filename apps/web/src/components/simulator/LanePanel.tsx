import { Badge } from "@/components/ui/Badge";
import { formatPct } from "@/lib/format";
import type { LaneSummary, TimelineStep } from "@/lib/replay";
import { Timeline } from "./Timeline";

const minutes = (m: number | null) => (m === null ? "not reported" : `${m.toFixed(1)} min`);

export function LanePanel({ tone, lane, steps, runKey }: {
  tone: "legacy" | "chakadola";
  lane: LaneSummary;
  steps: TimelineStep[];
  runKey: string;
}) {
  const legacy = tone === "legacy";
  return (
    <section
      aria-labelledby={`${tone}-title`}
      className={`flex flex-col gap-4 rounded-card p-4 ${legacy ? "border border-hairline bg-surface-subtle" : "border-[1.5px] border-indigo bg-surface"}`}
    >
      <header>
        <h2 id={`${tone}-title`} className="text-[18px] font-semibold tracking-[-0.01em]">
          {legacy ? "Legacy Euclidean 108" : "Chakadola orchestrated"}
        </h2>
        <p className="text-sm text-ink-2">
          {legacy
            ? "Nearest hospital by distance, double transfer, 24h PM-RAHAT police timeout."
            : "Capacitated TPL + blood solver: definitive care or 8-min CHC pit-stop, minutes-level PM-RAHAT."}
        </p>
      </header>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-ink-muted">Survival probability</dt>
          <dd className="font-mono tabular text-[22px] text-ink">{formatPct(lane.survival_prob)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Time to definitive care</dt>
          <dd className="font-mono tabular text-[22px] text-ink">{minutes(lane.time_to_definitive_min)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Hospital</dt>
          <dd className="text-ink">{lane.hospital ?? "not reported"}{lane.pitstop ? ` via pit-stop ${lane.pitstop}` : ""}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">PM-RAHAT</dt>
          <dd className="text-ink">
            {lane.pm_rahat_unlock_min !== null ? (
              <Badge tone={legacy ? "urgent" : "sealed"}>
                <span className="font-mono tabular">{lane.pm_rahat_unlock_min.toFixed(1)}</span>&nbsp;min
              </Badge>
            ) : (
              lane.pm_rahat_status ?? "not reported"
            )}
          </dd>
        </div>
        {lane.transfers !== null ? (
          <div>
            <dt className="text-xs text-ink-muted">Transfers</dt>
            <dd className="font-mono tabular">{lane.transfers}</dd>
          </div>
        ) : null}
      </dl>
      <Timeline steps={steps} runKey={runKey} tone={tone} />
    </section>
  );
}
