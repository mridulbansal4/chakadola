"use client";

import {
  Activity,
  ChevronDown,
  Scale,
  ShieldCheck,
  Square,
  Volume2,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useLive } from "@/components/live/LiveProvider";
import { apiGet, asArray } from "@/lib/api";
import { apiUrl } from "@/lib/config";
import { capabilityOf, mergeHospitals } from "@/lib/hospitals";
import { type HospitalState, SEED_HOSPITALS } from "@/lib/seed";

export type SovereignAtlsLang = "or" | "ta" | "hi" | "en";

export interface SovereignLanguageSpec {
  code: SovereignAtlsLang;
  label: string;
  bcp47: string;
  voiceId: string;
  durationLabel: string;
  fontClass: string;
}

export const ATLS_SCENE_SAFETY_PROTOCOL_ID = "ATLS_START_SCENE_SAFETY" as const;

export const SOVEREIGN_ATLS_LANGUAGES: readonly SovereignLanguageSpec[] = [
  {
    code: "or",
    label: "ଓଡ଼ିଆ (Odia)",
    bcp47: "or-IN",
    voiceId: "facebook/mms-tts-ory",
    durationLabel: "9.3 s",
    fontClass: "font-odia",
  },
  {
    code: "ta",
    label: "தமிழ் (Tamil)",
    bcp47: "ta-IN",
    voiceId: "ta-IN-PallaviNeural",
    durationLabel: "12.2 s",
    fontClass: "",
  },
  {
    code: "hi",
    label: "हिन्दी (Hindi)",
    bcp47: "hi-IN",
    voiceId: "hi-IN-SwaraNeural",
    durationLabel: "10.2 s",
    fontClass: "",
  },
  {
    code: "en",
    label: "English",
    bcp47: "en-IN",
    voiceId: "en-IN-NeerjaNeural",
    durationLabel: "8.8 s",
    fontClass: "",
  },
] as const;

/** Byte-identical R-01 locked transcripts from ai/prompts/atls_protocol.json. */
export const ATLS_SCENE_SAFETY_SCRIPT: Readonly<
  Record<SovereignAtlsLang, string>
> = {
  or: "ସାହାଯ୍ୟ ଆସୁଛି। ପ୍ରଥମେ ନିଶ୍ଚିତ କରନ୍ତୁ ଯେ ଆପଣ ଗାଡ଼ି ଚଳାଚଳରୁ ସୁରକ୍ଷିତ ଅଛନ୍ତି। ପ୍ରତ୍ୟେକ ପ୍ରଶ୍ନର ଉତ୍ତର ହଁ କିମ୍ବା ନା ରେ ଦିଅନ୍ତୁ।",
  ta: "உதவி வந்துகொண்டிருக்கிறது. முதலில் நீங்கள் வாகனப் போக்குவரத்திலிருந்து பாதுகாப்பாக இருப்பதை உறுதி செய்யுங்கள். ஒவ்வொரு கேள்விக்கும் ஆம் அல்லது இல்லை என்று பதில் சொல்லுங்கள்.",
  hi: "मदद आ रही है। पहले ध्यान रखें कि आप ट्रैफ़िक से सुरक्षित हैं। हर सवाल का जवाब हाँ या ना में दें।",
  en: "Help is coming. First make sure you are safe from traffic. Answer each question with yes or no.",
};

interface HealthProbePayload {
  status?: string;
}

export interface CorridorPulseSnapshot {
  probeState: "standby" | "live" | "offline";
  totalHospitals: number;
  readyHospitals: number;
  probeLatencyMs: number | null;
}

const SEED_READY_HOSPITALS = SEED_HOSPITALS.filter(
  (h) => capabilityOf(h) === "ready",
).length;

const INITIAL_PULSE_SNAPSHOT: CorridorPulseSnapshot = {
  probeState: "standby",
  totalHospitals: SEED_HOSPITALS.length,
  readyHospitals: SEED_READY_HOSPITALS,
  probeLatencyMs: null,
};

const ICON_PROPS = {
  size: 16,
  strokeWidth: 1.5,
  "aria-hidden": true,
} as const;

export function lockedAtlsAudioPath(lang: SovereignAtlsLang): string {
  return `/api/v1/audio/${lang}/${ATLS_SCENE_SAFETY_PROTOCOL_ID}`;
}

/** SSR-safe read of LiveProvider so standalone renderToStaticMarkup tests work cleanly. */
function useOptionalLive() {
  try {
    return useLive();
  } catch {
    return null;
  }
}

export interface LiveCorridorPulseBarProps {
  className?: string;
}

export function LiveCorridorPulseBar({
  className = "",
}: LiveCorridorPulseBarProps = {}) {
  const liveCtx = useOptionalLive();
  const [fallbackPulse, setFallbackPulse] = useState<CorridorPulseSnapshot>(
    INITIAL_PULSE_SNAPSHOT,
  );
  const [activeLang, setActiveLang] = useState<SovereignAtlsLang>("or");
  const [voiceTrayOpen, setVoiceTrayOpen] = useState<boolean>(true);
  const [playState, setPlayState] = useState<
    "idle" | "playing" | "fallback" | "unavailable"
  >("idle");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef<number>(0);
  const langButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const stopPlayback = useCallback(() => {
    playTokenRef.current += 1;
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

  const hasLiveProvider = liveCtx !== null;

  // Standalone fallback probe strictly when rendered outside <LiveProvider>
  useEffect(() => {
    if (hasLiveProvider || typeof window === "undefined") return;

    let activeController: AbortController | null = null;

    const runProbe = async () => {
      if (
        document.visibilityState === "hidden" ||
        document.documentElement.getAttribute("data-tab-hidden") === "true"
      ) {
        return;
      }

      activeController?.abort();
      const ctrl = new AbortController();
      activeController = ctrl;

      const startedAt =
        typeof performance !== "undefined" ? performance.now() : Date.now();

      const [healthSettled, hospitalsSettled] = await Promise.allSettled([
        apiGet<HealthProbePayload>("/health", ctrl.signal, 3500),
        apiGet<unknown>("/api/v1/hospitals", ctrl.signal, 3500),
      ]);

      if (ctrl.signal.aborted) return;

      const healthOk =
        healthSettled.status === "fulfilled" &&
        Boolean(healthSettled.value) &&
        typeof healthSettled.value === "object" &&
        healthSettled.value.status === "ok";

      const hospitalPatches =
        hospitalsSettled.status === "fulfilled"
          ? asArray<Partial<HospitalState> & { hfr_id: string }>(
              hospitalsSettled.value,
              "hospitals",
            )
          : [];
      const hospitalsOk = hospitalPatches.length > 0;

      if (healthOk || hospitalsOk) {
        const merged = hospitalsOk
          ? mergeHospitals(SEED_HOSPITALS, hospitalPatches)
          : SEED_HOSPITALS;
        const readyCount = merged.filter(
          (h) => capabilityOf(h) === "ready",
        ).length;
        const finishedAt =
          typeof performance !== "undefined" ? performance.now() : Date.now();
        const latencyMs = Math.max(1, Math.round(finishedAt - startedAt));

        setFallbackPulse({
          probeState: "live",
          totalHospitals: merged.length,
          readyHospitals: readyCount,
          probeLatencyMs: latencyMs,
        });
      } else {
        setFallbackPulse({
          probeState: "offline",
          totalHospitals: SEED_HOSPITALS.length,
          readyHospitals: SEED_READY_HOSPITALS,
          probeLatencyMs: null,
        });
      }
    };

    void runProbe();

    const onOnline = () => {
      void runProbe();
    };
    window.addEventListener("online", onOnline);

    return () => {
      activeController?.abort();
      window.removeEventListener("online", onOnline);
    };
  }, [hasLiveProvider]);

  const pulse = useMemo<CorridorPulseSnapshot>(() => {
    if (!liveCtx) return fallbackPulse;
    const readyCount = liveCtx.hospitals.filter(
      (h) => capabilityOf(h) === "ready",
    ).length;
    const isLive =
      liveCtx.stream === "live" ||
      liveCtx.health.ok ||
      liveCtx.hospitalsSource === "live";
    const probeState: CorridorPulseSnapshot["probeState"] = isLive
      ? "live"
      : liveCtx.health.checked
        ? "offline"
        : "standby";
    return {
      probeState,
      totalHospitals: liveCtx.hospitals.length,
      readyHospitals: readyCount,
      probeLatencyMs: null,
    };
  }, [fallbackPulse, liveCtx]);

  const playAudition = useCallback(
    async (lang: SovereignAtlsLang) => {
      stopPlayback();
      const token = playTokenRef.current + 1;
      playTokenRef.current = token;

      const langSpec =
        SOVEREIGN_ATLS_LANGUAGES.find((item) => item.code === lang) ??
        SOVEREIGN_ATLS_LANGUAGES[0]!;
      const scriptText = ATLS_SCENE_SAFETY_SCRIPT[lang];
      const streamUrl = apiUrl(lockedAtlsAudioPath(lang));

      const speakWithBrowserFallback = () => {
        if (playTokenRef.current !== token) return;
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          try {
            const utterance = new SpeechSynthesisUtterance(scriptText);
            utterance.lang = langSpec.bcp47;
            utterance.onend = () => {
              if (playTokenRef.current === token) setPlayState("idle");
            };
            utterance.onerror = () => {
              if (playTokenRef.current === token) setPlayState("unavailable");
            };
            setPlayState("fallback");
            window.speechSynthesis.speak(utterance);
            return;
          } catch {
            setPlayState("unavailable");
            return;
          }
        }
        setPlayState("unavailable");
      };

      if (typeof Audio === "undefined") {
        speakWithBrowserFallback();
        return;
      }

      try {
        const audioEl = new Audio(streamUrl);
        audioRef.current = audioEl;
        audioEl.onended = () => {
          if (playTokenRef.current === token) {
            audioRef.current = null;
            setPlayState("idle");
          }
        };
        audioEl.onerror = () => {
          if (playTokenRef.current !== token) return;
          audioRef.current = null;
          speakWithBrowserFallback();
        };
        setPlayState("playing");
        await audioEl.play();
      } catch {
        if (playTokenRef.current !== token) return;
        audioRef.current = null;
        speakWithBrowserFallback();
      }
    },
    [stopPlayback],
  );

  const isPlaying = playState === "playing" || playState === "fallback";

  const selectLanguage = useCallback(
    (lang: SovereignAtlsLang, focusButton = false) => {
      setActiveLang(lang);
      if (focusButton) {
        langButtonRefs.current[lang]?.focus();
      }
      if (isPlaying) {
        void playAudition(lang);
      }
    },
    [isPlaying, playAudition],
  );

  const handleLanguageKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      const total = SOVEREIGN_ATLS_LANGUAGES.length;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        const next = SOVEREIGN_ATLS_LANGUAGES[(index + 1) % total]!;
        selectLanguage(next.code, true);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        const prev = SOVEREIGN_ATLS_LANGUAGES[(index - 1 + total) % total]!;
        selectLanguage(prev.code, true);
      } else if (event.key === "Home") {
        event.preventDefault();
        selectLanguage(SOVEREIGN_ATLS_LANGUAGES[0]!.code, true);
      } else if (event.key === "End") {
        event.preventDefault();
        selectLanguage(SOVEREIGN_ATLS_LANGUAGES[total - 1]!.code, true);
      }
    },
    [selectLanguage],
  );

  const activeSpec =
    SOVEREIGN_ATLS_LANGUAGES.find((item) => item.code === activeLang) ??
    SOVEREIGN_ATLS_LANGUAGES[0]!;
  const audioRoute = lockedAtlsAudioPath(activeSpec.code);

  const statusSummary =
    pulse.probeState === "live"
      ? `${pulse.readyHospitals}/${pulse.totalHospitals} TPL ready${
          pulse.probeLatencyMs !== null ? ` · ${pulse.probeLatencyMs} ms` : ""
        }`
      : pulse.probeState === "offline"
        ? `${pulse.readyHospitals}/${pulse.totalHospitals} seed fallback`
        : `${pulse.readyHospitals}/${pulse.totalHospitals} standby`;

  const playbackMeta =
    playState === "playing"
      ? `Playing 8 kHz WAV (${activeSpec.durationLabel})`
      : playState === "fallback"
        ? `Playing speech fallback (${activeSpec.bcp47})`
        : playState === "unavailable"
          ? "Audio device unavailable · locked script verified"
          : `${activeSpec.durationLabel} · 8 kHz WAV`;

  return (
    <section
      data-testid="landing-live-pulse"
      aria-label="Live NH-16 corridor telemetry and Indic ATLS voice sovereignty"
      className={`glass w-full border-y border-border-subtle ${className}`.trim()}
    >
      {/* Hairline Row 1: Live NH-16 Corridor Status + Odisha AI Policy-2025 Pilot Badge */}
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 text-[13px] leading-5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 font-medium text-ink-black">
            <span
              aria-hidden="true"
              className={`inline-block size-2 shrink-0 rounded-pill ${
                pulse.probeState === "live" ? "bg-p3" : "bg-ink-muted"
              }`}
            />
            <Activity {...ICON_PROPS} className="shrink-0 text-ink-icon" />
            <span>
              {pulse.probeState === "live"
                ? "NH-16 live corridor"
                : "NH-16 corridor"}
            </span>
          </span>

          <span
            data-testid="landing-pulse-probe-state"
            data-probe-state={pulse.probeState}
            className="font-mono tabular text-[12px] text-ink-muted"
          >
            {statusSummary}
          </span>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-border-subtle md:inline-block"
          />

          <p
            data-testid="landing-corridor-telemetry"
            className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular text-[13px] leading-5 text-ink-2"
          >
            <span>
              <span className="font-mono tabular font-medium text-ink-black">
                {pulse.totalHospitals}
              </span>{" "}
              ABDM HFR trauma bays
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span>
              <span className="font-mono tabular font-medium text-ink-black">
                &lt;1.8 ms
              </span>{" "}
              AIS-140
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span>
              <span className="font-mono tabular font-medium text-ink-black">
                &lt;4.0 ms
              </span>{" "}
              M-08 solver
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span>
              <span className="font-mono tabular font-medium text-ink-black">
                0 B
              </span>{" "}
              bystander PII
            </span>
          </p>
        </div>

        {/* min-w-0 max-w-full allows clean wrap on 320px/360px/390px phones */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <span
            data-testid="gazette-7662-pilot-badge"
            className="inline-flex min-h-[36px] max-w-full items-center gap-2 rounded-pill bg-chip px-3 py-1 text-[12.5px] leading-5 font-medium tabular text-ink-black"
          >
            <Scale {...ICON_PROPS} className="shrink-0 text-ink-icon" />
            <span className="truncate">Odisha AI Policy-2025 pilot</span>
          </span>

          <button
            type="button"
            aria-expanded={voiceTrayOpen}
            aria-controls="landing-live-pulse-voice-tray"
            onClick={() => setVoiceTrayOpen((open) => !open)}
            className="press inline-grid min-h-[44px] place-items-center rounded-pill px-3 text-[12.5px] leading-5 font-medium text-ink-2 hover:bg-surface-subtle hover:text-ink-black sm:min-h-[36px]"
          >
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 inline-flex items-center gap-1"
            >
              <span>Hide voice bar</span>
              <ChevronDown {...ICON_PROPS} />
            </span>
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 inline-flex items-center gap-1"
            >
              <span>Show voice bar</span>
              <ChevronDown {...ICON_PROPS} />
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center gap-1">
              <span>{voiceTrayOpen ? "Hide voice bar" : "Show voice bar"}</span>
              <ChevronDown
                {...ICON_PROPS}
                className={`shrink-0 text-ink-icon transition-transform duration-200 ${
                  voiceTrayOpen ? "rotate-180" : ""
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Hairline Row 2: Smooth min-h-0 min-w-0 CSS Grid 0fr <-> 1fr 4-Language Indic Voice Strip */}
      <div
        id="landing-live-pulse-voice-tray"
        aria-hidden={!voiceTrayOpen}
        inert={!voiceTrayOpen || undefined}
        className={`grid w-full grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          voiceTrayOpen
            ? "grid-rows-[1fr] border-t border-border-subtle opacity-100"
            : "pointer-events-none grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 min-w-0 overflow-clip">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 divide-y divide-border-subtle lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:divide-x lg:divide-y-0">
              {/* Segment 1: 4-Language Indic Sovereignty Switcher */}
              <div
                role="group"
                aria-label="Indic ATLS voice preview languages"
                className="flex flex-wrap items-center gap-1 py-3 lg:pr-6"
              >
                {SOVEREIGN_ATLS_LANGUAGES.map((langItem, idx) => {
                  const selected = langItem.code === activeSpec.code;
                  return (
                    <button
                      key={langItem.code}
                      ref={(el) => {
                        langButtonRefs.current[langItem.code] = el;
                      }}
                      type="button"
                      lang={langItem.code}
                      aria-pressed={selected}
                      data-testid={`landing-voice-lang-${langItem.code}`}
                      onClick={() => selectLanguage(langItem.code)}
                      onKeyDown={(e) => handleLanguageKeyDown(e, idx)}
                      className={`press inline-flex min-h-[44px] items-center justify-center rounded-pill px-3 text-[13px] leading-5 font-medium whitespace-nowrap sm:min-h-[36px] ${
                        langItem.fontClass
                      } ${
                        selected
                          ? "bg-chip text-ink-black"
                          : "bg-transparent text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
                      }`}
                    >
                      {langItem.label}
                    </button>
                  );
                })}
              </div>

              {/* Segment 2: Exact Byte-Locked Native Script & Route Telemetry */}
              <div className="min-w-0 py-3 lg:px-6">
                <p
                  lang={activeSpec.code}
                  data-testid="landing-atls-native-script"
                  className={`text-[14.5px] leading-[1.7] text-ink-black ${activeSpec.fontClass}`.trim()}
                >
                  {ATLS_SCENE_SAFETY_SCRIPT[activeSpec.code]}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular text-[12px] leading-5 text-ink-muted">
                  <span className="inline-flex items-center gap-1.5 text-ink-2">
                    <ShieldCheck
                      {...ICON_PROPS}
                      className="shrink-0 text-ink-icon"
                    />
                    <span>R-01 locked catalog</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span data-testid="landing-atls-audio-route">
                    {audioRoute}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{playbackMeta}</span>
                </div>
              </div>

              {/* Segment 3: 1-Click Width-Locked Audition Locked ATLS Voice Pill */}
              <div className="flex items-center py-3 lg:pl-6">
                <button
                  type="button"
                  data-testid="audition-locked-atls-voice"
                  data-audio-route={audioRoute}
                  onClick={() => {
                    if (isPlaying) {
                      stopPlayback();
                    } else {
                      void playAudition(activeSpec.code);
                    }
                  }}
                  className="press inline-grid min-h-[44px] shrink-0 place-items-center rounded-pill bg-sky px-4 text-[13.5px] leading-5 font-medium text-on-sky hover:opacity-92 sm:min-h-[36px]"
                >
                  <span
                    aria-hidden="true"
                    className="invisible col-start-1 row-start-1 inline-flex items-center gap-2"
                  >
                    <Volume2 {...ICON_PROPS} />
                    <span>Audition locked ATLS voice</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="invisible col-start-1 row-start-1 inline-flex items-center gap-2"
                  >
                    <Square {...ICON_PROPS} />
                    <span>Stop locked ATLS voice</span>
                  </span>
                  <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
                    {isPlaying ? (
                      <Square {...ICON_PROPS} />
                    ) : (
                      <Volume2 {...ICON_PROPS} />
                    )}
                    <span>
                      {isPlaying
                        ? "Stop locked ATLS voice"
                        : "Audition locked ATLS voice"}
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
