"use client";
import { Fingerprint } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { useLive } from "@/components/live/LiveProvider";
import { formatClock } from "@/lib/format";

type Obj = Record<string, unknown>;

/** Zero-PII: renders ONLY H(pk_B) plus non-identifying handover facts. Never name/phone/address. */
export function RahVeerPanel({ incidentId }: { incidentId: string | null }) {
  const { state } = useLive();
  const tokens = state.poa.filter((e) => !incidentId || e.incident_id === incidentId || (e.payload as Obj).incident_id === incidentId);
  return (
    <Card aria-labelledby="rv-title">
      <CardTitle id="rv-title" aside={<Badge tone="sealed" icon={<Fingerprint size={12} strokeWidth={1.75} aria-hidden />}>Zero-PII</Badge>}>
        Rah-Veer proof of assistance
      </CardTitle>
      <p className="mb-3 text-sm text-ink-2">
        The Good Samaritan is represented only by H(pk_B), the SHA-256 of an ephemeral Ed25519 public key. No name, phone or address
        is stored or shown.
      </p>
      {tokens.length === 0 ? (
        <EmptyState title="No PoA tokens minted yet">poa.minted events for this incident appear here live.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {tokens.map((ev) => {
            const p = ev.payload as Obj;
            return (
              <li key={ev.event_id} className="border-b border-hairline pb-3 text-sm last:border-0">
                <span className="font-mono tabular text-xs text-ink-muted">{formatClock(ev.ts_ms)}</span>
                <span className="mt-1 block text-xs text-ink-muted">H(pk_B)</span>
                <span className="block break-all font-mono text-xs text-sealed">{String(p.ephemeral_pubkey_hash ?? "not reported")}</span>
                <span className="mt-1 block text-xs text-ink-2">
                  EMT {String(p.emt_unit_id ?? "—")} · geohash7 {String(p.handover_geohash7 ?? "—")} ·{" "}
                  {p.rah_veer_eligible === true ? "eligible for ₹25,000" : "eligibility not confirmed"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
