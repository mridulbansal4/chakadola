"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { Card, CardTitle, PageHeading } from "@/components/ui/Card";
import { EmptyState, LoadingState, OfflineState } from "@/components/ui/States";
import { useLive } from "@/components/live/LiveProvider";
import { useApi } from "@/hooks/use-api";
import { useNow } from "@/hooks/use-now";
import { asArray } from "@/lib/api";
import { rahatCountdown } from "@/lib/countdown";
import { formatCountdown, shortHash } from "@/lib/format";
import { CaseDetail } from "./CaseDetail";

export function ShoView() {
  const params = useSearchParams();
  const now = useNow();
  const { state } = useLive();
  const api = useApi<unknown>("/api/v1/pm-rahat/cases", 15000);
  const [selected, setSelected] = useState<string | null>(params.get("case"));
  const [overrides, setOverrides] = useState<Record<string, PMRahatPreAuthCase>>({});
  const caseEvents = state.events.filter((e) => e.type === "pmrahat.case_updated").length;

  useEffect(() => {
    if (caseEvents > 0) void api.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseEvents]);

  const cases = useMemo(
    () => asArray<PMRahatPreAuthCase>(api.data, "cases").filter((c) => c?.case_id).map((c) => overrides[c.case_id] ?? c),
    [api.data, overrides],
  );
  const current = cases.find((c) => c.case_id === selected) ?? cases[0] ?? null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="SHO eDAR desk" lede="PM-RAHAT (S.O. 2489(E)) cases awaiting police eDAR victim-ID approval. One tap commits the approval and unlocks cashless cover." />
      {api.status === "error" && !api.data ? <OfflineState what="PM-RAHAT case queue" detail={api.error} /> : null}
      {api.status === "loading" && !api.data ? <LoadingState label="Loading cases" /> : null}
      {api.data && cases.length === 0 ? <EmptyState title="No PM-RAHAT cases">Cases appear once an incident reaches pre-authorisation.</EmptyState> : null}
      {cases.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
          <Card aria-labelledby="queue-title">
            <CardTitle id="queue-title" aside={<span className="font-mono tabular text-xs text-ink-muted">{cases.length}</span>}>Queue</CardTitle>
            <ul className="space-y-1">
              {cases.map((c) => {
                const cd = rahatCountdown(c.deadline_24h_48h_utc, now || Date.now());
                const active = current?.case_id === c.case_id;
                return (
                  <li key={c.case_id}>
                    <button
                      type="button"
                      aria-current={active ? "true" : undefined}
                      onClick={() => setSelected(c.case_id)}
                      className={`press flex w-full items-center justify-between gap-3 rounded-pill border px-4 py-2.5 text-left text-sm ${active ? "border-indigo text-indigo" : "border-transparent hover:bg-surface-subtle"}`}
                    >
                      <span className="font-mono">{shortHash(c.case_id, 8, 4)}</span>
                      <span className={`font-mono tabular text-xs ${cd.tone === "critical" || cd.tone === "expired" ? "text-p1" : cd.tone === "warn" ? "text-p2" : "text-ink-2"}`}>
                        {c.police_verified_at ? "verified" : formatCountdown(cd.remaining_ms)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
          {current ? <CaseDetail c={current} now={now} onApproved={(n) => setOverrides((o) => ({ ...o, [n.case_id]: n }))} /> : null}
        </div>
      ) : null}
    </div>
  );
}
