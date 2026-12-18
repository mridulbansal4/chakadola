"use client";
import { CheckCircle2, ScanLine, BedDouble } from "lucide-react";
import { useState } from "react";
import type { HospitalFacilityTPL, TPLHeartbeatInput } from "@chakadola/shared-schemas";
import { Card, CardTitle } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { apiPost, describeError } from "@/lib/api";
import { formatClock } from "@/lib/format";
import type { HospitalState } from "@/lib/seed";
import { useLive } from "@/components/live/LiveProvider";

type Preset = "green" | "ct_down" | "icu_full";
const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true } as const;

interface AuditEntry {
  at: number;
  preset: Preset;
  note: string;
  ok: boolean;
  detail: string;
}

function body(h: HospitalState, preset: Preset, code: string, note: string): TPLHeartbeatInput & { audit_note?: string } {
  const base = {
    ct_functional: h.ct_functional,
    neurosurgeon_on_call: h.neurosurgeon_on_call,
    ortho_on_call: h.ortho_on_call,
    icu_ventilators_free: h.icu_ventilators_free,
    ot_available: h.ot_available,
  };
  const patch =
    preset === "green"
      ? { ct_functional: true, neurosurgeon_on_call: true, ortho_on_call: true, ot_available: true, icu_ventilators_free: Math.max(1, h.icu_ventilators_free) }
      : preset === "ct_down"
        ? { ct_functional: false }
        : { icu_ventilators_free: 0 };
  return { ...base, ...patch, shift_nurse_or_cmo_code: code || undefined, audit_note: note || undefined };
}

const LABEL: Record<Preset, string> = { green: "All green", ct_down: "CT down", icu_full: "ICU full" };

export function HeartbeatPanel({ hospital }: { hospital: HospitalState }) {
  const { refreshHospitals } = useLive();
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<Preset | null>(null);
  const [log, setLog] = useState<AuditEntry[]>([]);

  const send = async (preset: Preset) => {
    setBusy(preset);
    try {
      const res = await apiPost<HospitalFacilityTPL>(
        `/api/v1/hospitals/${encodeURIComponent(hospital.hfr_id)}/tpl-heartbeat`,
        body(hospital, preset, code, note),
      );
      setLog((l) => [{ at: Date.now(), preset, note, ok: true, detail: `Heartbeat accepted at ${res?.last_heartbeat_at ?? "time not reported"}` }, ...l]);
      setNote("");
      refreshHospitals();
    } catch (err) {
      setLog((l) => [{ at: Date.now(), preset, note, ok: false, detail: describeError(err) }, ...l]);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card aria-labelledby="hb-title">
      <CardTitle id="hb-title">1-tap shift TPL heartbeat</CardTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-ink-2">
          Shift nurse / CMO code
          <input value={code} onChange={(e) => setCode(e.target.value)} className="mt-1 block h-11 w-full rounded-pill border border-hairline bg-surface px-4 font-mono text-sm text-ink" />
        </label>
        <label className="text-sm text-ink-2">
          Audit note (sent with the heartbeat)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. CT tube replaced, back online" className="mt-1 block h-11 w-full rounded-pill border border-hairline bg-surface px-4 text-sm text-ink placeholder:text-ink-muted" />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Pill tone="primary" onClick={() => void send("green")} disabled={!!busy} icon={<CheckCircle2 {...ICON} />}>All green</Pill>
        <Pill tone="critical" onClick={() => void send("ct_down")} disabled={!!busy} icon={<ScanLine {...ICON} />}>CT down</Pill>
        <Pill tone="critical" onClick={() => void send("icu_full")} disabled={!!busy} icon={<BedDouble {...ICON} />}>ICU full</Pill>
      </div>
      {log.length ? (
        <ol className="mt-4 space-y-1.5 text-sm" aria-live="polite" aria-label="Heartbeat audit log (this session)">
          {log.map((e) => (
            <li key={e.at} className={e.ok ? "text-ink-2" : "text-p1"}>
              <span className="font-mono tabular text-xs text-ink-muted">{formatClock(e.at)}</span> {LABEL[e.preset]} — {e.detail}
              {e.note ? <span className="block text-xs text-ink-muted">Note: {e.note}</span> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </Card>
  );
}
