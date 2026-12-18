"use client";
import { Droplets } from "lucide-react";
import { useState } from "react";
import type { PreAlertResponse, SseEnvelope } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { EmptyState } from "@/components/ui/States";
import { apiPost, describeError } from "@/lib/api";
import { formatClock, formatCountdown, shortHash } from "@/lib/format";
import { useNow } from "@/hooks/use-now";
import { useLive } from "@/components/live/LiveProvider";

type Obj = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : undefined);

function SoftLock({ lock, now }: { lock: Obj; now: number }) {
  const exp = s(lock.expires_at_utc) ?? s(lock.soft_lock_expires_at);
  const remaining = exp ? Date.parse(exp) - now : NaN;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <Badge tone="sealed" icon={<Droplets size={12} strokeWidth={1.75} aria-hidden />}>
        Crossmatch hold · O-neg <span className="font-mono tabular">{String(lock.o_neg_units_reserved ?? "?")}</span> u
      </Badge>
      {Number.isFinite(remaining) ? (
        <span className="font-mono tabular text-ink-2">expires in {formatCountdown(remaining)}</span>
      ) : null}
      {s(lock.mist_er_brief) ? <p className="w-full text-ink-2">MIST: {s(lock.mist_er_brief)}</p> : null}
    </div>
  );
}

function RouteItem({ ev, hfr, now }: { ev: SseEnvelope; hfr: string; now: number }) {
  const d = ev.payload as Obj;
  const [lock, setLock] = useState<PreAlertResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [units, setUnits] = useState(2);
  const role = s(d.stabilize_pitstop_hfr) === hfr ? "PITSTOP_8MIN_AIRWAY" : "DEFINITIVE_TRAUMA_CENTRE";
  const amb = s(d.ambulance_unit_id);
  const confirm = async () => {
    setErr(null);
    try {
      const res = await apiPost<PreAlertResponse>(
        `/api/v1/hospitals/${encodeURIComponent(hfr)}/pre-alert`,
        { incident_id: ev.incident_id ?? d.incident_id, decision_id: d.decision_id, ambulance_unit_id: amb, role, reserve_o_neg_units: units, reserve_ventilator: true },
        true,
      );
      setLock(res);
    } catch (e) {
      setErr(describeError(e));
    }
  };
  return (
    <li className="border-b border-hairline py-3 last:border-0">
      <p className="text-sm">
        <span className="font-mono tabular text-xs text-ink-muted">{formatClock(ev.ts_ms)}</span>{" "}
        <span className="font-medium">Route decided</span> · {role === "PITSTOP_8MIN_AIRWAY" ? "8-min airway pit-stop" : "definitive trauma centre"} ·
        incident <span className="font-mono">{shortHash(ev.incident_id, 8, 4)}</span>
        {amb ? <> · {amb}</> : null}
      </p>
      {lock ? (
        <SoftLock lock={lock as unknown as Obj} now={now} />
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="text-sm text-ink-2">
            O-neg units
            <input type="number" min={0} max={8} value={units} onChange={(e) => setUnits(Number(e.target.value))} className="ml-2 h-9 w-16 rounded-pill border border-hairline bg-surface px-3 font-mono tabular text-sm" />
          </label>
          <Pill tone="primary" onClick={() => void confirm()} disabled={!amb || !s(d.decision_id)}>Place soft-lock + crossmatch hold</Pill>
          {!amb ? <span className="text-xs text-ink-muted">Ambulance unit not reported in route event</span> : null}
          {err ? <span role="alert" className="text-sm text-p1">{err}</span> : null}
        </div>
      )}
    </li>
  );
}

export function IncomingPanel({ hfr }: { hfr: string }) {
  const { state } = useLive();
  const now = useNow();
  const routes = state.events.filter((e) => {
    if (e.type !== "route.decided") return false;
    const p = e.payload as Obj;
    return p.selected_optimal_hfr === hfr || p.stabilize_pitstop_hfr === hfr;
  });
  const alerts = state.prealerts.filter((e) => (e.payload as Obj).hfr_id === hfr);
  return (
    <Card aria-labelledby="in-title">
      <CardTitle id="in-title" aside={<span className="font-mono tabular text-xs text-ink-muted">{routes.length + alerts.length}</span>}>
        Incoming pre-alerts
      </CardTitle>
      {routes.length + alerts.length === 0 ? (
        <EmptyState title="No inbound patients for this hospital">Pre-alerts arrive live from route.decided and hospital.prealert events.</EmptyState>
      ) : (
        <ul aria-live="polite">
          {alerts.map((ev) => (
            <li key={ev.event_id} className="border-b border-hairline py-3 last:border-0">
              <p className="text-sm">
                <span className="font-mono tabular text-xs text-ink-muted">{formatClock(ev.ts_ms)}</span>{" "}
                <span className="font-medium">Pre-alert</span> · {s((ev.payload as Obj).role)?.replace(/_/g, " ").toLowerCase() ?? "role not reported"}
              </p>
              <SoftLock lock={ev.payload as Obj} now={now} />
            </li>
          ))}
          {routes.map((ev) => <RouteItem key={ev.event_id} ev={ev} hfr={hfr} now={now} />)}
        </ul>
      )}
    </Card>
  );
}
