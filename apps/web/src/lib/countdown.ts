/** PM-RAHAT 24h / 48h statutory window maths (pure). */
const H = 3_600_000;

export interface Countdown {
  remaining_ms: number;
  window_ms: number;
  fraction: number;
  tone: "ok" | "warn" | "critical" | "expired";
}

export function rahatCountdown(deadlineIso: string, nowMs: number, startIso?: string | null): Countdown {
  const deadline = Date.parse(deadlineIso);
  if (Number.isNaN(deadline)) return { remaining_ms: 0, window_ms: 24 * H, fraction: 0, tone: "expired" };
  const remaining = deadline - nowMs;
  const start = startIso ? Date.parse(startIso) : NaN;
  const window = !Number.isNaN(start) && deadline > start ? deadline - start : remaining > 24 * H ? 48 * H : 24 * H;
  const fraction = Math.min(1, Math.max(0, remaining / window));
  const tone = remaining <= 0 ? "expired" : remaining < 2 * H ? "critical" : remaining < 6 * H ? "warn" : "ok";
  return { remaining_ms: Math.max(0, remaining), window_ms: window, fraction, tone };
}
