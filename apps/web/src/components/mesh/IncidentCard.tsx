"use client";
import { motion, useReducedMotion } from "motion/react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle, Divider } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { PillLink } from "@/components/ui/Pill";
import { formatClock, shortHash } from "@/lib/format";
import type { LiveIncident, LiveRoute } from "@/lib/live-state";

const FLAG_KEYS: Array<[string, string]> = [
  ["rider_ejection_flag", "Rider ejected"], ["ejection_flag", "Ejection"], ["rollover_flag", "Rollover"],
  ["fire_smoke_flag", "Fire / smoke"], ["entrapment_flag", "Entrapment"],
];

const num = (o: Record<string, unknown> | null, k: string) => (o && typeof o[k] === "number" ? (o[k] as number) : null);

export function IncidentCard({ incident, route }: { incident: LiveIncident | null; route?: LiveRoute }) {
  const reduce = useReducedMotion();
  if (!incident) {
    return (
      <Card aria-labelledby="inc-title">
        <CardTitle id="inc-title">Incident</CardTitle>
        <EmptyState title="Zero active crashes">
          Watching the NH-16 corridor. Run a clip from the judge simulator or type <code className="font-mono">replay B</code> in
          the omnibox.
        </EmptyState>
      </Card>
    );
  }
  const moi = incident.moi;
  const dv = num(moi, "delta_v_kmh");
  const g = num(moi, "peak_g");
  const conf = num(moi, "confidence");
  const flags = FLAG_KEYS.filter(([k]) => moi?.[k] === true).map(([, l]) => l);
  const d = route?.decision ?? {};
  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", bounce: 0, duration: 0.35 }}>
      <Card aria-labelledby="inc-title">
        <CardTitle id="inc-title" aside={<Badge tone="critical">{incident.status.replace(/_/g, " ").toLowerCase()}</Badge>}>
          Incident <span className="font-mono tabular text-sm">{shortHash(incident.incident_id, 8, 4)}</span>
        </CardTitle>
        <p className="text-sm text-ink-2">
          {incident.chainage_nh ?? "Chainage not reported"} · first seen{" "}
          <span className="font-mono tabular">{formatClock(incident.first_ts_ms)}</span>
        </p>
        {incident.trigger_sources.length ? (
          <p className="mt-1 text-sm text-ink-2">Triggers: {incident.trigger_sources.join(", ")}</p>
        ) : null}
        <Divider />
        <h3 className="text-sm font-semibold text-ink">Mechanism of injury</h3>
        {moi ? (
          <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
            <div><dt className="text-xs text-ink-muted">Δv</dt><dd className="font-mono tabular">{dv !== null ? `${dv.toFixed(1)} km/h` : "—"}</dd></div>
            <div><dt className="text-xs text-ink-muted">Peak g</dt><dd className="font-mono tabular">{g !== null ? g.toFixed(1) : "—"}</dd></div>
            <div><dt className="text-xs text-ink-muted">Confidence</dt><dd className="font-mono tabular">{conf !== null ? conf.toFixed(2) : "—"}</dd></div>
          </dl>
        ) : (
          <p className="mt-1 text-sm text-ink-muted">No kinematic MOI evidence attached yet.</p>
        )}
        {flags.length ? (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="MOI flags">
            {flags.map((f) => <li key={f}><Badge tone="urgent">{f}</Badge></li>)}
          </ul>
        ) : null}
        {incident.keyframe_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={incident.keyframe_url} alt="Redacted crash keyframe (faces and plates blurred)" className="mt-3 w-full rounded-[10px] border border-hairline" />
        ) : null}
        {route ? (
          <>
            <Divider />
            <h3 className="text-sm font-semibold text-ink">Route decided</h3>
            <p className="mt-1 text-sm text-ink-2">
              To <span className="font-medium text-ink">{String(d.selected_optimal_hfr ?? "—")}</span>
              {d.stabilize_pitstop_hfr ? <> via 8-min pit-stop {String(d.stabilize_pitstop_hfr)}</> : null}
              {d.euclidean_nearest_hfr ? <> · bypassed nearest {String(d.euclidean_nearest_hfr)}</> : null}
            </p>
          </>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <PillLink href={`/audit?incident=${incident.incident_id}`}>Open audit chain</PillLink>
          <PillLink href="/sho" tone="primary">Open SHO eDAR approval</PillLink>
        </div>
      </Card>
    </motion.div>
  );
}
