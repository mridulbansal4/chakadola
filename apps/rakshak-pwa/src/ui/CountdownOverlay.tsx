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
      <h1 id="cd-title" style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: 34, textAlign: 'center' }}>
        Crash detected
      </h1>
      <div className="count" aria-live="assertive" data-testid="countdown-seconds">
        {Math.max(0, seconds)}
      </div>
      <p className="muted" style={{ textAlign: 'center', margin: 0 }}>
        SOS goes to 108/112 automatically unless you cancel.
      </p>
      <Pill ref={btn} variant="primary" className="huge" lang={lang} onClick={onCancel} data-testid="cancel-sos" style={{ width: '100%', maxWidth: 440 }}>
        <ShieldCheck size={32} strokeWidth={1.75} /> {t('cancel', lang)}
      </Pill>
    </div>
  );
}
