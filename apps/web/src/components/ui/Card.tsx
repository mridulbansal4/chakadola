import type { HTMLAttributes, ReactNode } from "react";

export type CardVariant = "default" | "subtle" | "panel";

const VARIANTS: Record<CardVariant, string> = {
  default: "bezel-card rounded-card p-6",
  subtle: "rounded-card bg-surface-subtle p-5",
  panel: "bezel-card rounded-panel p-7",
};

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: "section" | "article" | "div" | "aside";
  variant?: CardVariant;
}

function CardRoot({ className = "", children, as: As = "section", variant = "default", ...rest }: CardProps) {
  return (
    <As className={`overflow-clip ${VARIANTS[variant]} ${className}`.trim()} {...rest}>
      {children}
    </As>
  );
}

function CardHeader({ className = "", children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`mb-4 flex flex-wrap items-start justify-between gap-3 ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
}

function CardHeading({
  className = "",
  children,
  as: As = "h2",
  ...rest
}: HTMLAttributes<HTMLHeadingElement> & { as?: "h2" | "h3" | "h4" }) {
  return (
    <As
      className={`min-w-0 text-[17px] leading-[24px] font-[540] tracking-[-0.01em] text-ink ${className}`.trim()}
      {...rest}
    >
      {children}
    </As>
  );
}

function CardDescription({ className = "", children, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={`mt-1 text-[13.5px] leading-relaxed text-ink-2 ${className}`.trim()} {...rest}>
      {children}
    </p>
  );
}

function CardContent({ className = "", children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`min-w-0 ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
}

function CardFooter({ className = "", children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4 ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * Gemini Pro 24px tonal surface with HeroUI v3 compound slots (`Card.Header`, `Card.Title`,
 * `Card.Description`, `Card.Content`, `Card.Footer`). Never nest a Card inside a Card — use Divider or
 * tonal `bg-chip` / `bg-surface-subtle` strips instead.
 */
export const Card = Object.assign(CardRoot, {
  Header: CardHeader,
  Title: CardHeading,
  Description: CardDescription,
  Content: CardContent,
  Footer: CardFooter,
});

export function CardTitle({
  children,
  aside,
  subtitle,
  id,
  className = "",
}: {
  children: ReactNode;
  aside?: ReactNode;
  subtitle?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={`mb-4 flex flex-wrap items-start justify-between gap-3 ${className}`.trim()}>
      <div className="min-w-0">
        <h2 id={id} className="text-[17px] leading-[24px] font-[540] tracking-[-0.01em] text-ink">
          {children}
        </h2>
        {subtitle ? <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{subtitle}</p> : null}
      </div>
      {aside ? <div className="flex shrink-0 flex-wrap items-center gap-2">{aside}</div> : null}
    </div>
  );
}

export function PageHeading({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-2xl">
        <h1 className="heading-gemini text-[30px] leading-[1.18] text-ink sm:text-[32px]">
          {title}
        </h1>
        {lede ? <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{lede}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2.5">{children}</div> : null}
    </header>
  );
}

export function Divider({ className = "" }: { className?: string }) {
  return <hr className={`my-4 border-0 border-t border-hairline ${className}`.trim()} />;
}
