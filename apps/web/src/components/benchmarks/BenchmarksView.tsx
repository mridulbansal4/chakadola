"use client";
import { FlaskConical } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle, PageHeading } from "@/components/ui/Card";
import { LoadingState, OfflineState } from "@/components/ui/States";
import { useApi } from "@/hooks/use-api";
import { metricLabel, normalizeEval } from "@/lib/evals";

function fmt(v: number): string {
  if (Number.isInteger(v)) return v.toLocaleString("en-IN");
  return Math.abs(v) < 10 ? v.toFixed(3) : v.toFixed(1);
}

export function BenchmarksView() {
  const api = useApi<unknown>("/api/v1/eval/stratified");
  const table = useMemo(() => (api.data ? normalizeEval(api.data) : null), [api.data]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="Honest benchmarks" lede="CoERS Rule 02: detection quality stratified by condition, including where it fails. Numbers are rendered exactly as returned by the gateway; nothing is computed or filled in client-side." />
      <div role="note" className="flex items-start gap-3 rounded-card border-[1.5px] border-p2 bg-surface p-4">
        <FlaskConical size={20} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0 text-p2" />
        <p className="text-[15px] text-ink">
          <strong>Measured on synthetic data.</strong> These metrics come from synthetic and curated demo clips on the NH-16 seed corridor,
          not from a prospective field trial. Treat them as an engineering envelope, not clinical evidence.
        </p>
      </div>
      {api.status === "loading" && !api.data ? <LoadingState label="Loading stratified evaluation" /> : null}
      {api.status === "error" && !api.data ? <OfflineState what="Stratified evaluation" detail={api.error} /> : null}
      {table ? (
        <Card aria-labelledby="eval-title">
          <CardTitle
            id="eval-title"
            aside={table.synthetic === false ? <Badge tone="urgent">Gateway reports non-synthetic source</Badge> : <Badge tone="urgent">Synthetic data</Badge>}
          >
            Stratified by condition
          </CardTitle>
          {table.source || table.generated_at ? (
            <p className="mb-2 text-xs text-ink-muted">
              {table.source ? `Dataset: ${table.source}` : ""} {table.generated_at ? `· generated ${table.generated_at}` : ""}
            </p>
          ) : null}
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Stratified benchmark table (scrolls horizontally)">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Detection metrics per condition, measured on synthetic data</caption>
              <thead className="text-xs text-ink-muted">
                <tr className="border-b border-hairline">
                  <th scope="col" className="py-2 pr-4 font-medium">Condition</th>
                  {table.columns.map((c) => <th key={c} scope="col" className="py-2 pr-4 font-medium">{metricLabel(c)}</th>)}
                  <th scope="col" className="py-2 pr-4 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r.condition} className="border-b border-hairline last:border-0">
                    <th scope="row" className="py-2 pr-4 font-medium text-ink">{r.label}</th>
                    {table.columns.map((c) => (
                      <td key={c} className="py-2 pr-4 font-mono tabular">
                        {r.metrics[c] !== undefined ? fmt(r.metrics[c]!) : <span className="text-ink-muted">—</span>}
                      </td>
                    ))}
                    <td className="py-2 pr-4 text-ink-2">{r.measured ? (r.notes ?? "") : <span className="text-ink-muted">Not measured</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
