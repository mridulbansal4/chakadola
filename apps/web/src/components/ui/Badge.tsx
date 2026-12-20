import type { HTMLAttributes, ReactNode } from "react";

export type BadgeTone = "neutral" | "ready" | "urgent" | "critical" | "sealed" | "info" | "sky";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-transparent px-1 py-0.5 font-mono text-ink-muted",
  info: "bg-transparent px-1 py-0.5 text-ink-2",
  sky: "bg-transparent px-1 py-0.5 text-ink-2",
  ready: "bg-tint-p3 px-2.5 py-0.5 text-p3",
  urgent: "bg-tint-p2 px-2.5 py-0.5 text-p2",
  critical: "bg-tint-p1 px-2.5 py-0.5 text-p1",
  sealed: "bg-tint-sealed px-2.5 py-0.5 text-sealed",
};

const DOT_TONES: Record<BadgeTone, string | null> = {
  neutral: null,
  info: "bg-ink-icon",
  sky: "bg-link",
  ready: "bg-p3",
  urgent: "bg-p2",
  critical: "bg-p1",
  sealed: "bg-sealed",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
  icon?: ReactNode;
}

/**
 * Quiet single-job status indicator: neutral/info/sky render as muted text or subtle dot + text;
 * semantic tints (`ready`, `urgent`, `critical`, `sealed`) are reserved strictly for live clinical
 * and cryptographic state.
 */
export function Badge({ tone = "neutral", children, icon, className = "", ...rest }: BadgeProps) {
  const dotCls = DOT_TONES[tone];
  return (
    <span
      className={`tabular inline-flex items-center gap-1.5 rounded-pill text-xs leading-4 font-medium whitespace-nowrap ${TONES[tone]} ${className}`.trim()}
      {...rest}
    >
      {icon ? (
        <span className="inline-flex shrink-0 items-center">{icon}</span>
      ) : dotCls ? (
        <span aria-hidden="true" className={`inline-block size-1.5 shrink-0 rounded-pill ${dotCls}`} />
      ) : null}
      {children}
    </span>
  );
}

export const StatusPill = Badge;
