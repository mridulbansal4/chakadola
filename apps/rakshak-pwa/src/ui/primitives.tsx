import { useState, type ComponentProps, type ReactNode } from 'react';
import { tapFeedback } from '../voice/siren';

type Variant = 'default' | 'primary' | 'sky' | 'critical';

export function Pill({
  variant = 'default',
  className = '',
  children,
  haptic = false,
  ...rest
}: ComponentProps<'button'> & { variant?: Variant; haptic?: boolean; children: ReactNode }) {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      type="button"
      {...rest}
      className={`pill ${variant === 'default' ? '' : variant} ${pressed ? 'pressed' : ''} ${className}`}
      onPointerDown={(e) => {
        setPressed(true);
        if (haptic) tapFeedback();
        rest.onPointerDown?.(e);
      }}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
    >
      {children}
    </button>
  );
}

/** Geometric concentric "Chakadola" eye. `live` shows the vermilion outer pulse ring (active crash). */
export function EyeMark({ size = 36, live = false }: { size?: number; live?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {live && <circle cx="50" cy="50" r="46" style={{ fill: 'none', stroke: 'var(--brand-vermilion)', strokeWidth: 6 }} />}
      <circle cx="50" cy="50" r="36" style={{ fill: 'var(--bg-canvas-warm)', stroke: 'var(--ink-primary)', strokeWidth: 4 }} />
      <circle cx="50" cy="50" r="21" style={{ fill: 'none', stroke: 'var(--ink-primary)', strokeWidth: 7 }} />
      <circle cx="50" cy="50" r="9" style={{ fill: 'var(--ink-primary)' }} />
    </svg>
  );
}

export function Card({ title, icon, children, className = '', testId }: { title?: ReactNode; icon?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <section className={`card enter ${className}`} data-testid={testId}>
      {title && (
        <h2>
          {icon}
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}
