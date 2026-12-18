"use client";
import { useSearchParams, useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Card, PageHeading } from "@/components/ui/Card";
import { useLive } from "@/components/live/LiveProvider";
import { capabilityOf, CAPABILITY_LABEL } from "@/lib/hospitals";
import { HeartbeatPanel } from "./HeartbeatPanel";
import { IncomingPanel } from "./IncomingPanel";

export function ErView() {
  const { hospitals, hospitalsSource } = useLive();
  const params = useSearchParams();
  const router = useRouter();
  const hfr = params.get("hfr") ?? hospitals[0]?.hfr_id ?? "";
  const h = hospitals.find((x) => x.hfr_id === hfr) ?? hospitals[0];
  if (!h) return null;
  const cap = capabilityOf(h);
  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="ER trauma desk" lede="Inbound pre-alerts, blood crossmatch holds and the 1-tap shift capability heartbeat for one hospital.">
        <label className="text-sm text-ink-2">
          <span className="sr-only">Hospital</span>
          <select
            value={h.hfr_id}
            onChange={(e) => router.replace(`/er?hfr=${e.target.value}`)}
            className="h-11 max-w-[360px] rounded-pill border border-hairline bg-surface px-4 text-sm text-ink"
          >
            {hospitals.map((x) => <option key={x.hfr_id} value={x.hfr_id}>{x.name}</option>)}
          </select>
        </label>
      </PageHeading>
      <Card aria-label="Current capability" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <Badge tone={cap === "ready" ? "ready" : cap === "degraded" ? "urgent" : "critical"}>{CAPABILITY_LABEL[cap]}</Badge>
        <span>CT <strong>{h.ct_functional ? "up" : "down"}</strong></span>
        <span>Neuro <strong>{h.neurosurgeon_on_call ? "on call" : "none"}</strong></span>
        <span>Ortho <strong>{h.ortho_on_call ? "on call" : "none"}</strong></span>
        <span>ICU vents <strong className="font-mono tabular">{h.icu_ventilators_free}</strong></span>
        <span>OT <strong>{h.ot_available ? "available" : "busy"}</strong></span>
        <span className="text-xs text-ink-muted">
          {h.source === "live" ? `Live · last heartbeat ${h.last_heartbeat_at ?? "not reported"}` : hospitalsSource === "seed" ? "Seed bootstrap (gateway offline)" : "Seed row"}
        </span>
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <IncomingPanel hfr={h.hfr_id} />
        <HeartbeatPanel hospital={h} />
      </div>
    </div>
  );
}
