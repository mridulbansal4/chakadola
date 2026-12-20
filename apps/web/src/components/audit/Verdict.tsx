import { ShieldAlert, ShieldCheck } from "lucide-react";

/** Sentence-case cryptographic verification pill (`DESIGN.md` & `Hallmark` anti-slop lock). */
export function Verdict({ ok, label }: { ok: boolean; label?: string }) {
  const Icon = ok ? ShieldCheck : ShieldAlert;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill border bg-surface px-3 py-1 text-xs font-semibold ${
        ok ? "border-sealed text-sealed" : "border-p1 text-p1"
      }`}
    >
      <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
      <span>{label ?? (ok ? "Verified" : "Tamper rejected")}</span>
    </span>
  );
}
