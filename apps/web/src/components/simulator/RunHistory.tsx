import { Card, CardTitle } from "@/components/ui/Card";
import { formatLatency, formatPct } from "@/lib/format";
import type { RunRecord } from "./use-replay";

/** Measured runs; consecutive normal → chaos runs expose the re-route latency. */
export function RunHistory({ runs }: { runs: RunRecord[] }) {
  return (
    <Card aria-labelledby="runs-title">
      <CardTitle id="runs-title">Measured runs</CardTitle>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Measured runs table (scrolls horizontally)">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-xs text-ink-muted">
            <tr className="border-b border-hairline">
              <th scope="col" className="py-2 pr-3 font-medium">Clip</th>
              <th scope="col" className="py-2 pr-3 font-medium">SCB CT</th>
              <th scope="col" className="py-2 pr-3 font-medium">Chakadola hospital</th>
              <th scope="col" className="py-2 pr-3 font-medium">Survival</th>
              <th scope="col" className="py-2 pr-3 font-medium">Solver</th>
              <th scope="col" className="py-2 pr-3 font-medium">Round trip</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.at} className="border-b border-hairline last:border-0">
                <td className="py-2 pr-3 font-mono">{r.clip}</td>
                <td className="py-2 pr-3">{r.chaos ? "Down (re-route)" : "Up"}</td>
                <td className="py-2 pr-3">{r.summary.chakadola.hospital ?? "not reported"}</td>
                <td className="py-2 pr-3 font-mono tabular">{formatPct(r.summary.chakadola.survival_prob)}</td>
                <td className="py-2 pr-3 font-mono tabular">{formatLatency(r.summary.solve_micros)}</td>
                <td className="py-2 pr-3 font-mono tabular">{r.roundTripMs.toFixed(0)} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
