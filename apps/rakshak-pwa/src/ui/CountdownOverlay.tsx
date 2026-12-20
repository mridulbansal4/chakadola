import { Mic, ShieldCheck, Siren, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import type { Lang } from '../clinical/atls_offline';
import { CANCEL_WINDOW_S } from '../lib/env';
import { isCancelUtterance } from '../voice/lexicon';
import { listen, speechRecognitionAvailable } from '../voice/speech';
import { Badge, Button } from './primitives';
import { t } from './strings';

export function CountdownOverlay({
  seconds,
  totalSeconds = CANCEL_WINDOW_S,
  lang,
  onCancel,
}: {
  seconds: number;
  totalSeconds?: number;
  lang: Lang;
  onCancel: () => void;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const clamped = Math.max(0, seconds);
  const scale = Math.min(1, Math.max(0, clamped / Math.max(1, totalSeconds)));
  const voiceAvailable = speechRecognitionAvailable();

  // Announce ONLY discrete milestones (initial, 10s, 5s) so TalkBack/VoiceOver never floods at 1Hz
  // and never interrupts reading the primary "I am safe — cancel SOS" button.
  const milestoneAnnouncement = useMemo(() => {
    if (clamped === totalSeconds) {
      return `${t('crashDetected', lang)}. ${clamped} seconds until SOS. ${t('cancel', lang)}.`;
    }
    if (clamped === 10 || clamped === 5) {
      return `${clamped} seconds remaining.`;
    }
    return '';
  }, [clamped, lang, totalSeconds]);

  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Tab') {
        // Focus trap inside modal alertdialog
        e.preventDefault();
        btn.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  useEffect(() => {
    if (!voiceAvailable) return;
    return listen(lang, (_slot, transcript) => {
      if (isCancelUtterance(transcript)) {
        onCancel();
      }
    });
  }, [lang, onCancel, voiceAvailable]);

  return (
    <div
      className="overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cd-title"
      aria-describedby="cd-desc"
      data-testid="countdown"
    >
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {milestoneAnnouncement}
      </div>

      <div className="overlay-inner">
        <div className="countdown-badges">
          <Badge variant="critical">
            <span className="status-dot" aria-hidden="true" />
            <span lang={lang}>{t('sosArmed', lang)}</span>
          </Badge>
          <span className="countdown-siren-tag mono" lang={lang}>
            <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{t('sirenActive', lang)}</span>
          </span>
        </div>

        <div className="pulse-stage" aria-hidden="true">
          <div className="pulse" />
          <div className="pulse-core">
            <Siren size={18} strokeWidth={1.5} aria-hidden="true" />
          </div>
        </div>

        <h2 id="cd-title" className="countdown-title" lang={lang}>
          {t('crashDetected', lang)}
        </h2>

        <div className="count" aria-live="off" data-testid="countdown-seconds">
          {clamped}
        </div>

        <div className="countdown-bar-track" aria-hidden="true">
          <div className="countdown-bar-fill" style={{ transform: `scaleX(${scale})` }} />
        </div>

        <p id="cd-desc" className="muted countdown-sub" lang={lang}>
          {t('countdownSub', lang)}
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
          icon={<ShieldCheck size={18} strokeWidth={1.5} aria-hidden="true" />}
        >
          {t('cancel', lang)}
        </Button>

        {voiceAvailable && (
          <p className="note countdown-voice-hint" lang={lang}>
            <Mic size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{t('voiceCancelHint', lang)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
