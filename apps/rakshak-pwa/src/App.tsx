import { HeartPulse, Siren, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { Lang } from './clinical/atls_offline';
import type { Keypair } from './crypto/handshake';
import { DEEP_LINK_INCIDENT, DEEP_LINK_LANG, UUID_RE, useOnline } from './lib/env';
import { CoachPanel } from './ui/CoachPanel';
import { CountdownOverlay } from './ui/CountdownOverlay';
import { CrashPanel } from './ui/CrashPanel';
import { Header, LangBar } from './ui/Header';
import { Pill } from './ui/primitives';
import { RahVeerPanel } from './ui/RahVeerPanel';
import { useCrashFlow } from './ui/useCrashFlow';

type Tab = 'sos' | 'coach' | 'rahveer';

function initialIncident(): { id: string; server: boolean } {
  if (DEEP_LINK_INCIDENT && UUID_RE.test(DEEP_LINK_INCIDENT)) return { id: DEEP_LINK_INCIDENT, server: true };
  const saved = sessionStorage.getItem('chakadola:incident');
  if (saved) return JSON.parse(saved) as { id: string; server: boolean };
  const local = { id: crypto.randomUUID(), server: false };
  sessionStorage.setItem('chakadola:incident', JSON.stringify(local));
  return local;
}

export function App() {
  const online = useOnline();
  const [lang, setLang] = useState<Lang>(() => DEEP_LINK_LANG ?? (localStorage.getItem('chakadola:lang') as Lang | null) ?? 'or');
  const [night, setNight] = useState(() => localStorage.getItem('chakadola:theme') === 'night-command');
  const [tab, setTab] = useState<Tab>(DEEP_LINK_INCIDENT ? 'coach' : 'sos');
  const [incident, setIncident] = useState(initialIncident);
  const [kp, setKp] = useState<Keypair | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = night ? 'night-command' : 'day-civic';
    localStorage.setItem('chakadola:theme', night ? 'night-command' : 'day-civic');
  }, [night]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('chakadola:lang', lang);
  }, [lang]);

  const onIncident = useCallback((id: string) => {
    const v = { id, server: true };
    sessionStorage.setItem('chakadola:incident', JSON.stringify(v));
    setIncident(v);
  }, []);

  const flow = useCrashFlow(kp, onIncident);

  return (
    <div className="shell">
      <Header online={online} night={night} onToggleNight={() => setNight((v) => !v)} live={flow.phase === 'countdown' || flow.phase === 'sent'} />
      <LangBar lang={lang} onLang={setLang} />
      <div className="tabs" role="tablist" aria-label="Sections">
        <Pill role="tab" aria-selected={tab === 'sos'} onClick={() => setTab('sos')} data-testid="tab-sos">
          <Siren size={18} strokeWidth={1.75} /> Crash SOS
        </Pill>
        <Pill role="tab" aria-selected={tab === 'coach'} onClick={() => setTab('coach')} data-testid="tab-coach">
          <HeartPulse size={18} strokeWidth={1.75} /> Coach
        </Pill>
        <Pill role="tab" aria-selected={tab === 'rahveer'} onClick={() => setTab('rahveer')} data-testid="tab-rahveer">
          <ShieldCheck size={18} strokeWidth={1.75} /> Rah-Veer
        </Pill>
      </div>

      <main role="tabpanel">
        {tab === 'sos' && <CrashPanel flow={flow} />}
        {tab === 'coach' && <CoachPanel lang={lang} online={online} incidentId={incident.server ? incident.id : null} />}
        {tab === 'rahveer' && <RahVeerPanel kp={kp} setKp={setKp} incidentId={incident.id} online={online} />}
      </main>

      <p className="note" style={{ textAlign: 'center', marginTop: 'var(--space-lg)' }}>
        Incident {incident.server ? 'from dispatch' : 'local (offline)'} · <span className="mono">{incident.id.slice(0, 8)}</span> · Works fully offline after first load.
        Odia, Tamil and Hindi text pending native-speaker and clinician review. Not a substitute for calling 108/112.
      </p>

      {flow.phase === 'countdown' && <CountdownOverlay seconds={flow.secondsLeft} lang={lang} onCancel={flow.cancel} />}
    </div>
  );
}
