"use client";
import {
  ArrowLeft,
  BatteryFull,
  Cpu,
  ExternalLink,
  Languages,
  MessageSquareCode,
  QrCode,
  RefreshCw,
  Signal,
  Square,
  Volume2,
  Wifi,
  Zap,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  { code: "en", label: "EN" },
];

const ATLS_SAMPLE_PROMPT_ID = "ATLS_ACT_DO_NOT_REMOVE_HELMET";

const ATLS_SAMPLE_TRANSCRIPTS: Record<PwaLang, string> = {
  or: "ହେଲମେଟ୍ ଜମା ଖୋଲନ୍ତୁ ନାହିଁ। ବେକକୁ ହଲାନ୍ତୁ ନାହିଁ କି ବଙ୍କା କରନ୍ତୁ ନାହିଁ। ଆମ୍ବୁଲାନ୍ସ ଦଳ ଆସିବା ପର୍ଯ୍ୟନ୍ତ ମୁଣ୍ଡକୁ ଦେହ ସହିତ ସିଧା ସ୍ଥିର ଧରି ରଖନ୍ତୁ।",
  ta: "ஹெல்மெட்டைக் கழற்றாதீர்கள். கழுத்தை அசைக்கவோ வளைக்கவோ வேண்டாம். ஆம்புலன்ஸ் குழு வரும் வரை தலையை உடலுக்கு நேராக அசையாமல் பிடித்திருங்கள்.",
  hi: "हेलमेट बिल्कुल न उतारें। गर्दन को न हिलाएँ, न मोड़ें। एम्बुलेंस टीम आने तक सिर को शरीर की सीध में स्थिर पकड़े रखें।",
  en: "Do not remove the helmet. Do not move or bend the neck. Hold the head still, in line with the body, until the ambulance team arrives.",
};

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
  const params = useSearchParams();
  const initialIncident = params.get("incident");
  const { active } = useLive();

  const [boundIncident, setBoundIncident] = useState<string | null>(initialIncident);
  const [activeTab, setActiveTab] = useState<PwaTab>("sos");
  const [activeLang, setActiveLang] = useState<PwaLang>("or");
  const [fastDemo, setFastDemo] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [status, setStatus] = useState<PwaStatus>("checking");
  const [initialTheme, setInitialTheme] = useState<Theme>("day-civic");
  const [mounted, setMounted] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const probeLockRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const pwaOrigin = useMemo(() => resolvePwaOrigin(PWA_URL), []);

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
    setInitialTheme(readDomTheme());
    setMounted(true);
    void probePwa();
  }, [probePwa]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!isTrustedPwaMessage(e, pwaOrigin, iframeRef.current?.contentWindow)) return;
      const data = e.data as { type?: string } | null;
      if (data?.type === "chakadola:pwa-ready") setStatus("online");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [pwaOrigin]);

  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = () => {
      const theme = readDomTheme();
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

  const toggleVoiceAudition = useCallback(() => {
    if (playingVoice && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingVoice(false);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const wavUrl = apiUrl(`/api/v1/audio/${activeLang}/${ATLS_SAMPLE_PROMPT_ID}`);
    const audio = new Audio(wavUrl);
    audioRef.current = audio;
    setPlayingVoice(true);
    setVoiceNote(`Tier-1 WAV (${activeLang}) · ${ATLS_SAMPLE_PROMPT_ID}`);
    audio.onended = () => {
      setPlayingVoice(false);
      audioRef.current = null;
    };
    audio.onerror = () => {
      setPlayingVoice(false);
      setVoiceNote(`Audio bank offline at :8080 — showing verified ${activeLang} catalog text`);
      audioRef.current = null;
    };
    void audio.play().catch(() => {
      setPlayingVoice(false);
      setVoiceNote(`Playback blocked or offline — showing verified ${activeLang} catalog text`);
      audioRef.current = null;
    });
  }, [activeLang, playingVoice]);

  const embedSrc = useMemo(
    () =>
      pwaUrl({
        embed: true,
        incident: boundIncident,
        fast: fastDemo,
        theme: initialTheme,
        tab: activeTab,
        lang: activeLang,
      }),
    [boundIncident, fastDemo, initialTheme, activeTab, activeLang],
  );

  const standaloneHref = useMemo(
    () => pwaUrl({ incident: boundIncident, fast: fastDemo, tab: activeTab, lang: activeLang }),
    [boundIncident, fastDemo, activeTab, activeLang],
  );

  const liveTop = active[0] ?? null;
  const canSyncLive = Boolean(liveTop && liveTop.incident_id !== boundIncident);

  const reloadPhone = () => {
    setReloadKey((k) => k + 1);
    void probePwa();
  };

  const capabilities = [
    {
      icon: <Cpu size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />,
      title: "<12 MB precache & 22.6 KB 1D-TCN gate",
      body: "Executes offline in Workbox and rejects South-Asian potholes (0/47 STRIDE false crashes) with a 15s cancel window.",
    },
    {
      icon: <Languages size={18} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />,
      title: "Odia, Tamil, Hindi & English ATLS",
      body: "Plays <18 ms verified Tier-1 prompts paired with 64×64 px bloody-hand buttons and zero free-form LLM advice.",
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

  const voiceOpen = Boolean(voiceNote);

  return (
    <div className="mx-auto grid w-full max-w-[1180px] items-center gap-10 lg:grid-cols-12 lg:gap-12">
      {/* Left 7 columns: clean editorial heading, architectural 2x2 hairline capability matrix, and deep-link controls */}
      <div className="flex min-w-0 flex-col gap-7 lg:col-span-7">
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

        {/* Architectural 2x2 hairline capability grid (zero rainbow icon boxes, zero nested rounded cards) */}
        <div className="grid border-y border-hairline sm:grid-cols-2">
          {capabilities.map((cap, idx) => {
            const rightBorder = idx % 2 === 0 ? "sm:border-r sm:border-hairline sm:pr-7" : "sm:pl-7";
            const bottomBorder = idx < 2 ? "border-b border-hairline" : "border-b border-hairline sm:border-b-0";
            return (
              <div
                key={cap.title}
                className={`flex flex-col gap-2 py-5 last:border-b-0 ${rightBorder} ${bottomBorder}`.trim()}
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

        {/* Clean deep-link, 4-language ATLS voice audition & hardware stage controls */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="radiogroup"
              aria-label="Rakshak PWA screen deep-link"
              className="inline-flex flex-wrap items-center gap-0.5 rounded-pill bg-chip p-1"
            >
              {TABS.map((t) => {
                const selected = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setActiveTab(t.id)}
                    className={`press inline-flex h-8 cursor-pointer items-center rounded-pill px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${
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
              className="inline-flex flex-wrap items-center gap-0.5 rounded-pill bg-chip p-1"
            >
              {LANGS.map((l) => {
                const selected = activeLang === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setActiveLang(l.code)}
                    className={`press inline-flex h-8 cursor-pointer items-center rounded-pill px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${
                      selected ? "bg-surface text-ink shadow-xs" : "text-ink-2 hover:text-ink-black"
                    }`}
                  >
                    <span>{l.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-pressed={fastDemo}
              onClick={() => setFastDemo((v) => !v)}
              data-testid="toggle-fast-demo"
              className={`press inline-grid h-10 cursor-pointer items-center justify-items-center rounded-pill border px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${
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
              className={`press inline-grid h-10 cursor-pointer items-center justify-items-center rounded-pill border px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${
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

            <Pill onClick={reloadPhone} icon={<RefreshCw {...ICON} className="text-ink-icon" />} data-testid="reload-phone">
              Reload phone
            </Pill>

            <PillLink href={standaloneHref} external icon={<ExternalLink {...ICON} className="text-ink-icon" />}>
              Open standalone :3001
            </PillLink>

            <PillLink href="/console" icon={<ArrowLeft {...ICON} className="text-ink-icon" />}>
              Live mesh
            </PillLink>

            {canSyncLive && liveTop ? (
              <Pill
                tone="primary"
                onClick={() => setBoundIncident(liveTop.incident_id)}
                data-testid="sync-live-incident"
              >
                Bind incident {shortHash(liveTop.incident_id, 6, 4)}
              </Pill>
            ) : null}
          </div>

          {/* Smooth grid-template-rows compression/extension for verified ATLS catalog script */}
          <div
            data-open={voiceOpen}
            inert={!voiceOpen}
            style={{
              transition: voiceOpen
                ? "grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, visibility 0ms linear 0ms"
                : "grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, visibility 0ms linear 280ms",
            }}
            className={`grid motion-reduce:!transition-none ${
              voiceOpen ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="min-h-0 overflow-clip">
              <div className="border-l-2 border-hairline pl-3.5 py-0.5 text-xs">
                <p className="font-mono text-ink-muted">
                  {voiceNote ?? `Tier-1 WAV (${activeLang})`} · 0% free-form LLM advice (R-01)
                </p>
                <p lang={activeLang} className="mt-1 text-sm text-ink">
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

      {/* Right 5 columns: centered matte-obsidian smartphone chassis with generous breathing room */}
      <section aria-label="Rakshak live smartphone hardware stage" className="flex flex-col items-center justify-center lg:col-span-5">
        <div className="phone-chassis-wrap w-full">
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
                    key={`${embedSrc}-${reloadKey}`}
                    ref={iframeRef}
                    src={embedSrc}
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
