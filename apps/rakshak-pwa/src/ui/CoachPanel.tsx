import { AlertTriangle, Check, Ear, HeartPulse, Mic, MicOff, RotateCcw, Server, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { postVoiceTurn, type TriageAssessmentResponse } from '../api/client';
import {
  CATALOG,
  CATALOG_INFO,
  entry,
  initialState,
  P,
  primaryPrompt,
  QUESTION_ORDER,
  questionNumber,
  step,
  textFor,
  type FsmState,
  type Input,
  type Lang,
} from '../clinical/atls_offline';
import { UUID_RE } from '../lib/env';
import { playPrompt, prefetchVoicePack, type AudioTier } from '../voice/audio';
import { listen, speechRecognitionAvailable } from '../voice/speech';
import { Card, Pill } from './primitives';
import { t } from './strings';

interface ServerMirror {
  status: 'ok' | 'skipped' | 'error';
  detail: string;
  res?: TriageAssessmentResponse;
  localNode: string;
  localPrompt: string;
}

export function CoachPanel({ lang, online, incidentId }: { lang: Lang; online: boolean; incidentId: string | null }) {
  const [fsm, setFsm] = useState<FsmState | null>(null);
  const [tier, setTier] = useState<AudioTier | null>(null);
  const [mirror, setMirror] = useState<ServerMirror | null>(null);
  const [handsFree, setHandsFree] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [pack, setPack] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const fsmRef = useRef(fsm);
  fsmRef.current = fsm;

  const play = useCallback(
    async (ids: string[]) => {
      abort.current?.abort();
      const ac = new AbortController();
      abort.current = ac;
      for (const id of ids) {
        if (ac.signal.aborted) return;
        setTier(await playPrompt(lang, id, ac.signal));
      }
    },
    [lang],
  );

  useEffect(() => {
    if (online) void prefetchVoicePack(lang, [...CATALOG.keys()]).then(setPack);
  }, [lang, online]);

  useEffect(() => {
    if (fsmRef.current) void play(fsmRef.current.prompts);
    return () => abort.current?.abort();
  }, [lang, play]);

  const answer = useCallback(
    (input: Input) => {
      const prev = fsmRef.current;
      if (!prev) return;
      const next = step(prev, input);
      setFsm(next);
      void play(next.prompts);
      const local = { localNode: next.node, localPrompt: primaryPrompt(next) };
      if (!online || prev.node === 'DONE') {
        setMirror({ status: 'skipped', detail: online ? 'protocol complete' : 'offline — local FSM only', ...local });
      } else if (!incidentId || !UUID_RE.test(incidentId)) {
        setMirror({ status: 'skipped', detail: 'no server incident yet (send SOS online or open a dispatch link)', ...local });
      } else {
        const btn = input === 'UNCLEAR' ? null : input;
        postVoiceTurn(incidentId, { current_fsm_node: prev.node, language_code: lang, button_override: btn, audio_opus_base64: null })
          .then((res) => setMirror({ status: 'ok', detail: 'API-04', res, ...local }))
          .catch((e: Error) => setMirror({ status: 'error', detail: e.message, ...local }));
      }
    },
    [incidentId, lang, online, play],
  );

  useEffect(() => {
    if (!handsFree || !fsm) return;
    return listen(
      lang,
      (slot) => {
        setHeard(slot);
        answer(slot);
      },
      (e) => setHeard(`mic: ${e}`),
    );
  }, [handsFree, lang, answer, fsm === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!fsm) {
    return (
      <Card title="Platinum-10 voice coach" icon={<HeartPulse size={18} strokeWidth={1.75} />}>
        <PinnedHelmet lang={lang} />
        <p className="muted">4 questions in fixed order: airway → bleeding → unconscious/head → trapped. Every word comes from the locked ATLS catalog — nothing is generated.</p>
        <Pill variant="critical" className="field" lang={lang} onClick={() => {
          const s = initialState();
          setFsm(s);
          setMirror(null);
          void play(s.prompts);
        }} data-testid="start-coach">
          {t('start', lang)}
        </Pill>
        <CatalogNote pack={pack} />
      </Card>
    );
  }

  const done = fsm.node === 'DONE';
  return (
    <div>
      <PinnedHelmet lang={lang} />
      <Card testId="coach-card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="step" data-testid="coach-step">
            {done ? 'Handover' : `${t('question', lang)} ${questionNumber(fsm.node)} / ${QUESTION_ORDER.length}`}
          </span>
          <span className="badge" data-testid="audio-tier">
            <Volume2 size={14} strokeWidth={1.75} /> {tier ?? '…'}
          </span>
        </div>
        {fsm.prompts.filter((id) => id !== P.HELMET || fsm.turn > 0).map((id) => {
          const kind = entry(id).kind;
          const isHandover = id === P.HANDOVER;
          return (
            <p key={`${fsm.turn}-${id}`} lang={lang} className={`enter ${kind === 'question' || isHandover ? 'prompt' : 'action'}`} data-testid={isHandover ? 'handover' : `prompt-${id}`} data-prompt-id={id}>
              {textFor(id, lang)}
            </p>
          );
        })}
        <div className="answers">
          {!done && (
            <>
              <Pill variant="critical" className="field" lang={lang} haptic onClick={() => answer('YES')} data-testid="ans-yes">
                <Check size={26} strokeWidth={2} /> {t('yes', lang)}
              </Pill>
              <Pill variant="primary" className="field" lang={lang} haptic onClick={() => answer('NO')} data-testid="ans-no">
                <X size={26} strokeWidth={2} /> {t('no', lang)}
              </Pill>
            </>
          )}
          <Pill variant="sky" className="field" lang={lang} haptic onClick={() => (done ? void play(fsm.prompts) : answer('REPEAT'))} data-testid="ans-repeat">
            <RotateCcw size={24} strokeWidth={1.75} /> {t('repeat', lang)}
          </Pill>
        </div>
      </Card>

      <Card title="Hands-free" icon={<Ear size={18} strokeWidth={1.75} />}>
        {speechRecognitionAvailable() ? (
          <Pill variant={handsFree ? 'sky' : 'default'} className="field" onClick={() => setHandsFree((v) => !v)} data-testid="hands-free">
            {handsFree ? <MicOff size={18} strokeWidth={1.75} /> : <Mic size={18} strokeWidth={1.75} />} {handsFree ? 'Stop listening' : 'Answer by voice'}
          </Pill>
        ) : (
          <p className="muted">Speech recognition not available in this browser — use the buttons.</p>
        )}
        {heard && <p className="note">Heard: {heard} (transcript discarded on device)</p>}
      </Card>

      <Card title="Server mirror (API-04)" icon={<Server size={18} strokeWidth={1.75} />} testId="server-mirror">
        {!mirror && <p className="muted">Local FSM is authoritative offline; each turn is mirrored to the orchestrator when online.</p>}
        {mirror && (
          <dl className="kv">
            <dt>Local</dt>
            <dd className="mono">{mirror.localNode} · {mirror.localPrompt}</dd>
            <dt>Server</dt>
            <dd className="mono">{mirror.res ? `${mirror.res.next_fsm_node} · ${mirror.res.deterministic_opus_prompt_id}` : mirror.detail}</dd>
            {mirror.res && (
              <>
                <dt>Match</dt>
                <dd>
                  {mirror.res.next_fsm_node === mirror.localNode && mirror.res.deterministic_opus_prompt_id === mirror.localPrompt ? (
                    <span className="badge online">match</span>
                  ) : (
                    <span className="badge critical">differs — follow on-screen local catalog</span>
                  )}
                </dd>
              </>
            )}
          </dl>
        )}
      </Card>
      <CatalogNote pack={pack} />
    </div>
  );
}

function PinnedHelmet({ lang }: { lang: Lang }) {
  return (
    <div className="pinned enter" lang={lang} data-testid="pinned-helmet" style={{ marginBottom: 'var(--space-md)' }}>
      <AlertTriangle size={20} strokeWidth={2} />
      <span>{textFor(P.HELMET, lang)}</span>
    </div>
  );
}

function CatalogNote({ pack }: { pack: number | null }) {
  return (
    <p className="note" data-testid="catalog-note">
      Catalog {CATALOG_INFO.version} ({CATALOG_INFO.lockedPresent ? `locked, ${CATALOG_INFO.lockedNodes}/${CATALOG_INFO.totalNodes} nodes` : 'built-in snapshot'}
      {CATALOG_INFO.sha256 ? `, sha256 ${CATALOG_INFO.sha256.slice(0, 12)}…` : ''}). Odia, Tamil and Hindi strings are pending native-speaker and clinician review.
      {pack !== null && ` Voice pack: ${pack}/${CATALOG_INFO.totalNodes} clips cached for offline.`}
    </p>
  );
}
