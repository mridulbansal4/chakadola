"use client";

import { Play, ShieldCheck, Square, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardTitle } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import {
  ATLS_AUDITION_PROMPTS,
  ATLS_VOICE_LANGS,
  type AtlsVoiceLang,
  atlsAudioUrl,
} from "./vision-types";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const BCP47_BY_LANG: Record<AtlsVoiceLang, string> = {
  or: "or-IN",
  ta: "ta-IN",
  hi: "hi-IN",
  en: "en-IN",
};

export function AtlsVoiceAuditionStrip() {
  const [activeLang, setActiveLang] = useState<AtlsVoiceLang>("or");
  const [promptId, setPromptId] = useState<string>(ATLS_AUDITION_PROMPTS[0]!.id);
  const [playState, setPlayState] = useState<"idle" | "playing" | "fallback" | "error">("idle");

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlayState("idle");
  }, []);

  useEffect(() => () => stopPlayback(), [stopPlayback]);

  const activePrompt =
    ATLS_AUDITION_PROMPTS.find((p) => p.id === promptId) ?? ATLS_AUDITION_PROMPTS[0]!;

  const playAudition = useCallback(
    async (lang: AtlsVoiceLang, pid: string) => {
      stopPlayback();
      const promptObj = ATLS_AUDITION_PROMPTS.find((p) => p.id === pid) ?? ATLS_AUDITION_PROMPTS[0]!;
      const url = atlsAudioUrl(lang, promptObj.id);

      const fallbackSpeak = () => {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(promptObj.text[lang]);
          u.lang = BCP47_BY_LANG[lang];
          u.onend = () => setPlayState("idle");
          u.onerror = () => setPlayState("error");
          setPlayState("fallback");
          window.speechSynthesis.speak(u);
        } else {
          setPlayState("error");
        }
      };

      if (typeof Audio === "undefined") {
        fallbackSpeak();
        return;
      }

      try {
        const el = new Audio(url);
        audioRef.current = el;
        el.onended = () => setPlayState("idle");
        el.onerror = () => {
          audioRef.current = null;
          fallbackSpeak();
        };
        setPlayState("playing");
        await el.play();
      } catch {
        audioRef.current = null;
        fallbackSpeak();
      }
    },
    [stopPlayback],
  );

  const isPlaying = playState === "playing" || playState === "fallback";

  return (
    <Card className="mt-6" data-testid="atls-voice-audition">
      <CardTitle
        subtitle="Pre-verified 8 kHz WAV prompt bank streamed from /api/v1/audio/{lang}/{protocol_id} (<18 ms cached edge parity)"
        aside={
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
            <span className="inline-block size-1.5 rounded-pill bg-sealed" aria-hidden="true" />
            <ShieldCheck {...ICON} className="text-ink-icon" />
            <span>R-01 locked catalog · 0% LLM text</span>
          </span>
        }
      >
        Tier-1 offline 4-language ATLS voice bank audition
      </CardTitle>

      {/* Controls Row: 4 Languages + 4 Locked Prompts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="ATLS voice languages">
          {ATLS_VOICE_LANGS.map((l) => {
            const selected = activeLang === l.code;
            return (
              <Pill
                key={l.code}
                size="sm"
                tone={selected ? "primary" : "chip"}
                aria-pressed={selected}
                icon={<Volume2 {...ICON} className={selected ? "text-on-action" : "text-ink-icon"} />}
                onClick={() => {
                  setActiveLang(l.code);
                  void playAudition(l.code, activePrompt.id);
                }}
              >
                {l.label}
              </Pill>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Locked ATLS protocol nodes">
          {ATLS_AUDITION_PROMPTS.map((p) => {
            const selected = activePrompt.id === p.id;
            return (
              <Pill
                key={p.id}
                size="sm"
                tone={selected ? "secondary" : "ghost"}
                aria-pressed={selected}
                onClick={() => {
                  setPromptId(p.id);
                  if (isPlaying) void playAudition(activeLang, p.id);
                }}
              >
                {p.shortLabel}
              </Pill>
            );
          })}
        </div>
      </div>

      {/* Hairline Transcript Preview + Width-Locked Play/Stop Action (zero nested bordered boxes) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular text-ink-muted">
            <span className="text-ink-2">{activePrompt.id}</span>
            <span aria-hidden="true">·</span>
            <span>
              {playState === "playing"
                ? "Playing Tier-1 8 kHz WAV…"
                : playState === "fallback"
                  ? "Playing browser TTS fallback…"
                  : playState === "error"
                    ? "Audio output unavailable — displaying locked catalog text"
                    : `GET /api/v1/audio/${activeLang}/${activePrompt.id}`}
            </span>
          </div>
          <p lang={activeLang} className="mt-2 text-[15px] leading-relaxed text-ink">
            {activePrompt.text[activeLang]}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isPlaying) stopPlayback();
            else void playAudition(activeLang, activePrompt.id);
          }}
          className="press inline-grid h-10 shrink-0 cursor-pointer place-items-center rounded-pill border border-transparent bg-sky px-4 text-sm font-medium text-on-sky hover:brightness-[0.97]"
        >
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <Play {...ICON} />
            Play WAV
          </span>
          <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
            <Square {...ICON} />
            Stop WAV
          </span>
          <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
            {isPlaying ? <Square {...ICON} /> : <Play {...ICON} />}
            {isPlaying ? "Stop WAV" : "Play WAV"}
          </span>
        </button>
      </div>
    </Card>
  );
}
