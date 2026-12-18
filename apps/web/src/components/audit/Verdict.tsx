import { ShieldAlert, ShieldCheck } from "lucide-react";

export function Verdict({ ok, label }: { ok: boolean; label?: string }) {
  const Icon = ok ? ShieldCheck : ShieldAlert;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-sm font-semibold ${ok ? "border-sealed text-sealed" : "border-p1 text-p1"}`}>
      <Icon size={16} strokeWidth={1.75} aria-hidden />
      {label ?? (ok ? "VERIFIED" : "FAILED")}
    </span>
  );
}
