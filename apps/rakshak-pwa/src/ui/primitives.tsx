import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { tapFeedback } from '../voice/siren';

export type ButtonVariant = 'primary' | 'action' | 'secondary' | 'danger' | 'ghost' | 'default' | 'sky' | 'critical';
export type ButtonSize = 'md' | 'field' | 'huge' | 'icon';

const NILACHAKRA_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

const WORDMARK_GLYPHS = [
  { x: 0, d: 'M74.2 30.2C69.2 9.8 57.2-1.8 40.4-1.8 16.4-1.8 0 18.2 0 50S16.4 101.8 40.4 101.8c16.8 0 28.8-11.6 33.8-32L57.2 66.2C53.9 79.8 47.8 86.8 40.1 86.8 26.2 86.8 17.2 72.8 17.2 50S26.2 13.2 40.1 13.2c7.7 0 13.8 7 17.1 20.6Z' },
  { x: 88, d: 'M0 0h16.8v42.2h40.4V0H74v100H57.2V56.8H16.8V100H0Z' },
  { x: 172, d: 'M32.5 0h17L82 100H64.75L57.7 75.5H24.3L17.25 100H0ZM40 21L28.34 61.5h25.32L42 21Z' },
  { x: 264, d: 'M0 0h16.8v45.5L53.8 0h20L36.2 44.8 76 100H55.6L24.8 56.2l-8 9.6V100H0Z' },
  { x: 345.5, d: 'M32.5 0h17L82 100H64.75L57.7 75.5H24.3L17.25 100H0ZM40 21L28.34 61.5h25.32L42 21Z' },
  { x: 438.5, d: 'M0 0h33.5C60.5 0 78 18.8 78 50s-17.5 50-44.5 50H0Zm16.8 14.6v70.8h15.7C50.2 85.4 60.8 72.4 60.8 50S50.2 14.6 32.5 14.6Z' },
  { x: 527.5, d: 'M43-1.8C68.8-1.8 86 18.2 86 50s-17.2 51.8-43 51.8S0 81.8 0 50 17.2-1.8 43-1.8Zm0 15C27.8 13.2 17.4 27.2 17.4 50S27.8 86.8 43 86.8 68.6 72.8 68.6 50 58.2 13.2 43 13.2Z' },
  { x: 626, d: 'M0 0h16.8v85.2H56V100H0Z' },
  { x: 686.5, d: 'M32.5 0h17L82 100H64.75L57.7 75.5H24.3L17.25 100H0ZM40 21L28.34 61.5h25.32L42 21Z' },
] as const;

function resolveVariantClass(variant: ButtonVariant): string {
  switch (variant) {
    case 'primary':
    case 'sky':
      return 'sky';
    case 'action':
      return 'action-solid';
    case 'danger':
    case 'critical':
      return 'critical';
    case 'ghost':
      return 'ghost';
    case 'secondary':
    case 'default':
    default:
      return 'secondary';
  }
}

function resolveSizeClass(size: ButtonSize): string {
  if (size === 'md') return '';
  return size;
}

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  haptic?: boolean;
  busy?: boolean;
  busyLabel?: ReactNode;
  reserveLabels?: ReactNode[];
  icon?: ReactNode;
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  haptic = false,
  busy = false,
  busyLabel,
  reserveLabels,
  icon,
  disabled,
  ...rest
}: ButtonProps) {
  const [pressed, setPressed] = useState(false);
  const isDisabled = Boolean(disabled || busy);
  const vClass = resolveVariantClass(variant);
  const sClass = resolveSizeClass(size);
  const activeContent = busy && busyLabel !== undefined ? busyLabel : children;
  const lockedLabels = reserveLabels ?? (busyLabel !== undefined ? [children, busyLabel] : null);

  return (
    <button
      type="button"
      {...rest}
      disabled={isDisabled}
      aria-busy={busy || undefined}
      className={`pill ${vClass} ${sClass} ${pressed ? 'pressed' : ''} ${className}`.trim().replace(/\s+/g, ' ')}
      onPointerDown={(e) => {
        if (isDisabled) return;
        setPressed(true);
        if (haptic) tapFeedback();
        rest.onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        setPressed(false);
        rest.onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        setPressed(false);
        rest.onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        setPressed(false);
        rest.onPointerCancel?.(e);
      }}
    >
      {icon}
      {lockedLabels ? (
        <span className="pill-label-lock">
          {lockedLabels.map((lbl, idx) => (
            <span key={idx} className="pill-label-ghost" aria-hidden="true">
              {lbl}
            </span>
          ))}
          <span className="pill-label-live">{activeContent}</span>
        </span>
      ) : (
        activeContent
      )}
    </button>
  );
}

export const Pill = Button;

export interface PillLinkProps extends ComponentProps<'a'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  haptic?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}

export function PillLink({
  variant = 'secondary',
  size = 'md',
  className = '',
  haptic = false,
  icon,
  children,
  ...rest
}: PillLinkProps) {
  const [pressed, setPressed] = useState(false);
  const vClass = resolveVariantClass(variant);
  const sClass = resolveSizeClass(size);
  return (
    <a
      {...rest}
      className={`pill ${vClass} ${sClass} ${pressed ? 'pressed' : ''} ${className}`.trim().replace(/\s+/g, ' ')}
      onPointerDown={(e) => {
        setPressed(true);
        if (haptic) tapFeedback();
        rest.onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        setPressed(false);
        rest.onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        setPressed(false);
        rest.onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        setPressed(false);
        rest.onPointerCancel?.(e);
      }}
    >
      {icon}
      {children}
    </a>
  );
}

export type BadgeVariant = 'neutral' | 'online' | 'offline' | 'critical' | 'sealed' | 'sky';

export function Badge({
  variant = 'neutral',
  icon,
  children,
  className = '',
  testId,
  role,
}: {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  testId?: string;
  role?: ComponentProps<'span'>['role'];
}) {
  return (
    <span
      role={role}
      data-testid={testId}
      className={`badge ${variant === 'neutral' ? '' : variant} ${className}`.trim().replace(/\s+/g, ' ')}
    >
      {icon}
      {children}
    </span>
  );
}

/** Sacred-Tech Chakadola Sovereign Emblem for Rakshak Offline PWA. */
export function EyeMark({ size = 40, live = false }: { size?: number; live?: boolean }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pfx = `rk-mark-${rawId}`;
  const cx = 64;
  const cy = 55;

  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true" className="eyemark" style={{ flexShrink: 0, overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${pfx}-ti`} x1="14%" y1="10%" x2="86%" y2="90%">
          <stop offset="0%" style={{ stopColor: 'var(--logo-bezel-hi)' }} />
          <stop offset="48%" style={{ stopColor: 'var(--logo-bezel-mid)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--logo-bezel-lo)' }} />
        </linearGradient>
        <linearGradient id={`${pfx}-verm`} x1="18%" y1="12%" x2="84%" y2="88%">
          <stop offset="0%" style={{ stopColor: 'var(--logo-vermilion-hi)' }} />
          <stop offset="45%" style={{ stopColor: 'var(--logo-vermilion-mid)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--logo-vermilion-lo)' }} />
        </linearGradient>
        <linearGradient id={`${pfx}-gold`} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" style={{ stopColor: 'var(--logo-gold-hi)' }} />
          <stop offset="50%" style={{ stopColor: 'var(--logo-gold-mid)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--logo-gold-lo)' }} />
        </linearGradient>
        <radialGradient id={`${pfx}-sclera`} cx="42%" cy="36%" r="65%">
          <stop offset="0%" style={{ stopColor: 'var(--logo-sclera-hi)' }} />
          <stop offset="72%" style={{ stopColor: 'var(--logo-sclera-mid)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--logo-sclera-lo)' }} />
        </radialGradient>
        <radialGradient id={`${pfx}-pupil`} cx="38%" cy="34%" r="68%">
          <stop offset="0%" style={{ stopColor: 'var(--logo-pupil-hi)' }} />
          <stop offset="52%" style={{ stopColor: 'var(--logo-pupil-mid)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--logo-pupil-lo)' }} />
        </radialGradient>
        <linearGradient id={`${pfx}-ped`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" style={{ stopColor: 'var(--logo-pedestal-hi)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--logo-pedestal-lo)' }} />
        </linearGradient>
      </defs>

      {live && <circle cx={cx} cy={cy} r={49.5} style={{ fill: 'none', stroke: 'var(--brand-vermilion)', strokeWidth: 3.8 }} />}
      <circle cx={cx} cy={cy} r={44} fill={`url(#${pfx}-ti)`} />
      <circle cx={cx} cy={cy} r={38.8} fill={`url(#${pfx}-verm)`} />
      {NILACHAKRA_ANGLES.map((deg) => {
        const cardinal = deg % 90 === 0;
        const w = cardinal ? 2.6 : 1.8;
        const h = cardinal ? 5.2 : 4.2;
        return (
          <rect
            key={deg}
            x={cx - w / 2}
            y={cy - 43.8}
            width={w}
            height={h}
            rx={w / 2}
            fill={`url(#${pfx}-gold)`}
            transform={`rotate(${deg} ${cx} ${cy})`}
          />
        );
      })}
      <path d={`M ${cx} ${cy - 47.2} L ${cx + 2.5} ${cy - 44} L ${cx} ${cy - 40.8} L ${cx - 2.5} ${cy - 44} Z`} fill={`url(#${pfx}-gold)`} />
      <circle cx={cx} cy={cy} r={33} fill={`url(#${pfx}-sclera)`} style={{ stroke: 'var(--logo-sclera-rim)', strokeWidth: 1.5 }} />
      <circle cx={cx} cy={cy} r={20.4} fill={`url(#${pfx}-pupil)`} />
      <path
        d="M 50.2 45.4 A 16.8 16.8 0 0 1 73.6 41.2"
        strokeLinecap="round"
        style={{ fill: 'none', stroke: 'var(--logo-sapphire-glint)', strokeWidth: 2.2 }}
      />
      <path d="M 61.65 48 H 66.35 V 52.65 H 71 V 57.35 H 66.35 V 62 H 61.65 V 57.35 H 57 V 52.65 H 61.65 Z" style={{ fill: 'var(--logo-aperture)' }} />
      <circle cx={73.4} cy={45.6} r={2.8} fill={`url(#${pfx}-gold)`} />
      <path d="M29.4 89.2 A 48.8 48.8 0 0 0 60.5 103.5 L 60.5 116.2 L 29.4 97.6 Z" fill={`url(#${pfx}-ped)`} />
      <path d="M98.6 89.2 A 48.8 48.8 0 0 1 67.5 103.5 L 67.5 116.2 L 98.6 97.6 Z" fill={`url(#${pfx}-ped)`} />
      <path d="M64 103 L65.8 106.8 L64 117 L62.2 106.8 Z" fill={`url(#${pfx}-gold)`} />
    </svg>
  );
}

export function WordmarkMark({ height = 15 }: { height?: number }) {
  const width = Math.round((768.5 / 104) * height);
  return (
    <svg width={width} height={height} viewBox="0 -2 768.5 104" aria-hidden="true" style={{ display: 'block' }}>
      {WORDMARK_GLYPHS.map((g) => (
        <path key={g.x} transform={`translate(${g.x},0)`} d={g.d} fillRule="evenodd" style={{ fill: 'var(--ink-primary)' }} />
      ))}
      <circle cx={570.5} cy={50} r={8.2} style={{ fill: 'var(--brand-vermilion)' }} />
    </svg>
  );
}

export type CardTone = 'default' | 'warn' | 'sealed' | 'subtle' | 'showcase';

interface CardRootProps {
  title?: ReactNode;
  icon?: ReactNode;
  aside?: ReactNode;
  tone?: CardTone;
  children: ReactNode;
  className?: string;
  testId?: string;
}

function CardHeader({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <header className={`card-header ${className}`.trim()}>{children}</header>;
}

function CardTitle({ icon, children, className = '' }: { icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <h2 className={`card-title ${className}`.trim()}>
      {icon}
      <span>{children}</span>
    </h2>
  );
}

function CardDescription({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`card-desc muted ${className}`.trim()}>{children}</p>;
}

function CardBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card-body ${className}`.trim()}>{children}</div>;
}

function CardFooter({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <footer className={`card-footer ${className}`.trim()}>{children}</footer>;
}

function CardRoot({ title, icon, aside, tone = 'default', children, className = '', testId }: CardRootProps) {
  const toneClass = tone === 'default' ? '' : tone;
  return (
    <section className={`card enter ${toneClass} ${className}`.trim().replace(/\s+/g, ' ')} data-testid={testId}>
      {title && (
        <CardHeader>
          <CardTitle icon={icon}>{title}</CardTitle>
          {aside}
        </CardHeader>
      )}
      {children}
    </section>
  );
}

export const Card = Object.assign(CardRoot, {
  Header: CardHeader,
  Title: CardTitle,
  Description: CardDescription,
  Body: CardBody,
  Footer: CardFooter,
});
