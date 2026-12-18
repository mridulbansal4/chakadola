import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "ready" | "urgent" | "critical" | "sealed" | "info";

const TONES: Record<BadgeTone, string> = {
  neutral: "text-ink-2 border-hairline bg-chip",
  ready: "text-p3 border-p3",
  urgent: "text-p2 border-p2",
  critical: "text-p1 border-p1",
  sealed: "text-sealed border-sealed",
  info: "text-indigo border-indigo",
};

/** Small status label. Colour is never the only signal: always pair with text. */
export function Badge({ tone = "neutral", children, icon }: { tone?: BadgeTone; children: ReactNode; icon?: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill border bg-surface px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}
