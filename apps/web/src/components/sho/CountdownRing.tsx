import type { Countdown } from "@/lib/countdown";
import { formatCountdown } from "@/lib/format";
import { computeCollectorEscalation } from "./sho-helpers";

const TONE: Record<Countdown["tone"], string> = {
  ok: "var(--state-rahat-sealed)",
  warn: "var(--state-p2-urgent)",
  critical: "var(--state-p1-critical)",
  expired: "var(--state-p1-critical)",
};

/**
 * Precision 24h / 48h PM-RAHAT statutory window SVG ring (`Gazette S.O. 2489(E)`)
 * with tabular `HH:MM:SS` readout and `T+18h` (`T+30h` on 48h cases) Clause 7.9 District Collector marker.
 */
export function CountdownRing({
  c,
  size = 136,
  verified = false,
  dcEscalated = false,
}: {
  c: Countdown;
  size?: number;
  verified?: boolean;
  dcEscalated?: boolean;
}) {
  const cx = 68;
  const cy = 68;
  const r = 54;
  const circ = 2 * Math.PI * r;
  const stroke = verified ? "var(--state-rahat-sealed)" : TONE[c.tone];

  const esc = computeCollectorEscalation(c.window_ms, c.remaining_ms, dcEscalated ? { case_status: "DC_ESCALATED_T18H" } : null);
  const angle = 2 * Math.PI * esc.remainingFractionAtEscalation;
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const tickInnerX = cx + (r - 7) * sinA;
  const tickInnerY = cy - (r - 7) * cosA;
  const tickOuterX = cx + (r + 7) * sinA;
  const tickOuterY = cy - (r + 7) * cosA;
  const dotX = cx + (r + 9) * sinA;
  const dotY = cy - (r + 9) * cosA;

  const caption = verified
    ? "eDAR sealed"
    : c.tone === "expired"
      ? "Window lapsed"
      : `${esc.windowHours}h TMS cliff`;

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <figure
        className="relative inline-grid place-items-center"
        style={{ width: size, height: size }}
        aria-label={
          verified
            ? "PM-RAHAT eDAR verification sealed"
            : `PM-RAHAT statutory countdown ${formatCountdown(c.remaining_ms)} remaining in ${esc.windowHours} hour window`
        }
      >
        <svg viewBox="0 0 136 136" width={size} height={size} aria-hidden="true">
          {/* Background track */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            style={{ fill: "none", stroke: "var(--border-hairline)", strokeWidth: 8 }}
          />
          {/* Remaining statutory window arc (starts at 12 o'clock via -90deg rotation around center) */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{
              fill: "none",
              stroke,
              strokeWidth: 8,
              strokeLinecap: "round",
              strokeDasharray: circ,
              strokeDashoffset: verified ? 0 : circ * (1 - c.fraction),
            }}
          />
          {/* Clause 7.9 T+18h / T+30h District Collector escalation marker */}
          {!verified ? (
            <g>
              <line
                x1={tickInnerX}
                y1={tickInnerY}
                x2={tickOuterX}
                y2={tickOuterY}
                style={{
                  stroke: esc.escalated ? "var(--state-p1-critical)" : "var(--state-p2-urgent)",
                  strokeWidth: 2.25,
                  strokeLinecap: "round",
                }}
              />
              <circle
                cx={dotX}
                cy={dotY}
                r={3}
                style={{
                  fill: esc.escalated ? "var(--state-p1-critical)" : "var(--state-p2-urgent)",
                }}
              />
            </g>
          ) : null}
        </svg>

        <figcaption className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          <time
            aria-live="off"
            className="block font-mono tabular text-[16px] font-semibold leading-tight text-ink"
          >
            {verified ? "Sealed" : formatCountdown(c.remaining_ms)}
          </time>
          <span className="mt-0.5 block text-[11px] font-medium text-ink-2">
            {caption}
          </span>
        </figcaption>
      </figure>

      <span className="rounded-pill bg-chip px-2.5 py-0.5 font-mono tabular text-[11px] font-medium text-ink-2">
        {verified
          ? "Zero timeout risk"
          : esc.escalated
            ? `T+${esc.escalationHour}h Collector escalated`
            : `T+${esc.escalationHour}h Collector marker`}
      </span>
    </div>
  );
}
