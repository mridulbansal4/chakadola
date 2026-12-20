"use client";
import {
  ArrowLeft,
  BatteryFull,
  ChevronDown,
  Cpu,
  ExternalLink,
  Languages,
  MessageSquareCode,
  QrCode,
  Radio,
  RefreshCw,
  ShieldCheck,
  Signal,
  Square,
  Volume2,
  Wifi,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { KeyboardEvent } from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { PageHeading } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { LoadingState, OfflineState } from "@/components/ui/States";
import { apiUrl, PWA_URL, pwaUrl } from "@/lib/config";
import { shortHash } from "@/lib/format";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

type Theme = "day-civic" | "night-command";
type PwaStatus = "checking" | "online" | "offline";
type PwaTab = "sos" | "coach" | "rahveer";
type PwaLang = "or" | "ta" | "hi" | "en";

const TABS: Array<{ id: PwaTab; label: string }> = [
  { id: "sos", label: "Crash SOS" },
  { id: "coach", label: "ATLS coach" },
  { id: "rahveer", label: "Rah-Veer QR" },
];

const LANGS: Array<{ code: PwaLang; label: string }> = [
  { code: "or", label: "ଓଡ଼ିଆ" },
  { code: "ta", label: "தமிழ்" },
  { code: "hi", label: "हिन्दी" },
  { code: "en", label: "English" },
];

const ATLS_SAMPLE_PROMPT_ID = "ATLS_ACT_DO_NOT_REMOVE_HELMET";

const ATLS_SAMPLE_TRANSCRIPTS: Record<PwaLang, string> = {
  or: "ହେଲମେଟ୍ ଜମା ଖୋଲନ୍ତୁ ନାହିଁ। ବେକକୁ ହଲାନ୍ତୁ ନାହିଁ କି ବଙ୍କା କରନ୍ତୁ ନାହିଁ। ଆମ୍ବୁଲାନ୍ସ ଦଳ ଆସିବା ପର୍ଯ୍ୟନ୍ତ ମୁଣ୍ଡକୁ ଦେହ ସହିତ ସିଧା ସ୍ଥିର ଧରି ରଖନ୍ତୁ।",
  ta: "ஹெல்மெட்டைக் கழற்றாதீர்கள். கழுத்தை அசைக்கவோ வளைக்கவோ வேண்டாம். ஆம்புலன்ஸ் குழு வரும் வரை தலையை உடலுக்கு நேராக அசையாமல் பிடித்திருங்கள்.",
  hi: "हेलमेट बिल्कुल न उतारें। गर्दन को न हिलाएँ, न मोड़ें। एम्बुलेंस टीम आने तक सिर को शरीर की सीध में स्थिर पकड़े रखें।",
  en: "Do not remove the helmet. Do not move or bend the neck. Hold the head still, in line with the body, until the ambulance team arrives.",
};

interface FrameBootState {
  incident: string | null;
  fast: boolean;
  theme: Theme;
  tab: PwaTab;
  lang: PwaLang;
}

/** Derives strict origin for cross-frame postMessage (SEC-09 — never "*"). */
export function resolvePwaOrigin(rawUrl: string, fallbackBase = "http://localhost:3000"): string {
  try {
    const base = typeof window !== "undefined" ? window.location.origin : fallbackBase;
    return new URL(rawUrl, base).origin;
  } catch {
    return "http://localhost:3001";
  }
}

/** Validates incoming iframe messages against expected PWA origin and iframe window reference (SEC-09). */
export function isTrustedPwaMessage(
  event: { origin: string; source: unknown },
  expectedOrigin: string,
  iframeWindow: unknown,
): boolean {
  if (event.origin !== expectedOrigin) return false;
  if (iframeWindow && event.source !== iframeWindow) return false;
  return true;
}

function readDomTheme(): Theme {
  if (typeof document === "undefined") return "day-civic";
  return document.documentElement.dataset.theme === "night-command" ? "night-command" : "day-civic";
}

export function BystanderView() {
  const transcriptPanelId = useId();
  const params = useSearchParams();
  const initialIncident = params.get("incident");
  const { active } = useLive();

  const [boundIncident, setBoundIncident] = useState<string | null>(initialIncident);
  const [activeTab, setActiveTab] = useState<PwaTab>("sos");
  const [activeLang, setActiveLang] = useState<PwaLang>("or");
  const [fastDemo, setFastDemo] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [status, setStatus] = useState<PwaStatus>("checking");
  const [currentTheme, setCurrentTheme] = useState<Theme>("day-civic");
  const [frameBoot, setFrameBoot] = useState<FrameBootState>({
    incident: initialIncident,
    fast: true,
    theme: "day-civic",
    tab: "sos",
    lang: "or",
  });
  const [mounted, setMounted] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);
  const [voiceErrorNote, setVoiceErrorNote] = useState<string | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(true);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const bootedOnceRef = useRef(false);
  const probeLockRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tabBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const langBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const syncStateRef = useRef({
    tab: activeTab,
    lang: activeLang,
    fast: fastDemo,
    incident: boundIncident,
  });
  syncStateRef.current = {
    tab: activeTab,
    lang: activeLang,
    fast: fastDemo,
    incident: boundIncident,
  };

  const pwaOrigin = useMemo(() => resolvePwaOrigin(PWA_URL), []);

  const postPwaSync = useCallback(
    (overrides?: Partial<{ tab: PwaTab; lang: PwaLang; theme: Theme; fast: boolean; incident: string | null }>) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      const cur = syncStateRef.current;
      const theme = overrides?.theme ?? readDomTheme();
      const tab = overrides?.tab ?? cur.tab;
      const lang = overrides?.lang ?? cur.lang;
      const fast = overrides?.fast ?? cur.fast;
      const incident = overrides?.incident !== undefined ? overrides.incident : cur.incident;

      win.postMessage({ type: "chakadola:theme", theme }, pwaOrigin);
      win.postMessage(
        {
          type: "chakadola:navigate",
          tab,
          lang,
          theme,
          fast,
          incident,
          incident_id: incident,
        },
        pwaOrigin,
      );
      win.postMessage(
        {
          type: "chakadola:config",
          fast,
          incident,
          incident_id: incident,
          tab,
          lang,
          theme,
        },
        pwaOrigin,
      );
    },
    [pwaOrigin],
  );

  const probePwa = useCallback(async () => {
    if (probeLockRef.current) return;
    probeLockRef.current = true;
    setStatus("checking");
    try {
      await fetch(PWA_URL, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(3500) });
      setStatus("online");
    } catch {
      setStatus("offline");
    } finally {
      probeLockRef.current = false;
    }
  }, []);

  useEffect(() => {
    const domTheme = readDomTheme();
    setCurrentTheme(domTheme);
    if (!bootedOnceRef.current) {
      bootedOnceRef.current = true;
      setFrameBoot({
        incident: initialIncident,
        fast: true,
        theme: domTheme,
        tab: "sos",
        lang: "or",
      });
      setMounted(true);
    }
    void probePwa();
  }, [initialIncident, probePwa]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!isTrustedPwaMessage(e, pwaOrigin, iframeRef.current?.contentWindow)) return;
      const data = e.data as { type?: string } | null;
      if (data?.type === "chakadola:pwa-ready") {
        setStatus("online");
        postPwaSync();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [postPwaSync, pwaOrigin]);

  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = () => {
      const theme = readDomTheme();
      setCurrentTheme(theme);
      iframeRef.current?.contentWindow?.postMessage({ type: "chakadola:theme", theme }, pwaOrigin);
    };
    const obs = new MutationObserver(syncTheme);
    obs.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, [pwaOrigin]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const playLangPrompt = useCallback((lang: PwaLang) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const wavUrl = apiUrl(`/api/v1/audio/${lang}/${ATLS_SAMPLE_PROMPT_ID}`);
    const audio = new Audio(wavUrl);
    audioRef.current = audio;
    setPlayingVoice(true);
    setVoiceErrorNote(null);
    setTranscriptOpen(true);
    audio.onended = () => {
      setPlayingVoice(false);
      audioRef.current = null;
    };
    audio.onerror = () => {
      setPlayingVoice(false);
      setVoiceErrorNote(`Audio bank offline at :8080 — showing verified ${lang} catalog script`);
      audioRef.current = null;
    };
    void audio.play().catch(() => {
      setPlayingVoice(false);
      setVoiceErrorNote(`Playback blocked or offline — showing verified ${lang} catalog script`);
      audioRef.current = null;
    });
  }, []);

  const toggleVoiceAudition = useCallback(() => {
    if (playingVoice && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingVoice(false);
      return;
    }
    playLangPrompt(activeLang);
  }, [activeLang, playLangPrompt, playingVoice]);

  /**
   * Switching tab, language, fast countdown, or incident binding never mutates `frameBoot`
   * (zero iframe reloads — preserving Night Command theme, active SOS countdown, and Ed25519 keys).
   */
  const selectTab = useCallback(
    (nextTab: PwaTab) => {
      setActiveTab(nextTab);
      postPwaSync({ tab: nextTab });
    },
    [postPwaSync],
  );

  const selectLang = useCallback(
    (nextLang: PwaLang) => {
      setActiveLang(nextLang);
      setVoiceErrorNote(null);
      if (playingVoice) {
        playLangPrompt(nextLang);
      }
      postPwaSync({ lang: nextLang });
    },
    [playLangPrompt, playingVoice, postPwaSync],
  );

  const toggleFastCountdown = () => {
    const nextFast = !fastDemo;
    setFastDemo(nextFast);
    postPwaSync({ fast: nextFast });
    iframeRef.current?.contentWindow?.postMessage(
      { type: "chakadola:fast", fast: nextFast },
      pwaOrigin,
    );
  };

  const bindLiveIncident = (incidentId: string) => {
    setBoundIncident(incidentId);
    postPwaSync({ incident: incidentId });
    iframeRef.current?.contentWindow?.postMessage(
      { type: "chakadola:incident", incident: incidentId, incident_id: incidentId },
      pwaOrigin,
    );
  };

  const reloadPhone = () => {
    setFrameBoot({
      incident: boundIncident,
      fast: fastDemo,
      theme: currentTheme,
      tab: activeTab,
      lang: activeLang,
    });
    setReloadKey((k) => k + 1);
    void probePwa();
  };

  const handleTabGroupKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = TABS[nextIdx]!;
      selectTab(target.id);
      tabBtnRefs.current[nextIdx]?.focus();
    }
  };

  const handleLangGroupKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = LANGS.findIndex((l) => l.code === activeLang);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (idx + 1) % LANGS.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (idx - 1 + LANGS.length) % LANGS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = LANGS.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = LANGS[nextIdx]!;
      selectLang(target.code);
      langBtnRefs.current[nextIdx]?.focus();
    }
  };

  const embedSrc = useMemo(
    () =>
      pwaUrl({
        embed: true,
        incident: frameBoot.incident,
        fast: frameBoot.fast,
        theme: frameBoot.theme,
        tab: frameBoot.tab,
        lang: frameBoot.lang,
      }),
    [frameBoot],
  );

  const standaloneHref = useMemo(
    () =>
      pwaUrl({
        incident: boundIncident,
        fast: fastDemo,
        theme: currentTheme,
        tab: activeTab,
        lang: activeLang,
      }),
    [boundIncident, fastDemo, currentTheme, activeTab, activeLang],
  );

  const auditHref = boundIncident ? `/audit?incident=${encodeURIComponent(boundIncident)}` : "/audit";
  const liveTop = active[0] ?? null;
  const canSyncLive = Boolean(liveTop && liveTop.incident_id !== boundIncident);

  const capabilities = [
    {
      icon: <Cpu size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />,
      title: "<12 MB precache & 22.6 KB 1D-TCN gate",
      body: "Executes offline in Workbox and rejects South-Asian potholes (0/47 STRIDE false crashes) with a 15s cancel window.",
    },
    {
      icon: <Languages size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />,
      title: "Odia, Tamil, Hindi & English ATLS",
      body: "Plays <18 ms verified Tier-1 64-WAV prompts paired with 64×64 px bloody-hand buttons and zero free-form LLM advice.",
    },
    {
      icon: <MessageSquareCode size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />,
      title: "CHK1 2G GSM sms:112 fallback",
      body: "Cascades automatically from HTTPS to 160-byte CRC-16 GSM SMS and BLE beacons during rural 4G blackouts.",
    },
    {
      icon: <QrCode size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />,
      title: "Ed25519 Zero-PII Rah-Veer QR",
      body: "Mints a per-incident keypair co-signed by the 108 EMT, logging only SHA-256(pk_B) to eDAR for ₹25,000 DBT.",
    },
  ];

  const voiceHeaderLabel = voiceErrorNote ?? `Tier-1 WAV (${activeLang}) · ${ATLS_SAMPLE_PROMPT_ID}`;

  return (
    <div className="mx-auto grid w-full max-w-[1180px] grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
      {/* Left 7 columns: editorial heading, 2x2 hairline capability matrix, F-16 Kavach-Tag spec, and controls */}
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
        <PageHeading
          title="Rakshak bystander stage"
          lede="Zero-install offline PWA for ₹8,000 highway phones: crash gate, deterministic Indic ATLS, and Zero-PII Rah-Veer QR"
        >
          <span className="inline-flex items-center gap-2 font-mono text-xs text-ink-2">
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${
                status === "online" ? "bg-p3" : status === "offline" ? "bg-p1" : "bg-ink-muted"
              }`}
            />
            <span>{status === "online" ? "PWA live on :3001" : status === "offline" ? "PWA offline" : "Connecting"}</span>
          </span>
        </PageHeading>

        {/* Architectural 2x2 hairline capability grid + F-16 ₹690 Kavach-Tag hardware row */}
        <div className="border-y border-hairline">
          <div className="grid sm:grid-cols-2">
            {capabilities.map((cap, idx) => {
              const rightBorder = idx % 2 === 0 ? "sm:border-r sm:border-hairline sm:pr-7" : "sm:pl-7";
              const bottomBorder = idx < 2 ? "border-b border-hairline" : "border-b border-hairline sm:border-b-0";
              return (
                <div
                  key={cap.title}
                  className={`flex flex-col gap-1.5 py-4 last:border-b-0 ${rightBorder} ${bottomBorder}`.trim()}
                >
                  <div className="flex items-center gap-2.5">
                    {cap.icon}
                    <h2 className="text-[15px] font-medium leading-snug text-ink">{cap.title}</h2>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-2">{cap.body}</p>
                </div>
              );
            })}
          </div>

          {/* F-16 ₹690 Kavach-Tag companion edge hardware spec row */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-hairline py-3.5 text-xs">
            <div className="flex min-w-0 items-center gap-2 text-ink-2">
              <Radio size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />
              <span className="min-w-0 break-words">
                <strong className="font-medium text-ink">F-16 · ₹690 Kavach-Tag</strong> companion beacon:{" "}
                <span className="font-mono text-ink-muted">
                  ESP32-C3 + LSM6DS3 6-axis IMU + A7670C LTE/2G + SX1262 865 MHz LoRa
                </span>
              </span>
            </div>
            <Link
              href="/vision#kavach"
              className="corridor-link inline-flex min-h-[44px] shrink-0 items-center font-medium transition-colors duration-150 hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:min-h-7"
            >
              Hardware schematic →
            </Link>
          </div>
        </div>

        {/* Clean deep-link, 4-language ATLS voice audition & hardware stage controls */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="radiogroup"
              aria-label="Rakshak PWA screen deep-link"
              onKeyDown={handleTabGroupKeyDown}
              className="inline-flex flex-wrap items-center gap-0.5 rounded-pill bg-chip p-1"
            >
              {TABS.map((t, idx) => {
                const selected = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    ref={(el) => {
                      tabBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectTab(t.id)}
                    className={`press inline-flex min-h-[44px] cursor-pointer items-center rounded-pill px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0 ${
                      selected ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink-black"
                    }`}
                  >
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              role="radiogroup"
              aria-label="Rakshak PWA language deep-link"
              onKeyDown={handleLangGroupKeyDown}
              className="inline-flex flex-wrap items-center gap-0.5 rounded-pill bg-chip p-1"
            >
              {LANGS.map((l, idx) => {
                const selected = activeLang === l.code;
                return (
                  <button
                    key={l.code}
                    ref={(el) => {
                      langBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectLang(l.code)}
                    className={`press inline-flex min-h-[44px] cursor-pointer items-center rounded-pill px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0 ${
                      selected ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink-black"
                    }`}
                  >
                    <span className={l.code === "or" ? "font-odia" : undefined}>{l.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-pressed={fastDemo}
              onClick={toggleFastCountdown}
              data-testid="toggle-fast-demo"
              className={`press inline-grid min-h-[44px] cursor-pointer items-center justify-items-center rounded-pill border px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-10 sm:min-h-0 ${
                fastDemo
                  ? "border-transparent bg-sky text-on-sky hover:brightness-[0.97]"
                  : "border-hairline bg-surface text-ink hover:bg-surface-subtle hover:text-ink-black"
              }`}
            >
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                <Zap {...ICON} />
                Standard 15s countdown
              </span>
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                <Zap {...ICON} />
                Fast 1s countdown: on
              </span>
              <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
                <Zap {...ICON} className={fastDemo ? undefined : "text-ink-icon"} />
                {fastDemo ? "Fast 1s countdown: on" : "Standard 15s countdown"}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={playingVoice}
              onClick={toggleVoiceAudition}
              data-testid="test-atls-voice"
              className={`press inline-grid min-h-[44px] cursor-pointer items-center justify-items-center rounded-pill border px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-10 sm:min-h-0 ${
                playingVoice
                  ? "border-transparent bg-action text-on-action"
                  : "border-hairline bg-surface text-ink hover:bg-chip hover:text-ink-black"
              }`}
            >
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                <Volume2 {...ICON} />
                Test 4-language ATLS voice
              </span>
              <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                <Square {...ICON} />
                Stop ATLS voice
              </span>
              <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
                {playingVoice ? <Square {...ICON} /> : <Volume2 {...ICON} className="text-ink-icon" />}
                {playingVoice ? "Stop ATLS voice" : "Test 4-language ATLS voice"}
              </span>
            </button>

            <Pill
              onClick={reloadPhone}
              icon={<RefreshCw {...ICON} className="text-ink-icon" />}
              data-testid="reload-phone"
              className="min-h-[44px] sm:min-h-0"
            >
              Reload phone
            </Pill>

            <PillLink
              href={standaloneHref}
              external
              icon={<ExternalLink {...ICON} className="text-ink-icon" />}
              className="min-h-[44px] sm:min-h-0"
            >
              Open standalone :3001
            </PillLink>

            <PillLink
              href={auditHref}
              icon={<ShieldCheck {...ICON} className="text-ink-icon" />}
              className="min-h-[44px] sm:min-h-0"
            >
              Rah-Veer audit
            </PillLink>

            <PillLink
              href="/console"
              icon={<ArrowLeft {...ICON} className="text-ink-icon" />}
              className="min-h-[44px] sm:min-h-0"
            >
              Live mesh
            </PillLink>

            {canSyncLive && liveTop ? (
              <Pill
                tone="primary"
                onClick={() => bindLiveIncident(liveTop.incident_id)}
                data-testid="sync-live-incident"
                className="min-h-[44px] sm:min-h-0"
              >
                Bind incident {shortHash(liveTop.incident_id, 6, 4)}
              </Pill>
            ) : null}
          </div>

          {/* Default-open locked C-spine ATLS script (font-odia on Odia) with smooth grid-template-rows compression */}
          <div className="border-l-2 border-hairline pl-3.5 text-xs">
            <button
              type="button"
              aria-expanded={transcriptOpen}
              aria-controls={transcriptPanelId}
              onClick={() => setTranscriptOpen((v) => !v)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-left font-mono text-ink-muted transition-colors duration-150 hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:min-h-7"
            >
              <span>{voiceHeaderLabel} · 0% free-form LLM advice (R-01)</span>
              <ChevronDown
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className={`shrink-0 text-ink-icon transition-transform duration-200 ease-out motion-reduce:transition-none ${
                  transcriptOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            <div
              id={transcriptPanelId}
              data-open={transcriptOpen}
              inert={!transcriptOpen}
              style={{
                transition: transcriptOpen
                  ? "grid-template-rows 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, visibility 0ms linear 0ms"
                  : "grid-template-rows 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, visibility 0ms linear 260ms",
              }}
              className={`grid motion-reduce:!transition-none ${
                transcriptOpen ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="min-h-0 min-w-0 overflow-clip">
                <p
                  lang={activeLang}
                  className={`mt-1 text-sm text-ink ${activeLang === "or" ? "font-odia" : ""}`.trim()}
                >
                  {ATLS_SAMPLE_TRANSCRIPTS[activeLang]}
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-ink-muted">
            Session:{" "}
            <span className="font-mono tabular text-ink-2">
              {boundIncident ? shortHash(boundIncident, 8, 4) : "local standalone"}
            </span>{" "}
            · postMessage locked to <code className="font-mono">{pwaOrigin}</code>
          </p>
        </div>
      </div>

      {/* Right 5 columns: min-w-0 prevents 394px phone chassis from stretching mobile <lg grid beyond 375px */}
      <section
        aria-label="Rakshak live smartphone hardware stage"
        className="flex min-w-0 w-full flex-col items-center justify-center lg:col-span-5"
      >
        <div className="phone-chassis-wrap min-w-0 w-full max-w-full">
          <div className="phone-chassis" style={{ height: "min(740px, calc(100dvh - 150px))" }}>
            <span className="phone-hw-btn mute" aria-hidden="true" />
            <span className="phone-hw-btn vol-up" aria-hidden="true" />
            <span className="phone-hw-btn vol-dn" aria-hidden="true" />
            <span className="phone-hw-btn power" aria-hidden="true" />

            <div className="phone-glass !overflow-clip">
              <div aria-hidden="true" className="phone-status-bar">
                <span className="font-mono text-xs font-semibold tabular">10:08</span>
                <span className="phone-island">
                  <span className="phone-speaker" />
                  <span className="phone-camera">
                    <span className="phone-camera-lens" />
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-ink-icon">
                  <Signal size={14} strokeWidth={1.5} />
                  <Wifi size={14} strokeWidth={1.5} />
                  <BatteryFull size={16} strokeWidth={1.5} />
                </span>
              </div>

              <div className="relative min-h-0 flex-1 overflow-clip bg-canvas">
                {status === "offline" ? (
                  <div className="flex h-full flex-col justify-center gap-4 p-5">
                    <OfflineState
                      what="Rakshak mobile PWA"
                      detail="The bystander mobile app did not answer"
                      expectedAt={PWA_URL}
                    />
                    <Pill tone="primary" onClick={reloadPhone} icon={<RefreshCw {...ICON} />} className="w-full">
                      Retry connection
                    </Pill>
                  </div>
                ) : !mounted ? (
                  <div className="flex h-full items-center justify-center p-5">
                    <LoadingState label="Opening phone screen" />
                  </div>
                ) : (
                  <iframe
                    key={`pwa-${reloadKey}`}
                    ref={iframeRef}
                    src={embedSrc}
                    onLoad={() => {
                      postPwaSync();
                    }}
                    title="Chakadola Rakshak mobile screen"
                    allow="microphone; geolocation"
                    data-testid="bystander-phone-iframe"
                    className="h-full w-full border-0 bg-canvas"
                  />
                )}
              </div>

              <div aria-hidden="true" className="phone-home-zone">
                <span className="phone-home-pill" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
