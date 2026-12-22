/** Pure formatting helpers (all numeric output rendered with tabular-nums in the UI). */

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, "0");
}

/** ms → "HH:MM:SS" (negative clamps to 00:00:00). */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad2(s / 3600)}:${pad2((s % 3600) / 60)}:${pad2(s % 60)}`;
}

export function formatClock(tsMs: number): string {
  const d = new Date(tsMs);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${String(
    d.getMilliseconds(),
  ).padStart(3, "0")}`;
}

/** Minutes → "Tmm:ss" style used on timelines. */
export function formatTPlus(minutes: number): string {
  const totalS = Math.round(minutes * 60);
  return `T+${pad2(totalS / 60)}:${pad2(totalS % 60)}`;
}

export function formatPct(p: number | null | undefined, digits = 1): string {
  if (p === null || p === undefined || Number.isNaN(p)) return "not reported";
  const v = p <= 1 ? p * 100 : p;
  return `${v.toFixed(digits)}%`;
}

/** Latency: < 1 ms shown in µs, else ms. */
export function formatLatency(micros: number | null | undefined): string {
  if (micros === null || micros === undefined || Number.isNaN(micros)) return "not reported";
  return micros < 1000 ? `${Math.round(micros)} µs` : `${(micros / 1000).toFixed(2)} ms`;
}

export function shortHash(h: string | null | undefined, head = 8, tail = 6): string {
  if (!h) return "-";
  return h.length <= head + tail + 1 ? h : `${h.slice(0, head)}…${h.slice(-tail)}`;
}

export function formatInr(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}

/** "incident.detected" → "Incident detected" (sentence case). */
export function humanizeType(t: string): string {
  const s = t.replace(/[._]/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}
