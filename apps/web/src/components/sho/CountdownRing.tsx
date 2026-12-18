import { formatCountdown } from "@/lib/format";
import type { Countdown } from "@/lib/countdown";

const TONE: Record<Countdown["tone"], string> = {
  ok: "var(--state-rahat-sealed)",
  warn: "var(--state-p2-urgent)",
  critical: "var(--state-p1-critical)",
  expired: "var(--state-p1-critical)",
};

/** 24h / 48h PM-RAHAT statutory window ring with tabular HH:MM:SS. */
export function CountdownRing({ c, size = 120, verified = false }: { c: Countdown; size?: number; verified?: boolean }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const stroke = verified ? "var(--state-rahat-sealed)" : TONE[c.tone];
  const label = verified ? "Verified" : c.tone === "expired" ? "Expired" : `${Math.round(c.window_ms / 3_600_000)}h window`;
  return (
    <figure className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden className="-rotate-90">
        <circle cx="60" cy="60" r={r} style={{ fill: "none", stroke: "var(--border-hairline)", strokeWidth: 8 }} />
        <circle
          cx="60"
          cy="60"
          r={r}
          style={{ fill: "none", stroke, strokeWidth: 8, strokeLinecap: "round", strokeDasharray: circ, strokeDashoffset: verified ? 0 : circ * (1 - c.fraction) }}
        />
      </svg>
      <figcaption className="absolute text-center">
        <span className="block font-mono tabular text-[15px] font-medium text-ink">{verified ? "Sealed" : formatCountdown(c.remaining_ms)}</span>
        <span className="block text-xs text-ink-muted">{label}</span>
      </figcaption>
    </figure>
  );
}
