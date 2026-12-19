import { ShieldCheck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Lang } from '../clinical/atls_offline';
import { Pill } from './primitives';
import { t } from './strings';

export function CountdownOverlay({ seconds, lang, onCancel }: { seconds: number; lang: Lang; onCancel: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  return (
    <div className="overlay" role="alertdialog" aria-modal="true" aria-labelledby="cd-title" data-testid="countdown">
      <div className="pulse" aria-hidden="true" />
      <h1 id="cd-title" className="countdown-title">
        Crash detected
      </h1>
      <div className="count" aria-live="assertive" data-testid="countdown-seconds">
        {Math.max(0, seconds)}
      </div>
      <p className="muted countdown-sub">SOS goes to 108/112 automatically unless you cancel.</p>
      <Pill ref={btn} variant="primary" className="huge countdown-cancel" lang={lang} onClick={onCancel} data-testid="cancel-sos">
        <ShieldCheck size={28} strokeWidth={1.75} /> {t('cancel', lang)}
      </Pill>
    </div>
  );
}
