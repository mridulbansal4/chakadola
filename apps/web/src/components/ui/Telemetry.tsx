import type { ReactNode } from "react";

export type TelemetryTone = "neutral" | "ok" | "warn" | "critical" | "sky";

const INDICATOR_TONE: Record<TelemetryTone, string> = {
  neutral: "bg-ink-icon",
  ok: "bg-p3",
  warn: "bg-p2",
  critical: "bg-p1",
  sky: "bg-link",
};

export function TelemetryChip({
  icon,
  label,
  value,
  tone = "neutral",
  monoValue = true,
  live = false,
}: {
  icon?: ReactNode;
  label: string;
  value?: ReactNode;
  tone?: TelemetryTone;
  monoValue?: boolean;
  live?: boolean;
}) {
  return (
    <span
      aria-live={live ? "polite" : undefined}
      className="inline-flex h-7 items-center gap-1.5 rounded-pill border border-hairline bg-surface px-2.5 text-xs leading-4 text-ink-2 whitespace-nowrap"
    >
      {icon ? <span className="inline-flex shrink-0 items-center text-ink-icon">{icon}</span> : null}
      <span aria-hidden="true" className={`inline-block size-1.5 shrink-0 rounded-pill ${INDICATOR_TONE[tone]}`} />
      <span>{label}</span>
      {value !== undefined && value !== null ? (
        <span className={`font-medium text-ink ${monoValue ? "font-mono tabular" : ""}`.trim()}>{value}</span>
      ) : null}
    </span>
  );
}

export function MetricCell({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-card bg-surface-subtle px-3.5 py-2.5">
      <p className="text-xs leading-4 text-ink-muted">{label}</p>
      <p className="mt-1 font-mono tabular text-lg leading-6 font-medium text-ink">{value}</p>
      {detail ? <p className="mt-0.5 text-xs leading-4 text-ink-2">{detail}</p> : null}
    </div>
  );
}
