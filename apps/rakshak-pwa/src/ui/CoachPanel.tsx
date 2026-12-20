import {
  AlertTriangle,
  Check,
  ChevronDown,
  HeartPulse,
  Mic,
  MicOff,
  PhoneCall,
  RotateCcw,
  Server,
  Volume2,
  X,
} from 'lucide-react';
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
  type FsmNode,
  type FsmState,
  type Input,
  type Lang,
  type QuestionNode,
} from '../clinical/atls_offline';
import { UUID_RE } from '../lib/env';
import { playPrompt, prefetchVoicePack, type AudioTier } from '../voice/audio';
import { listen, speechRecognitionAvailable } from '../voice/speech';
import { Button, Card, PillLink } from './primitives';
import { t, type StringKey } from './strings';

interface ServerMirror {
  status: 'ok' | 'skipped' | 'error';
  detail: string;
  res?: TriageAssessmentResponse;
  localNode: string;
  localPrompt: string;
}

const STEP_KEYS: Record<QuestionNode, StringKey> = {
  Q1_AIRWAY: 'stepAirway',
  Q2_HEMORRHAGE: 'stepBleeding',
  Q3_UNCONSCIOUS: 'stepConscious',
  Q4_ENTRAPPED: 'stepEntrapped',
};

function StepRail({ activeNode, lang }: { activeNode: FsmNode | null; lang: Lang }) {
  const activeIdx = activeNode === null ? -1 : activeNode === 'DONE' ? QUESTION_ORDER.length : QUESTION_ORDER.indexOf(activeNode);
  return (
    <ol className="step-rail" aria-label="ATLS protocol checkpoints">
      {QUESTION_ORDER.map((q, idx) => {
        const state = activeIdx > idx ? 'done' : activeIdx === idx ? 'current' : 'upcoming';
        return (
          <li key={q} className={`step-pill ${state}`}>
            <span className="mono">0{idx + 1}</span>
            <span lang={lang}>{t(STEP_KEYS[q], lang)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function CoachPanel({ lang, online, incidentId }: { lang: Lang; online: boolean; incidentId: string | null }) {
  const [fsm, setFsm] = useState<FsmState | null>(null);
  const [tier, setTier] = useState<AudioTier | null>(null);
  const [mirror, setMirror] = useState<ServerMirror | null>(null);
  const [handsFree, setHandsFree] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [pack, setPack] = useState<number | null>(null);
  const [mirrorOpen, setMirrorOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const tailTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fsmRef = useRef(fsm);
  fsmRef.current = fsm;

  const play = useCallback(
    async (ids: string[]) => {
      abort.current?.abort();
      if (tailTimer.current) clearTimeout(tailTimer.current);
      const ac = new AbortController();
      abort.current = ac;
      setSpeaking(true);
      try {
        for (const id of ids) {
          if (ac.signal.aborted) return;
          const resolved = await playPrompt(lang, id, ac.signal, (activeTier) => {
            if (!ac.signal.aborted) setTier(activeTier);
          });
          if (!ac.signal.aborted) setTier(resolved);
        }
      } finally {
        if (!ac.signal.aborted) {
          // 250 ms acoustic echo decay gate before re-opening hands-free SpeechRecognition
          tailTimer.current = setTimeout(() => setSpeaking(false), 250);
        }
      }
    },
    [lang],
  );

  useEffect(() => {
    void prefetchVoicePack(lang, [...CATALOG.keys()]).then(setPack);
  }, [lang, online]);

  useEffect(() => {
    if (fsmRef.current) void play(fsmRef.current.prompts);
    return () => {
      abort.current?.abort();
      if (tailTimer.current) clearTimeout(tailTimer.current);
    };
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

  // Acoustic echo gate: pause SpeechRecognition while prompt audio is playing (+250ms tail)
  useEffect(() => {
    if (!handsFree || !fsm || speaking) return;
    return listen(
      lang,
      (slot) => {
        setHeard(slot);
        answer(slot);
      },
      (e) => setHeard(`mic: ${e}`),
      () => fsmRef.current?.node,
    );
  }, [handsFree, speaking, lang, answer, fsm === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!fsm) {
    return (
      <div className="panel-stack">
        <PinnedHelmet lang={lang} />
        <Card tone="showcase">
          <Card.Header>
            <Card.Title icon={<HeartPulse size={18} strokeWidth={1.5} aria-hidden="true" />}>
              <span lang={lang}>{t('coachTitle', lang)}</span>
            </Card.Title>
            <span className="meta-label mono">R-01 locked</span>
          </Card.Header>
          <Card.Body>
            <StepRail activeNode={null} lang={lang} />
            <Card.Description>
              <span lang={lang}>{t('coachDesc', lang)}</span>
            </Card.Description>
            <div className="answers">
              <Button
                variant="danger"
                size="field"
                lang={lang}
                haptic
                onClick={() => {
                  const s = initialState();
                  setFsm(s);
                  setMirror(null);
                  void play(s.prompts);
                }}
                data-testid="start-coach"
                icon={<HeartPulse size={18} strokeWidth={1.5} aria-hidden="true" />}
              >
                {t('start', lang)}
              </Button>
              <PillLink
                variant="secondary"
                size="field"
                lang={lang}
                haptic
                href="tel:108"
                data-testid="call-108-idle"
                icon={<PhoneCall size={18} strokeWidth={1.5} aria-hidden="true" />}
              >
                {t('call108', lang)}
              </PillLink>
            </div>
            <CatalogNote pack={pack} />
          </Card.Body>
        </Card>
      </div>
    );
  }

  const done = fsm.node === 'DONE';
  return (
    <div className="panel-stack">
      <PinnedHelmet lang={lang} />

      <Card tone="showcase" testId="coach-card">
        <Card.Body>
          <StepRail activeNode={fsm.node} lang={lang} />

          <div className="coach-meta-row">
            <span className="step" lang={lang} data-testid="coach-step">
              {done ? t('handover', lang) : `${t('question', lang)} ${questionNumber(fsm.node)} / ${QUESTION_ORDER.length}`}
            </span>
            <span className="badge mono" data-testid="audio-tier">
              <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" /> {tier ?? '…'}
            </span>
          </div>

          <div className="prompt-stack">
            {fsm.prompts
              .filter((id) => id !== P.HELMET || fsm.turn > 0)
              .map((id) => {
                const kind = entry(id).kind;
                const isHandover = id === P.HANDOVER;
                return (
                  <p
                    key={`${fsm.turn}-${id}`}
                    lang={lang}
                    className={`enter ${kind === 'question' || isHandover ? 'prompt' : 'action'}`}
                    data-testid={isHandover ? 'handover' : `prompt-${id}`}
                    data-prompt-id={id}
                  >
                    {textFor(id, lang)}
                  </p>
                );
              })}
          </div>

          <div className="answers">
            {!done && (
              <div className="answers-grid-2">
                <Button
                  variant="danger"
                  size="field"
                  lang={lang}
                  haptic
                  onClick={() => answer('YES')}
                  data-testid="ans-yes"
                  icon={<Check size={18} strokeWidth={1.5} aria-hidden="true" />}
                >
                  {t('yes', lang)}
                </Button>
                <Button
                  variant="action"
                  size="field"
                  lang={lang}
                  haptic
                  onClick={() => answer('NO')}
                  data-testid="ans-no"
                  icon={<X size={18} strokeWidth={1.5} aria-hidden="true" />}
                >
                  {t('no', lang)}
                </Button>
              </div>
            )}
            <div className="answers-grid-2">
              <Button
                variant="primary"
                size="field"
                lang={lang}
                haptic
                onClick={() => (done ? void play(fsm.prompts) : answer('REPEAT'))}
                data-testid="ans-repeat"
                icon={<RotateCcw size={18} strokeWidth={1.5} aria-hidden="true" />}
              >
                {t('repeat', lang)}
              </Button>
              <PillLink
                variant="secondary"
                size="field"
                lang={lang}
                haptic
                href="tel:108"
                data-testid="call-108"
                icon={<PhoneCall size={18} strokeWidth={1.5} aria-hidden="true" />}
              >
                {t('call108', lang)}
              </PillLink>
            </div>
          </div>

          <div className="coach-foot-strips">
            <div className="utility-strip">
              {speechRecognitionAvailable() ? (
                <Button
                  variant={handsFree ? 'primary' : 'secondary'}
                  className="utility-voice-btn"
                  lang={lang}
                  haptic
                  reserveLabels={[t('answerByVoice', lang), t('stopListening', lang)]}
                  onClick={() => setHandsFree((v) => !v)}
                  data-testid="hands-free"
                  icon={
                    handsFree ? (
                      <MicOff size={16} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Mic size={16} strokeWidth={1.5} aria-hidden="true" />
                    )
                  }
                >
                  {handsFree ? t('stopListening', lang) : t('answerByVoice', lang)}
                </Button>
              ) : (
                <p className="note">Hands-free mic unavailable — tap the 68 px answers above</p>
              )}
              {handsFree && (
                <span className="meta-label mono">{speaking ? 'Echo gate paused' : 'Listening'}</span>
              )}
              {heard && <p className="note">Heard: {heard}</p>}
            </div>

            <div className="utility-strip" data-testid="server-mirror">
              <button
                type="button"
                className="disclosure-bar"
                aria-expanded={mirrorOpen}
                onClick={() => setMirrorOpen((v) => !v)}
              >
                <span className="mirror-summary">
                  <Server size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    Server mirror ·{' '}
                    <span className="mono">
                      {mirror
                        ? mirror.res
                          ? `synced ${mirror.res.next_fsm_node}`
                          : mirror.detail
                        : online
                          ? 'API-04 online'
                          : 'offline — local FSM'}
                    </span>
                  </span>
                </span>
                <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="disclosure-chevron" />
              </button>
              <div className="disclosure-collapse" data-open={mirrorOpen ? 'true' : 'false'}>
                <div className="disclosure-inner">
                  {mirror && (
                    <dl className="kv">
                      <dt>Local</dt>
                      <dd className="mono">
                        {mirror.localNode} · {mirror.localPrompt}
                      </dd>
                      <dt>Server</dt>
                      <dd className="mono">
                        {mirror.res ? `${mirror.res.next_fsm_node} · ${mirror.res.deterministic_opus_prompt_id}` : mirror.detail}
                      </dd>
                      {mirror.res && (
                        <>
                          <dt>Parity</dt>
                          <dd>
                            {mirror.res.next_fsm_node === mirror.localNode &&
                            mirror.res.deterministic_opus_prompt_id === mirror.localPrompt ? (
                              <span className="badge online">match</span>
                            ) : (
                              <span className="badge critical">differs — follow local catalog</span>
                            )}
                          </dd>
                        </>
                      )}
                    </dl>
                  )}
                  <CatalogNote pack={pack} />
                </div>
              </div>
            </div>
          </div>
        </Card.Body>
      </Card>
    </div>
  );
}

function PinnedHelmet({ lang }: { lang: Lang }) {
  return (
    <div className="pinned enter" lang={lang} data-testid="pinned-helmet" role="note">
      <AlertTriangle size={18} strokeWidth={1.5} aria-hidden="true" />
      <span>{textFor(P.HELMET, lang)}</span>
    </div>
  );
}

function CatalogNote({ pack }: { pack: number | null }) {
  return (
    <p className="note" data-testid="catalog-note" style={{ paddingTop: '8px' }}>
      Catalog {CATALOG_INFO.version} ·{' '}
      {CATALOG_INFO.lockedPresent ? `${CATALOG_INFO.lockedNodes}/${CATALOG_INFO.totalNodes} R-01 locked prompts` : 'snapshot'}
      {pack !== null ? ` · ${pack}/${CATALOG_INFO.totalNodes} voice clips ready` : ''}
    </p>
  );
}
