import { BatteryFull, HeartPulse, ShieldCheck, Signal, Siren, Wifi } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { Lang } from './clinical/atls_offline';
import type { Keypair } from './crypto/handshake';
import {
  DEEP_LINK_INCIDENT,
  DEEP_LINK_LANG,
  DEEP_LINK_TAB,
  DEEP_LINK_THEME,
  EMBED_MODE,
  resolveInitialTab,
  UUID_RE,
  useOnline,
  type TabId,
} from './lib/env';
import { CoachPanel } from './ui/CoachPanel';
import { CountdownOverlay } from './ui/CountdownOverlay';
import { CrashPanel } from './ui/CrashPanel';
import { Header, LangBar } from './ui/Header';
import { Pill } from './ui/primitives';
import { RahVeerPanel } from './ui/RahVeerPanel';
import { useCrashFlow } from './ui/useCrashFlow';

function initialIncident(): { id: string; server: boolean } {
  if (DEEP_LINK_INCIDENT && UUID_RE.test(DEEP_LINK_INCIDENT)) return { id: DEEP_LINK_INCIDENT, server: true };
  const saved = sessionStorage.getItem('chakadola:incident');
  if (saved) {
    try {
      const parsed = JSON.parse(saved) as { id?: unknown; server?: unknown } | null;
      if (parsed && typeof parsed.id === 'string' && parsed.id.length > 0) {
        return { id: parsed.id, server: Boolean(parsed.server) };
      }
    } catch {
      // ignore corrupted sessionStorage entry and regenerate below
    }
  }
  const local = { id: crypto.randomUUID(), server: false };
  sessionStorage.setItem('chakadola:incident', JSON.stringify(local));
  return local;
}

function PhoneStatusBar({ online }: { online: boolean }) {
  return (
    <div className="phone-status" aria-hidden="true">
      <span className="phone-clock mono">10:08</span>
      <span className="phone-island">
        <span className="phone-speaker" />
        <span className="phone-camera">
          <span className="phone-camera-lens" />
        </span>
      </span>
      <span className="phone-indicators">
        <Signal size={13} strokeWidth={2.2} />
        {online ? <Wifi size={13} strokeWidth={2.2} /> : null}
        <BatteryFull size={16} strokeWidth={2} />
      </span>
    </div>
  );
}

export function App() {
  const online = useOnline();
  const [lang, setLang] = useState<Lang>(() => DEEP_LINK_LANG ?? (localStorage.getItem('chakadola:lang') as Lang | null) ?? 'or');
  const [night, setNight] = useState(() =>
    DEEP_LINK_THEME ? DEEP_LINK_THEME === 'night-command' : localStorage.getItem('chakadola:theme') === 'night-command',
  );
  const [tab, setTab] = useState<TabId>(() =>
    resolveInitialTab({ deepLinkTab: DEEP_LINK_TAB, embedMode: EMBED_MODE, deepLinkIncident: DEEP_LINK_INCIDENT }),
  );
  const [incident, setIncident] = useState(initialIncident);
  const [kp, setKp] = useState<Keypair | null>(null);

  useEffect(() => {
    const theme = night ? 'night-command' : 'day-civic';
    document.documentElement.dataset.theme = theme;
    if (!EMBED_MODE) localStorage.setItem('chakadola:theme', theme);
  }, [night]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('chakadola:lang', lang);
  }, [lang]);

  useEffect(() => {
    if (!EMBED_MODE) return;
    window.parent?.postMessage({ type: 'chakadola:pwa-ready', incidentId: incident.id }, '*');
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string; theme?: string } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'chakadola:theme' && (data.theme === 'day-civic' || data.theme === 'night-command')) {
        setNight(data.theme === 'night-command');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [incident.id]);

  const onIncident = useCallback((id: string) => {
    if (!id) return;
    const v = { id, server: true };
    sessionStorage.setItem('chakadola:incident', JSON.stringify(v));
    setIncident(v);
  }, []);

  const flow = useCrashFlow(kp, onIncident);

  return (
    <div className="phone-stage" data-embed={EMBED_MODE ? 'true' : 'false'}>
      <div className="phone-device">
        {!EMBED_MODE && (
          <>
            <span className="phone-hw-btn mute" aria-hidden="true" />
            <span className="phone-hw-btn vol-up" aria-hidden="true" />
            <span className="phone-hw-btn vol-dn" aria-hidden="true" />
            <span className="phone-hw-btn power" aria-hidden="true" />
          </>
        )}
        <div className="phone-glass">
          {!EMBED_MODE && <PhoneStatusBar online={online} />}
          <div className="phone-screen">
            <div className="phone-viewport">
              <div className="shell">
                <Header
                  online={online}
                  night={night}
                  onToggleNight={() => setNight((v) => !v)}
                  live={flow.phase === 'countdown' || flow.phase === 'sent'}
                />
                <LangBar lang={lang} onLang={setLang} />
                <div className="tabs" role="tablist" aria-label="Sections">
                  <Pill role="tab" aria-selected={tab === 'sos'} onClick={() => setTab('sos')} data-testid="tab-sos">
                    <Siren size={17} strokeWidth={1.75} /> Crash SOS
                  </Pill>
                  <Pill role="tab" aria-selected={tab === 'coach'} onClick={() => setTab('coach')} data-testid="tab-coach">
                    <HeartPulse size={17} strokeWidth={1.75} /> Coach
                  </Pill>
                  <Pill role="tab" aria-selected={tab === 'rahveer'} onClick={() => setTab('rahveer')} data-testid="tab-rahveer">
                    <ShieldCheck size={17} strokeWidth={1.75} /> Rah-Veer
                  </Pill>
                </div>

                <main role="tabpanel">
                  {tab === 'sos' && <CrashPanel flow={flow} />}
                  {tab === 'coach' && <CoachPanel lang={lang} online={online} incidentId={incident.server ? incident.id : null} />}
                  {tab === 'rahveer' && <RahVeerPanel kp={kp} setKp={setKp} incidentId={incident.id} online={online} />}
                </main>

                <p className="note footer-note">
                  Incident {incident.server ? 'from dispatch' : 'local (offline)'} ·{' '}
                  <span className="mono">{(incident.id ?? '').slice(0, 8)}</span> · Works
                  fully offline after first load. Odia, Tamil and Hindi text pending native-speaker and clinician review. Not a substitute for
                  calling 108/112.
                </p>
              </div>
            </div>

            {flow.phase === 'countdown' && <CountdownOverlay seconds={flow.secondsLeft} lang={lang} onCancel={flow.cancel} />}
          </div>
          {!EMBED_MODE && (
            <div className="phone-home-bar" aria-hidden="true">
              <span className="phone-home-indicator" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
