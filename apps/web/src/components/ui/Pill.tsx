import { Loader2 } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type PillTone = "primary" | "sky" | "chip" | "secondary" | "ghost" | "critical" | "link";
export type PillSize = "sm" | "md" | "lg";

const TONES: Record<PillTone, string> = {
  sky: "bg-sky text-on-sky border-transparent hover:brightness-[0.97]",
  primary: "bg-action text-on-action border-transparent hover:opacity-92",
  chip: "bg-chip text-ink border-transparent hover:bg-surface-subtle hover:text-ink-black",
  secondary: "bg-chip text-ink border-transparent hover:bg-surface-subtle hover:text-ink-black",
  ghost: "bg-surface text-ink border-hairline hover:bg-chip hover:text-ink-black",
  critical: "bg-tint-p1 text-p1 border-p1/30 hover:border-p1/60",
  link: "bg-transparent text-link border-transparent hover:bg-surface-subtle",
};

const SIZES: Record<PillSize, string> = {
  sm: "h-9 px-3.5 text-[13px] leading-5",
  md: "h-10 px-4.5 text-[14px] leading-5",
  lg: "h-12 px-6 text-[15px] leading-5",
};

const BASE =
  "press rounded-pill border font-medium whitespace-nowrap select-none " +
  "cursor-pointer disabled:cursor-default aria-disabled:cursor-default " +
  "disabled:opacity-50 aria-disabled:opacity-50 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)]";

export function pillClass(tone: PillTone = "ghost", extra = "", size: PillSize = "md"): string {
  return `${BASE} inline-flex items-center justify-center gap-2 ${SIZES[size]} ${TONES[tone]} ${extra}`.trim();
}

export interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: PillTone;
  size?: PillSize;
  icon?: ReactNode;
  busy?: boolean;
  busyLabel?: string;
}

export function Pill({
  tone = "ghost",
  size = "md",
  icon,
  busy,
  busyLabel,
  disabled,
  className = "",
  children,
  type = "button",
  ...rest
}: PillProps) {
  const isDisabled = Boolean(disabled || busy);

  if (busy !== undefined || busyLabel !== undefined) {
    return (
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={busy || undefined}
        className={`${BASE} inline-grid place-items-center ${SIZES[size]} ${TONES[tone]} ${className}`.trim()}
        {...rest}
      >
        <span
          className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 ${busy ? "invisible" : ""}`}
          aria-hidden={busy ? "true" : undefined}
        >
          {icon}
          {children}
        </span>
        <span
          className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 ${busy ? "" : "invisible"}`}
          aria-hidden={busy ? undefined : "true"}
        >
          <Loader2 size={16} strokeWidth={1.5} aria-hidden="true" className={busy ? "spin shrink-0" : "shrink-0"} />
          {busyLabel ?? children}
        </span>
      </button>
    );
  }

  return (
    <button type={type} disabled={isDisabled} className={pillClass(tone, className, size)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function PillLink({
  href,
  tone = "ghost",
  size = "md",
  icon,
  children,
  className = "",
  external = false,
}: {
  href: string;
  tone?: PillTone;
  size?: PillSize;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  external?: boolean;
}) {
  if (external) {
    return (
      <a href={href} className={pillClass(tone, className, size)} target="_blank" rel="noreferrer">
        {icon}
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={pillClass(tone, className, size)}>
      {icon}
      {children}
    </Link>
  );
}

export const PillButton = Pill;
