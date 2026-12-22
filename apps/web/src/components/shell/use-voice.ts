"use client";
import { useCallback, useEffect, useRef, useState } from "react";

interface RecognitionErrorEvent {
  error?: string;
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
}
type RecognitionCtor = new () => RecognitionLike;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function resolveRecognitionLang(): string {
  if (typeof navigator === "undefined") return "en-IN";
  const pref = (document.documentElement.lang || navigator.language || "en-IN").toLowerCase();
  if (pref.startsWith("or")) return "or-IN";
  if (pref.startsWith("ta")) return "ta-IN";
  if (pref.startsWith("hi")) return "hi-IN";
  return "en-IN";
}

/** Web Speech API wrapper. `supported` stays false (mic hidden) where the API is absent. */
export function useVoice(onText: (t: string) => void, onError?: (message: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<RecognitionLike | null>(null);

  useEffect(() => {
    setSupported(getCtor() !== null);
    return () => {
      rec.current?.stop();
    };
  }, []);

  const toggle = useCallback(() => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const Ctor = getCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = resolveRecognitionLang();
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const t = e.results[0]?.[0]?.transcript;
      if (t) onText(t);
    };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      const code = e?.error ?? "unavailable";
      if (code !== "aborted") {
        onError?.(
          code === "not-allowed" || code === "service-not-allowed"
            ? "Microphone permission denied - type a command or press ⌘K"
            : `Voice dictation unavailable (${code}) - type a command instead`,
        );
      }
    };
    rec.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
      onError?.("Voice dictation could not start in this browser");
    }
  }, [listening, onText, onError]);

  return { supported, listening, toggle };
}
