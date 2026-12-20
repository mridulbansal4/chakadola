import { ShieldAlert, ShieldCheck } from "lucide-react";

/** Sentence-case cryptographic verification pill (`DESIGN.md` & `Hallmark` anti-slop lock). */
export function Verdict({ ok, label }: { ok: boolean; label?: string }) {
  const Icon = ok ? ShieldCheck : ShieldAlert;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-xs font-semibold ${
        ok ? "bg-tint-sealed text-sealed" : "bg-tint-p1 text-p1"
      }`}
    >
      <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
      <span>{label ?? (ok ? "Verified" : "Tamper rejected")}</span>
    </span>
  );
}
