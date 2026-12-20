import type { HTMLAttributes, ReactNode } from "react";

export type BadgeTone = "neutral" | "ready" | "urgent" | "critical" | "sealed" | "info" | "sky";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-chip text-ink-2",
  ready: "bg-tint-p3 text-p3",
  urgent: "bg-tint-p2 text-p2",
  critical: "bg-tint-p1 text-p1",
  sealed: "bg-tint-sealed text-sealed",
  info: "bg-tint-indigo text-indigo",
  sky: "bg-tint-sky text-link",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
  icon?: ReactNode;
}

/** Borderless semantic tint pill so status tags never compete visually with action buttons. */
export function Badge({ tone = "neutral", children, icon, className = "", ...rest }: BadgeProps) {
  return (
    <span
      className={`tabular inline-flex items-center gap-1.5 rounded-pill border border-transparent px-2.5 py-1 text-xs leading-4 font-medium whitespace-nowrap ${TONES[tone]} ${className}`.trim()}
      {...rest}
    >
      {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
      {children}
    </span>
  );
}
