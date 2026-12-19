"use client";
import {
  ArrowLeft,
  BatteryFull,
  ExternalLink,
  HeartPulse,
  RefreshCw,
  ShieldCheck,
  Signal,
  Siren,
  Wifi,
  Zap,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLive } from "@/components/live/LiveProvider";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle, Divider, PageHeading } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { LoadingState, OfflineState } from "@/components/ui/States";
import { PWA_URL, pwaUrl } from "@/lib/config";
import { shortHash } from "@/lib/format";

const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true } as const;
type Theme = "day-civic" | "night-command";
type PwaStatus = "checking" | "online" | "offline";

function readDomTheme(): Theme {
  if (typeof document === "undefined") return "day-civic";
  return document.documentElement.dataset.theme === "night-command" ? "night-command" : "day-civic";
}

export function BystanderView() {
  const params = useSearchParams();
  const initialIncident = params.get("incident");
  const { active } = useLive();

  const [boundIncident, setBoundIncident] = useState<string | null>(initialIncident);
  const [fastDemo, setFastDemo] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [status, setStatus] = useState<PwaStatus>("checking");
  const [initialTheme, setInitialTheme] = useState<Theme>("day-civic");
  const [mounted, setMounted] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const probePwa = useCallback(async () => {
    setStatus("checking");
    try {
      await fetch(PWA_URL, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(3500) });
      setStatus("online");
    } catch {
      setStatus("offline");
    }
  }, []);

  useEffect(() => {
    setInitialTheme(readDomTheme());
    setMounted(true);
    void probePwa();
  }, [probePwa]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string } | null;
      if (data?.type === "chakadola:pwa-ready") setStatus("online");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = () => {
      const theme = readDomTheme();
      iframeRef.current?.contentWindow?.postMessage({ type: "chakadola:theme", theme }, "*");
    };
    const obs = new MutationObserver(syncTheme);
    obs.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  const embedSrc = useMemo(
    () => pwaUrl({ embed: true, incident: boundIncident, fast: fastDemo, theme: initialTheme, tab: "sos" }),
    [boundIncident, fastDemo, initialTheme],
  );
  const standaloneHref = useMemo(
    () => pwaUrl({ incident: boundIncident, fast: fastDemo }),
    [boundIncident, fastDemo],
  );

  const liveTop = active[0] ?? null;
  const canSyncLive = Boolean(liveTop && liveTop.incident_id !== boundIncident);

  const reloadPhone = () => {
    setReloadKey((k) => k + 1);
    void probePwa();
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Bystander mobile"
        lede="Interactive phone-screen preview of the Rakshak offline PWA: simulate a crash, follow deterministic ATLS first-aid prompts, and mint an anonymous Rs. 25,000 Rah-Veer QR."
      >
        <PillLink href="/" icon={<ArrowLeft {...ICON} />}>
          Back to Live mesh
        </PillLink>
      </PageHeading>

      <div className="grid items-start gap-6 xl:grid-cols-[412px_minmax(0,1fr)]">
        {/* Realistic matte-black smartphone hardware stage (370x792 inner glass, 19.5:9 ratio) */}
        <section aria-label="Bystander phone screen" className="phone-chassis-wrap">
          <div className="phone-chassis">
            <span className="phone-hw-btn mute" aria-hidden="true" />
            <span className="phone-hw-btn vol-up" aria-hidden="true" />
            <span className="phone-hw-btn vol-dn" aria-hidden="true" />
            <span className="phone-hw-btn power" aria-hidden="true" />

            <div className="phone-glass">
              <div aria-hidden="true" className="phone-status-bar">
                <span className="font-mono text-xs font-semibold tabular">10:08</span>
                <span className="phone-island">
                  <span className="phone-speaker" />
                  <span className="phone-camera">
                    <span className="phone-camera-lens" />
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Signal size={13} strokeWidth={2.2} />
                  <Wifi size={13} strokeWidth={2.2} />
                  <BatteryFull size={16} strokeWidth={2} />
                </span>
              </div>

              <div className="relative min-h-0 flex-1 bg-canvas">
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
        </section>

        {/* Controls + guided 3-step bystander walkthrough */}
        <div className="flex min-w-0 flex-col gap-4">
          <Card aria-labelledby="phone-controls-title">
            <CardTitle
              id="phone-controls-title"
              aside={
                <Badge tone={status === "online" ? "ready" : status === "offline" ? "critical" : "neutral"}>
                  {status === "online" ? "Phone screen live" : status === "offline" ? "PWA offline" : "Connecting"}
                </Badge>
              }
            >
              Phone controls
            </CardTitle>
            <p className="text-sm text-ink-2">
              Every tap inside the phone talks directly to the live CHAKADOLA gateway and updates the Live mesh, ER desk,
              and Audit explorer in real time.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Pill
                tone={fastDemo ? "sky" : "ghost"}
                aria-pressed={fastDemo}
                onClick={() => setFastDemo((v) => !v)}
                icon={<Zap {...ICON} />}
                data-testid="toggle-fast-demo"
              >
                {fastDemo ? "Fast 1s countdown: on" : "Standard 15s countdown"}
              </Pill>
              <Pill onClick={reloadPhone} icon={<RefreshCw {...ICON} />} data-testid="reload-phone">
                Reload phone
              </Pill>
              <PillLink href={standaloneHref} external icon={<ExternalLink {...ICON} />}>
                Open full screen
              </PillLink>
            </div>
            <Divider />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2">
              <span>
                Active incident:{" "}
                <span className="font-mono text-ink">
                  {boundIncident ? shortHash(boundIncident, 8, 4) : "Local phone session"}
                </span>
              </span>
              {canSyncLive && liveTop ? (
                <Pill
                  tone="primary"
                  onClick={() => setBoundIncident(liveTop.incident_id)}
                  data-testid="sync-live-incident"
                >
                  Load live incident {shortHash(liveTop.incident_id, 6, 4)}
                </Pill>
              ) : null}
            </div>
          </Card>

          <Card aria-labelledby="bystander-flow-title">
            <CardTitle id="bystander-flow-title">How to walk through the bystander flow</CardTitle>
            <ol className="mt-2 space-y-4 text-sm text-ink-2">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-pill border border-hairline bg-surface-subtle text-p1">
                  <Siren size={14} strokeWidth={2} aria-hidden />
                </span>
                <div>
                  <p className="font-medium text-ink">1. Crash SOS — test Simulate crash</p>
                  <p className="mt-0.5">
                    Tap <strong>Simulate pothole</strong> to confirm false alarms are ignored, then tap{" "}
                    <strong>Simulate crash</strong> to watch the crash detector trigger the countdown and dispatch an
                    incident to the Live mesh.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-pill border border-hairline bg-surface-subtle text-indigo">
                  <HeartPulse size={14} strokeWidth={2} aria-hidden />
                </span>
                <div>
                  <p className="font-medium text-ink">2. Coach — hands-free first-aid guidance</p>
                  <p className="mt-0.5">
                    Switch to the <strong>Coach</strong> tab, pick Odia, Tamil, Hindi, or English, tap{" "}
                    <strong>Start</strong>, and answer the 4 locked ATLS prompts with the large 64 px Yes / No / Repeat
                    buttons (zero LLM hallucination).
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-pill border border-hairline bg-surface-subtle text-sealed">
                  <ShieldCheck size={14} strokeWidth={2} aria-hidden />
                </span>
                <div>
                  <p className="font-medium text-ink">3. Rah-Veer — anonymous Rs. 25,000 reward QR</p>
                  <p className="mt-0.5">
                    Switch to the <strong>Rah-Veer</strong> tab and tap <strong>Create my anonymous key</strong> to mint
                    an on-device Ed25519 QR for the arriving 108 EMT — zero name, phone, or address is ever shared with
                    police.
                  </p>
                </div>
              </li>
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
