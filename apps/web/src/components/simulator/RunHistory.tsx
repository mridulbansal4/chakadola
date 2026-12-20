import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { formatLatency, formatPct } from "@/lib/format";
import type { RunRecord } from "./use-replay";

/** Measured consecutive runs; normal -> chaos runs expose live Rust TPL re-route latency and survival delta. */
export function RunHistory({ runs }: { runs: RunRecord[] }) {
  return (
    <Card aria-labelledby="runs-title" className="overflow-clip">
      <CardTitle
        id="runs-title"
        aside={
          <Badge tone="neutral">
            <span className="font-mono tabular">{runs.length}</span>&nbsp;{runs.length === 1 ? "run" : "runs"}
          </Badge>
        }
      >
        Measured replay ledger
      </CardTitle>
      <div
        className="overflow-x-auto overscroll-contain"
        tabIndex={0}
        role="region"
        aria-label="Measured replay ledger table (scrolls horizontally)"
      >
        <table className="w-full min-w-[680px] text-left text-sm">
          <caption className="sr-only">
            Consecutive replay runs comparing scenario clips, injected chaos faults, selected hospitals, survival probabilities, and solver latencies
          </caption>
          <thead className="text-xs text-ink-muted">
            <tr className="border-b border-hairline">
              <th scope="col" className="py-3 pr-4 font-medium">Clip</th>
              <th scope="col" className="py-3 pr-4 font-medium">Fault injection</th>
              <th scope="col" className="py-3 pr-4 font-medium">Selected destination</th>
              <th scope="col" className="py-3 pr-4 font-medium">Legacy -&gt; Chakadola</th>
              <th scope="col" className="py-3 pr-4 font-medium">Solver SLA</th>
              <th scope="col" className="py-3 pr-4 font-medium">Gateway RTT</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => {
              const faultLabels = [
                r.faults.cut4g ? "Cut 4G" : null,
                r.faults.ctDown ? "SCB CT down" : null,
                r.faults.airwayPitstop ? "Airway pit-stop" : null,
              ].filter(Boolean);

              const gain =
                r.summary.chakadola.survival_prob !== null && r.summary.legacy.survival_prob !== null
                  ? r.summary.chakadola.survival_prob - r.summary.legacy.survival_prob
                  : null;

              return (
                <tr key={r.at} className="border-b border-hairline last:border-0">
                  <td className="py-3.5 pr-4 whitespace-nowrap">
                    <span className="font-mono font-semibold text-ink">{r.clip}</span>
                    <span className="ml-1.5 text-xs text-ink-muted">({r.language})</span>
                  </td>
                  <td className="py-3.5 pr-4">
                    {faultLabels.length ? (
                      <Badge tone={r.faults.ctDown ? "critical" : "urgent"}>{faultLabels.join(" + ")}</Badge>
                    ) : (
                      <Badge tone="ready">Nominal</Badge>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 text-ink">
                    {!r.meta.isCrash ? (
                      <span className="text-ink-muted">Hard-negative (no dispatch)</span>
                    ) : (
                      <>
                        <span>{r.summary.chakadola.hospital ?? "not reported"}</span>
                        {r.summary.chakadola.pitstop ? (
                          <span className="ml-1.5 text-xs text-p2">via {r.summary.chakadola.pitstop}</span>
                        ) : null}
                      </>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 font-mono tabular whitespace-nowrap text-ink">
                    {!r.meta.isCrash ? (
                      <span className="text-ink-muted">—</span>
                    ) : (
                      <>
                        {formatPct(r.summary.legacy.survival_prob)} -&gt; {formatPct(r.summary.chakadola.survival_prob)}
                        {gain !== null ? (
                          <span className="ml-1.5 text-xs text-p3">
                            ({gain >= 0 ? "+" : ""}
                            {formatPct(gain)})
                          </span>
                        ) : null}
                      </>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 font-mono tabular whitespace-nowrap text-ink">
                    {formatLatency(r.summary.solve_micros)}
                  </td>
                  <td className="py-3.5 pr-4 font-mono tabular whitespace-nowrap text-ink">
                    {r.roundTripMs.toFixed(0)} ms
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
