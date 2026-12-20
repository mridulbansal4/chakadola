/**
 * Offline deterministic Platinum-10 ATLS FSM (client mirror of the orchestrator ClinicalTriageFSM, M-05).
 * R-01: this module NEVER composes medical text. It only selects locked catalog entries by id.
 * Strict order: Q1_AIRWAY -> Q2_HEMORRHAGE -> Q3_UNCONSCIOUS -> Q4_ENTRAPPED -> DONE (handover).
 * Node ids + semantics follow ai/prompts/atls_protocol.json `protocol_order` / `question_semantics`
 * (Q1 YES = breathing normally). The do-not-remove-helmet node is played up-front, pinned on screen,
 * and re-issued on Q3 = YES.
 */
import lockedRaw from './generated/atls_locked.json';
import { BUILTIN_CATALOG_VERSION, BUILTIN_ENTRIES, LANGS, type CatalogEntry, type LangText } from './builtinCatalog';

export { LANGS, type Lang } from './builtinCatalog';
import type { Lang } from './builtinCatalog';

export const P = {
  START: 'ATLS_START_SCENE_SAFETY',
  HELMET: 'ATLS_ACT_DO_NOT_REMOVE_HELMET',
  Q1: 'ATLS_Q1_AIRWAY',
  JAW_THRUST: 'ATLS_ACT_JAW_THRUST',
  Q2: 'ATLS_Q2_HEMORRHAGE',
  PRESSURE: 'ATLS_ACT_DIRECT_PRESSURE',
  Q3: 'ATLS_Q3_UNCONSCIOUS',
  RECOVERY_POSITION: 'ATLS_ACT_RECOVERY_POSITION',
  Q4: 'ATLS_Q4_ENTRAPPED',
  ENTRAPPED: 'ATLS_ACT_DO_NOT_MOVE_ENTRAPPED',
  DO_NOT_MOVE: 'ATLS_ACT_DO_NOT_MOVE',
  NO_WATER: 'ATLS_ACT_NO_WATER_NO_MEDS',
  FIRE_EVACUATE: 'ATLS_ACT_FIRE_EVACUATE',
  KEEP_WARM: 'ATLS_ACT_KEEP_WARM_WAIT',
  CLARIFY: 'ATLS_CLARIFY_YES_NO',
  HANDOVER: 'ATLS_DONE_HANDOVER',
} as const;

export const QUESTION_ORDER = ['Q1_AIRWAY', 'Q2_HEMORRHAGE', 'Q3_UNCONSCIOUS', 'Q4_ENTRAPPED'] as const;
export type QuestionNode = (typeof QUESTION_ORDER)[number];
export type FsmNode = QuestionNode | 'DONE';
export type Answer = 'YES' | 'NO';
export type Input = Answer | 'REPEAT' | 'UNCLEAR';

export const QUESTION_PROMPT: Record<QuestionNode, string> = {
  Q1_AIRWAY: P.Q1,
  Q2_HEMORRHAGE: P.Q2,
  Q3_UNCONSCIOUS: P.Q3,
  Q4_ENTRAPPED: P.Q4,
};

/** Deterministic transition table: action prompt an answer triggers (none = proceed). */
const ACTION_ON: Record<QuestionNode, Partial<Record<Answer, string>>> = {
  Q1_AIRWAY: { NO: P.JAW_THRUST },
  Q2_HEMORRHAGE: { YES: P.PRESSURE },
  Q3_UNCONSCIOUS: { YES: P.HELMET },
  Q4_ENTRAPPED: { YES: P.ENTRAPPED },
};

// ---------- catalog: locked JSON (synced at build) overrides built-in snapshot id-by-id ----------
interface LockedFile {
  locked: boolean;
  source?: string;
  sha256?: string;
  version?: string;
  review_status?: string;
  entries?: { id: string; text: LangText }[];
  fsm_map?: Record<string, string>;
}
const locked = lockedRaw as LockedFile;

export interface ResolvedEntry extends CatalogEntry {
  source: 'locked' | 'builtin';
}

function buildCatalog(): ReadonlyMap<string, ResolvedEntry> {
  const lockedById = new Map((locked.locked ? (locked.entries ?? []) : []).map((e) => [e.id, e]));
  const map = new Map<string, ResolvedEntry>();
  for (const b of BUILTIN_ENTRIES) {
    const l = lockedById.get(locked.fsm_map?.[b.id] ?? b.id);
    const ok = l && LANGS.every((k) => typeof l.text?.[k] === 'string' && l.text[k].length > 0);
    const text = Object.freeze({ ...(ok && l ? l.text : b.text) });
    map.set(b.id, Object.freeze({ id: b.id, kind: b.kind, text, source: ok ? 'locked' : 'builtin' }));
  }
  return map;
}

export const CATALOG: ReadonlyMap<string, ResolvedEntry> = buildCatalog();

export const CATALOG_INFO = Object.freeze({
  lockedPresent: Boolean(locked.locked),
  version: locked.locked ? (locked.version ?? 'locked') : BUILTIN_CATALOG_VERSION,
  sha256: locked.sha256 ?? null,
  reviewStatus: locked.review_status ?? 'PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW',
  lockedNodes: [...CATALOG.values()].filter((e) => e.source === 'locked').length,
  totalNodes: CATALOG.size,
});

export function entry(id: string): ResolvedEntry {
  const e = CATALOG.get(id);
  if (!e) throw new Error(`ATLS prompt ${id} not in catalog (R-01 lock)`);
  return e;
}

export function textFor(id: string, lang: Lang): string {
  return entry(id).text[lang];
}

// ---------- FSM ----------
export interface FsmState {
  node: FsmNode;
  answers: Partial<Record<QuestionNode, Answer>>;
  /** action/safety prompt ids triggered so far, in order */
  actions: string[];
  /** prompt ids to display/play for this turn, in order (all catalog ids) */
  prompts: string[];
  turn: number;
}

export function initialState(): FsmState {
  return { node: 'Q1_AIRWAY', answers: {}, actions: [P.HELMET], prompts: [P.START, P.HELMET, P.Q1], turn: 0 };
}

export function nextNode(q: QuestionNode): FsmNode {
  return QUESTION_ORDER[QUESTION_ORDER.indexOf(q) + 1] ?? 'DONE';
}

export function step(s: FsmState, input: Input): FsmState {
  if (s.node === 'DONE') return { ...s, prompts: [P.HANDOVER], turn: s.turn + 1 };
  const q = s.node;
  if (input === 'REPEAT') return { ...s, prompts: [QUESTION_PROMPT[q]], turn: s.turn + 1 };
  if (input === 'UNCLEAR') return { ...s, prompts: [P.CLARIFY, QUESTION_PROMPT[q]], turn: s.turn + 1 };
  const action = ACTION_ON[q][input];
  const stepActions: string[] = action ? [action] : [];
  if (q === 'Q3_UNCONSCIOUS' && input === 'YES' && s.answers.Q1_AIRWAY === 'NO') {
    stepActions.push(P.RECOVERY_POSITION);
  }
  const next = nextNode(q);
  const tail = next === 'DONE' ? [P.KEEP_WARM, P.HANDOVER] : [QUESTION_PROMPT[next]];
  return {
    node: next,
    answers: { ...s.answers, [q]: input },
    actions: stepActions.length ? [...s.actions, ...stepActions] : s.actions,
    prompts: [...stepActions, ...tail],
    turn: s.turn + 1,
  };
}

export function clinicalState(s: FsmState) {
  const a = s.answers;
  const b = (v: Answer | undefined, yesMeans: boolean) => (v === undefined ? null : (v === 'YES') === yesMeans);
  return {
    airway_compromised: b(a.Q1_AIRWAY, false),
    hemorrhage_severe: b(a.Q2_HEMORRHAGE, true),
    unconscious: b(a.Q3_UNCONSCIOUS, true),
    entrapped: b(a.Q4_ENTRAPPED, true),
  };
}

export function questionNumber(node: FsmNode): number {
  return node === 'DONE' ? QUESTION_ORDER.length : QUESTION_ORDER.indexOf(node) + 1;
}

/** The prompt the server is expected to choose for this turn (first action if any, else next node prompt). */
export function primaryPrompt(s: FsmState): string {
  return s.prompts[0] ?? P.HANDOVER;
}
