import { BatteryFull, HeartPulse, ShieldCheck, Signal, Siren, Wifi } from 'lucide-react';
import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import { LANGS, type Lang } from './clinical/atls_offline';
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
import { Button } from './ui/primitives';
import { RahVeerPanel } from './ui/RahVeerPanel';
import { t } from './ui/strings';
import { useCrashFlow } from './ui/useCrashFlow';

const TAB_ORDER: readonly TabId[] = ['sos', 'coach', 'rahveer'];

function allowedConsoleOrigins(): Set<string> {
  const origins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
  if (typeof window !== 'undefined' && window.location?.origin) {
    origins.add(window.location.origin);
  }
  const envOrigin = (import.meta.env.VITE_CONSOLE_ORIGIN as string | undefined)?.trim();
  if (envOrigin) {
    try {
      origins.add(new URL(envOrigin).origin);
    } catch {
      // ignore malformed VITE_CONSOLE_ORIGIN
    }
  }
  return origins;
}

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
        <Signal size={16} strokeWidth={1.5} aria-hidden="true" />
        {online ? <Wifi size={16} strokeWidth={1.5} aria-hidden="true" /> : null}
        <BatteryFull size={16} strokeWidth={1.5} aria-hidden="true" />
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
    const syncVisibility = () => {
      document.documentElement.dataset.docHidden = document.hidden ? 'true' : 'false';
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);

  useEffect(() => {
    if (!EMBED_MODE) return;
    const allowed = allowedConsoleOrigins();
    const readyPayload = { type: 'chakadola:pwa-ready' } as const;
    let postedToReferrer = false;
    if (typeof document !== 'undefined' && document.referrer) {
      try {
        const refOrigin = new URL(document.referrer).origin;
        if (allowed.has(refOrigin)) {
          window.parent?.postMessage(readyPayload, refOrigin);
          postedToReferrer = true;
        }
      } catch {
        // ignore invalid referrer URL
      }
    }
    if (!postedToReferrer) {
      for (const targetOrigin of allowed) {
        try {
          window.parent?.postMessage(readyPayload, targetOrigin);
        } catch {
          // ignore cross-origin mismatch
        }
      }
    }
    const onMessage = (e: MessageEvent) => {
      if (!allowed.has(e.origin)) return;
      if (window.parent && e.source !== window.parent) return;
      const data = e.data as { type?: string; theme?: string; tab?: string; lang?: string } | null;
      if (!data || typeof data !== 'object') return;
      if (
        (data.type === 'chakadola:theme' || data.type === 'chakadola:navigate') &&
        (data.theme === 'day-civic' || data.theme === 'night-command')
      ) {
        setNight(data.theme === 'night-command');
      }
      if (data.type === 'chakadola:navigate') {
        if (typeof data.tab === 'string' && TAB_ORDER.includes(data.tab as TabId)) {
          setTab(data.tab as TabId);
        }
        if (typeof data.lang === 'string' && LANGS.includes(data.lang as Lang)) {
          setLang(data.lang as Lang);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const onIncident = useCallback((id: string) => {
    if (!id) return;
    const v = { id, server: true };
    sessionStorage.setItem('chakadola:incident', JSON.stringify(v));
    setIncident(v);
  }, []);

  const flow = useCrashFlow(kp, onIncident);

  const onTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = TAB_ORDER.indexOf(tab);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % TAB_ORDER.length : (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      const next = TAB_ORDER[nextIdx];
      if (next) {
        setTab(next);
        document.getElementById(`tab-btn-${next}`)?.focus();
      }
    }
  };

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
            <div className="phone-viewport" inert={flow.phase === 'countdown' || undefined}>
              <div className="shell">
                <Header
                  online={online}
                  night={night}
                  onToggleNight={() => setNight((v) => !v)}
                  live={flow.phase === 'countdown' || flow.phase === 'sent'}
                />
                <LangBar lang={lang} onLang={setLang} />
                <div className="tabs" role="tablist" aria-label="Sections" onKeyDown={onTabKeyDown}>
                  <Button
                    id="tab-btn-sos"
                    role="tab"
                    variant="ghost"
                    aria-selected={tab === 'sos'}
                    aria-controls="tabpanel-main"
                    onClick={() => setTab('sos')}
                    data-testid="tab-sos"
                    icon={<Siren size={16} strokeWidth={1.5} aria-hidden="true" />}
                  >
                    {lang === 'en' ? (
                      'Crash SOS'
                    ) : (
                      <span className="tab-copy">
                        <span className="tab-primary" lang={lang}>
                          {t('tabSos', lang)}
                        </span>
                        <span className="tab-en">Crash SOS</span>
                      </span>
                    )}
                  </Button>
                  <Button
                    id="tab-btn-coach"
                    role="tab"
                    variant="ghost"
                    aria-selected={tab === 'coach'}
                    aria-controls="tabpanel-main"
                    onClick={() => setTab('coach')}
                    data-testid="tab-coach"
                    icon={<HeartPulse size={16} strokeWidth={1.5} aria-hidden="true" />}
                  >
                    {lang === 'en' ? (
                      'Coach'
                    ) : (
                      <span className="tab-copy">
                        <span className="tab-primary" lang={lang}>
                          {t('tabCoach', lang)}
                        </span>
                        <span className="tab-en">Coach</span>
                      </span>
                    )}
                  </Button>
                  <Button
                    id="tab-btn-rahveer"
                    role="tab"
                    variant="ghost"
                    aria-selected={tab === 'rahveer'}
                    aria-controls="tabpanel-main"
                    onClick={() => setTab('rahveer')}
                    data-testid="tab-rahveer"
                    icon={<ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />}
                  >
                    {lang === 'en' ? (
                      'Rah-Veer'
                    ) : (
                      <span className="tab-copy">
                        <span className="tab-primary" lang={lang}>
                          {t('tabRahveer', lang)}
                        </span>
                        <span className="tab-en">Rah-Veer</span>
                      </span>
                    )}
                  </Button>
                </div>

                <main id="tabpanel-main" role="tabpanel" aria-labelledby={`tab-btn-${tab}`}>
                  {tab === 'sos' && (
                    <CrashPanel flow={flow} lang={lang} online={online} kp={kp} onIncident={onIncident} />
                  )}
                  {tab === 'coach' && <CoachPanel lang={lang} online={online} incidentId={incident.server ? incident.id : null} />}
                  {tab === 'rahveer' && (
                    <RahVeerPanel kp={kp} setKp={setKp} incidentId={incident.id} online={online} lang={lang} />
                  )}
                </main>

                <footer className="app-footer">
                  <div className="footer-session">
                    <span>Session {incident.server ? 'synced dispatch' : 'local offline'}</span>
                    <span className="mono footer-id">{(incident.id ?? '').slice(0, 8)}</span>
                  </div>
                  <p className="note footer-note">
                    100% offline after first load. Dial 108 or 112 in any life-threatening emergency.
                  </p>
                </footer>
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
