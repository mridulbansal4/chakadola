import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type PillTone = "primary" | "sky" | "ghost" | "critical";

const TONES: Record<PillTone, string> = {
  primary: "bg-action text-on-action border-transparent",
  sky: "bg-sky text-on-sky border-transparent",
  ghost: "bg-surface text-ink border-hairline hover:bg-surface-subtle",
  critical: "bg-surface text-p1 border-p1",
};

const BASE =
  "press inline-flex items-center justify-center gap-2 rounded-pill border h-11 px-5 text-sm font-medium " +
  "leading-none whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none";

export function pillClass(tone: PillTone = "ghost", extra = ""): string {
  return `${BASE} ${TONES[tone]} ${extra}`.trim();
}

interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: PillTone;
  icon?: ReactNode;
}

export function Pill({ tone = "ghost", icon, className = "", children, type = "button", ...rest }: PillProps) {
  return (
    <button type={type} className={pillClass(tone, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function PillLink({ href, tone = "ghost", icon, children, className = "", external = false }: {
  href: string;
  tone?: PillTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  external?: boolean;
}) {
  if (external) {
    return (
      <a href={href} className={pillClass(tone, className)} target="_blank" rel="noreferrer">
        {icon}
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={pillClass(tone, className)}>
      {icon}
      {children}
    </Link>
  );
}
