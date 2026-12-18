import type { HTMLAttributes, ReactNode } from "react";

/** 14px hairline bento surface. Never nest a Card inside a Card — use Divider/sub-sections instead. */
export function Card({ className = "", children, as: As = "section", ...rest }: HTMLAttributes<HTMLElement> & {
  as?: "section" | "article" | "div" | "aside";
}) {
  return (
    <As className={`rounded-card border border-hairline bg-surface p-4 ${className}`} {...rest}>
      {children}
    </As>
  );
}

export function CardTitle({ children, aside, id }: { children: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <h2 id={id} className="text-[18px] font-semibold leading-snug tracking-[-0.01em] text-ink">
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function PageHeading({ title, lede, children }: { title: string; lede?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
      <div className="max-w-3xl">
        <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.025em] text-ink lg:text-[48px]">{title}</h1>
        {lede ? <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{lede}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}

export function Divider() {
  return <hr className="my-3 border-0 border-t border-hairline" />;
}
