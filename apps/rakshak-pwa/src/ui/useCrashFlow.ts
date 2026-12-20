/** Crash -> 15 s cancel window -> SOS cascade state machine (shared by live sensors, judge panel, manual SOS). */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Keypair } from '../crypto/handshake';
import { CrashDetector, type DetectionResult } from '../detector/detector';
import { loadTcnClassifier } from '../detector/tcn';
import { EMBED_MODE, FAST_MODE, UNDER_AUTOMATION } from '../lib/env';
import { flushSosOutbox, runSosCascade, type SosOutcome } from '../sos/cascade';
import { getFix, type GeoFix } from '../sos/geo';
import { startSiren, stopSiren } from '../voice/siren';

export type Phase = 'idle' | 'countdown' | 'sending' | 'sent' | 'cancelled';

export interface CrashFlow {
  detector: CrashDetector;
  backend: string;
  phase: Phase;
  secondsLeft: number;
  totalSeconds: number;
  lastDetection: DetectionResult | null;
  outcome: SosOutcome | null;
  geo: GeoFix | null;
  onDetection: (d: DetectionResult) => void;
  cancel: () => void;
  manualSos: () => void;
  reset: () => void;
}

export function useCrashFlow(kp: Keypair | null, onIncident: (id: string) => void, fastMode = FAST_MODE): CrashFlow {
  const det = useRef(new CrashDetector()).current;
  const totalSeconds = fastMode ? 1 : 15;
  const [backend, setBackend] = useState(det.backend);
  const [phase, setPhase] = useState<Phase>('idle');
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [lastDetection, setLast] = useState<DetectionResult | null>(null);
  const [outcome, setOutcome] = useState<SosOutcome | null>(null);
  const [geo, setGeo] = useState<GeoFix | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sendingRef = useRef(false);
  const kpRef = useRef(kp);
  const fastRef = useRef(fastMode);
  kpRef.current = kp;
  fastRef.current = fastMode;

  useEffect(() => {
    let alive = true;
    void loadTcnClassifier().then((c) => {
      if (alive && c) {
        det.setClassifier(c);
        setBackend(c.backend);
      }
    });
    return () => {
      alive = false;
    };
  }, [det]);

  useEffect(() => {
    const onReconnect = () => {
      void flushSosOutbox(onIncident);
    };
    window.addEventListener('online', onReconnect);
    if (navigator.onLine) void flushSosOutbox(onIncident);
    return () => window.removeEventListener('online', onReconnect);
  }, [onIncident]);

  const clear = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stopSiren();
  }, []);

  const fire = useCallback(
    async (detection: DetectionResult | null, manual: boolean, cancelElapsed: boolean) => {
      if (sendingRef.current) return;
      sendingRef.current = true;
      clear();
      setPhase('sending');
      try {
        const fix = await getFix(fastRef.current ? 800 : 4000);
        setGeo(fix);
        const out = await runSosCascade({ detection, manual, geo: fix, kp: kpRef.current, cancelElapsed });
        setOutcome(out);
        setPhase('sent');
        if (out.channel === 'HTTPS_PWA') {
          if (out.response.incident_id) onIncident(out.response.incident_id);
        } else if (!UNDER_AUTOMATION && !EMBED_MODE) {
          window.location.href = out.uri;
        }
      } finally {
        sendingRef.current = false;
      }
    },
    [clear, onIncident],
  );

  const onDetection = useCallback(
    (d: DetectionResult) => {
      setLast(d);
      if (!d.isCrash || timer.current || sendingRef.current) return;
      setOutcome(null);
      setPhase('countdown');
      let left = fastRef.current ? 1 : 15;
      setSecondsLeft(left);
      startSiren();
      timer.current = setInterval(() => {
        left -= 1;
        setSecondsLeft(left);
        if (left <= 0) void fire(d, false, true);
      }, 1000);
    },
    [fire],
  );

  const cancel = useCallback(() => {
    clear();
    setPhase('cancelled');
  }, [clear]);

  const reset = useCallback(() => {
    clear();
    setOutcome(null);
    setPhase('idle');
  }, [clear]);

  const manualSos = useCallback(() => void fire(null, true, false), [fire]);

  useEffect(() => clear, [clear]);

  return {
    detector: det,
    backend,
    phase,
    secondsLeft,
    totalSeconds,
    lastDetection,
    outcome,
    geo,
    onDetection,
    cancel,
    manualSos,
    reset,
  };
}
