"use client";
import { BadgeCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { PMRahatPreAuthCase } from "@chakadola/shared-schemas";
import { Pill } from "@/components/ui/Pill";
import { OFFICER_KEY } from "@/components/shell/use-omnibox";
import { apiPost, describeError } from "@/lib/api";

const input = "mt-1 block h-11 w-full rounded-pill border border-hairline bg-surface px-4 font-mono text-sm text-ink";

export function ApproveForm({ c, onApproved }: { c: PMRahatPreAuthCase; onApproved: (next: PMRahatPreAuthCase) => void }) {
  const [officer, setOfficer] = useState("");
  const [edar, setEdar] = useState(c.edar_victim_id ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => setOfficer(window.localStorage.getItem(OFFICER_KEY) ?? ""), []);
  useEffect(() => {
    setEdar(c.edar_victim_id ?? "");
    setMsg(null);
  }, [c.case_id, c.edar_victim_id]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      window.localStorage.setItem(OFFICER_KEY, officer);
      const res = await apiPost<PMRahatPreAuthCase>(
        `/api/v1/pm-rahat/${encodeURIComponent(c.case_id)}/police-approve`,
        { sho_officer_id: officer, edar_victim_id: edar, verification_note: note || undefined },
        true,
      );
      setMsg({ ok: true, text: `Approved · status ${res?.case_status ?? "updated"}` });
      if (res?.case_id) onApproved(res);
    } catch (err) {
      setMsg({ ok: false, text: describeError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" aria-label="Approve eDAR victim ID">
      <label className="text-sm text-ink-2">
        SHO officer ID
        <input required value={officer} onChange={(e) => setOfficer(e.target.value)} placeholder="OD-POL-SHO-…" className={input} />
      </label>
      <label className="text-sm text-ink-2">
        eDAR victim ID
        <input required value={edar} onChange={(e) => setEdar(e.target.value)} placeholder="EDAR-OD-…" className={input} />
      </label>
      <label className="text-sm text-ink-2 sm:col-span-2">
        Verification note (optional)
        <input value={note} onChange={(e) => setNote(e.target.value)} className={input.replace("font-mono ", "")} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Pill type="submit" tone="primary" disabled={busy || !officer || !edar} icon={<BadgeCheck size={16} strokeWidth={1.75} aria-hidden />}>
          {busy ? "Approving…" : "Approve eDAR victim ID"}
        </Pill>
        {msg ? <span role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-sealed" : "text-p1"}`}>{msg.text}</span> : null}
      </div>
    </form>
  );
}
