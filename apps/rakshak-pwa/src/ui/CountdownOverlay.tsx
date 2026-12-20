import { ShieldCheck, Siren } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Lang } from '../clinical/atls_offline';
import { Badge, Button } from './primitives';
import { t } from './strings';

export function CountdownOverlay({ seconds, lang, onCancel }: { seconds: number; lang: Lang; onCancel: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cd-title"
      aria-describedby="cd-desc"
      data-testid="countdown"
    >
      <div className="overlay-inner">
        <Badge variant="critical" icon={<Siren size={14} strokeWidth={1.75} aria-hidden="true" />}>
          Automatic SOS armed
        </Badge>
        <div className="pulse-stage" aria-hidden="true">
          <div className="pulse" />
          <div className="pulse-core">
            <Siren size={32} strokeWidth={1.75} aria-hidden="true" />
          </div>
        </div>
        <h2 id="cd-title" className="countdown-title">
          Crash impact detected
        </h2>
        <div className="count" aria-live="assertive" data-testid="countdown-seconds">
          {Math.max(0, seconds)}
        </div>
        <p id="cd-desc" className="muted countdown-sub">
          108 ambulance and 112 control receive GPS kinematics automatically when timer hits zero.
        </p>
        <Button
          ref={btn}
          variant="primary"
          size="huge"
          className="countdown-cancel"
          lang={lang}
          haptic
          onClick={onCancel}
          data-testid="cancel-sos"
          icon={<ShieldCheck size={26} strokeWidth={1.75} aria-hidden="true" />}
        >
          {t('cancel', lang)}
        </Button>
      </div>
    </div>
  );
}
