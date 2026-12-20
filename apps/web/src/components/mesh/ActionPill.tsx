"use client";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ActionPillTone = "sky" | "primary" | "chip" | "ghost" | "critical";

const TONE_CLASS: Record<ActionPillTone, string> = {
  sky: "bg-sky text-on-sky border-transparent hover:opacity-92",
  primary: "bg-action text-on-action border-transparent hover:opacity-92",
  chip: "bg-chip text-ink border-transparent hover:bg-surface-subtle hover:text-ink-black",
  ghost: "bg-surface text-ink border-hairline hover:bg-surface-subtle hover:text-ink-black",
  critical: "bg-surface text-p1 border-p1 hover:bg-surface-subtle",
};

const SIZE_CLASS = {
  md: "min-h-[44px] sm:min-h-0 sm:h-10 px-4 text-sm",
  sm: "min-h-[44px] sm:min-h-0 sm:h-8 px-3 text-xs",
} as const;

const INTERACTIVE_BASE =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-pill border font-medium leading-none " +
  "whitespace-nowrap select-none outline-none " +
  "transition-[transform,background-color,border-color,color,opacity] duration-150 ease-out " +
  "active:scale-[0.98] active:duration-100 motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-canvas " +
  "disabled:opacity-50 disabled:cursor-default disabled:active:scale-100 " +
  "aria-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:active:scale-100";

export interface WidthLockedActionPillProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  tone?: ActionPillTone;
  size?: "md" | "sm";
  icon?: ReactNode;
  activeLabel: string;
  /** All candidate state labels rendered invisibly in the same grid cell so width never jumps by 1px. */
  reserveLabels?: readonly string[];
  busy?: boolean;
}

export function ActionPill({
  tone = "ghost",
  size = "md",
  icon,
  activeLabel,
  reserveLabels,
  busy = false,
  className = "",
  type = "button",
  disabled,
  ...rest
}: WidthLockedActionPillProps) {
  const allLabels = reserveLabels && reserveLabels.length > 0 ? reserveLabels : [activeLabel];
  return (
    <button
      type={type}
      disabled={disabled ?? busy}
      aria-busy={busy || undefined}
      className={`${INTERACTIVE_BASE} ${TONE_CLASS[tone]} ${SIZE_CLASS[size]} ${className}`.trim()}
      {...rest}
    >
      {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
      <span className="inline-grid place-items-center">
        {allLabels.map((lbl) => (
          <span key={lbl} className="col-start-1 row-start-1 invisible" aria-hidden="true">
            {lbl}
          </span>
        ))}
        <span className="col-start-1 row-start-1">{activeLabel}</span>
      </span>
    </button>
  );
}

export function ActionPillLink({
  href,
  tone = "ghost",
  size = "md",
  icon,
  children,
  className = "",
  external = false,
}: {
  href: string;
  tone?: ActionPillTone;
  size?: "md" | "sm";
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  external?: boolean;
}) {
  const cls = `${INTERACTIVE_BASE} ${TONE_CLASS[tone]} ${SIZE_CLASS[size]} ${className}`.trim();
  if (external) {
    return (
      <a href={href} className={cls} target="_blank" rel="noreferrer">
        {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
        <span>{children}</span>
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
      <span>{children}</span>
    </Link>
  );
}
