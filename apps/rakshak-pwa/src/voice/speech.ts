/** Web Speech Recognition wrapper for hands-free YES/NO (browser support varies; Chrome Android is best). */
import type { Lang } from '../clinical/atls_offline';
import { classifyUtterance, type Slot } from './lexicon';

export const BCP47: Record<Lang, string> = { or: 'or-IN', ta: 'ta-IN', hi: 'hi-IN', en: 'en-IN' };

interface RecResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
  resultIndex: number;
}
interface Rec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
type RecCtor = new () => Rec;

const FATAL_SPEECH_ERRORS = new Set([
  'not-allowed',
  'service-not-allowed',
  'audio-capture',
  'language-not-supported',
  'network',
  'aborted',
]);

function ctor(): RecCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechRecognitionAvailable = (): boolean => typeof window !== 'undefined' && ctor() !== null;

/** Starts continuous listening; returns a stop function. Halts cleanly on offline/permission errors (no 0ms spin-loop). */
export function listen(
  lang: Lang,
  onSlot: (s: Slot, transcript: string) => void,
  onError?: (e: string) => void,
  getCurrentNode?: () => string | undefined,
): () => void {
  const C = ctor();
  if (!C) {
    onError?.('SpeechRecognition unavailable in this browser');
    return () => undefined;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    onError?.('offline — cloud ASR paused; tap buttons');
    return () => undefined;
  }
  let active = true;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  const rec = new C();
  rec.lang = BCP47[lang];
  rec.continuous = true;
  rec.interimResults = false;
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r?.isFinal) {
        const t = r[0]?.transcript ?? '';
        onSlot(classifyUtterance(t, getCurrentNode?.()), t);
      }
    }
  };
  rec.onerror = (e) => {
    if (FATAL_SPEECH_ERRORS.has(e.error) || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      active = false;
    }
    onError?.(e.error);
  };
  rec.onend = () => {
    if (!active || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    restartTimer = setTimeout(() => {
      if (!active) return;
      try {
        rec.start();
      } catch {
        active = false;
      }
    }, 250);
  };
  try {
    rec.start();
  } catch (err) {
    active = false;
    onError?.((err as Error).message);
  }
  return () => {
    active = false;
    if (restartTimer) clearTimeout(restartTimer);
    try {
      rec.stop();
    } catch {
      /* already stopped */
    }
  };
}
