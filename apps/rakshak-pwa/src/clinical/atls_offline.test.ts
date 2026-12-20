import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUILTIN_ENTRIES } from './builtinCatalog';
import { CATALOG, CATALOG_INFO, clinicalState, initialState, LANGS, P, QUESTION_ORDER, step, textFor, type Input } from './atls_offline';

const run = (inputs: Input[]) => inputs.reduce((s, i) => step(s, i), initialState());
const LOCKED_PATH = resolve(__dirname, '../../../../ai/prompts/atls_protocol.json');

describe('offline ATLS FSM', () => {
  it('opens with scene safety + do-not-remove-helmet, then Q1', () => {
    const s = initialState();
    expect(s.prompts).toEqual([P.START, P.HELMET, P.Q1]);
    expect(s.node).toBe('Q1_AIRWAY');
  });

  it('asks the 4 questions in strict order regardless of answers', () => {
    for (const pattern of [
      ['YES', 'YES', 'YES', 'YES'],
      ['NO', 'NO', 'NO', 'NO'],
      ['NO', 'YES', 'NO', 'YES'],
    ] as Input[][]) {
      const seen: string[] = [initialState().node];
      let s = initialState();
      for (const a of pattern) {
        s = step(s, a);
        seen.push(s.node);
      }
      expect(seen).toEqual([...QUESTION_ORDER, 'DONE']);
    }
  });

  it('REPEAT / UNCLEAR replay the current question and never advance', () => {
    expect(run(['YES', 'REPEAT']).prompts).toEqual([P.Q2]);
    const u = run(['YES', 'UNCLEAR']);
    expect(u.node).toBe('Q2_HEMORRHAGE');
    expect(u.prompts).toEqual([P.CLARIFY, P.Q2]);
  });

  it('maps answers to deterministic actions and clinical state; ends at handover', () => {
    const s = run(['NO', 'YES', 'YES', 'YES']);
    expect(s.actions).toEqual([P.HELMET, P.JAW_THRUST, P.PRESSURE, P.HELMET, P.RECOVERY_POSITION, P.ENTRAPPED]);
    expect(clinicalState(s)).toEqual({ airway_compromised: true, hemorrhage_severe: true, unconscious: true, entrapped: true });
    expect(s.node).toBe('DONE');
    expect(s.prompts).toEqual([P.ENTRAPPED, P.KEEP_WARM, P.HANDOVER]);
  });

  it('Q3 YES re-issues the helmet node, and adds lateral recovery position only when airway was compromised (Q1=NO)', () => {
    const clearAirway = run(['YES', 'NO', 'YES']);
    expect(clearAirway.prompts).toEqual([P.HELMET, P.Q4]);
    const compromisedAirway = run(['NO', 'NO', 'YES']);
    expect(compromisedAirway.prompts).toEqual([P.HELMET, P.RECOVERY_POSITION, P.Q4]);
    expect(textFor(P.HELMET, 'en').toLowerCase()).toContain('not remove the helmet');
  });
});

describe('catalog lock (R-01)', () => {
  it('every FSM node resolves in all 4 languages; entries are frozen', () => {
    for (const e of BUILTIN_ENTRIES) {
      const r = CATALOG.get(e.id);
      expect(r, e.id).toBeDefined();
      expect(Object.isFrozen(r)).toBe(true);
      for (const l of LANGS) expect(textFor(e.id, l).trim().length).toBeGreaterThan(0);
    }
  });

  it('every prompt the FSM can ever emit is a catalog id (exhaustive over 4^6 inputs)', () => {
    const inputs: Input[] = ['YES', 'NO', 'REPEAT', 'UNCLEAR'];
    const emitted = new Set<string>();
    const walk = (s: ReturnType<typeof initialState>, depth: number) => {
      s.prompts.forEach((p) => emitted.add(p));
      if (depth > 0) for (const i of inputs) walk(step(s, i), depth - 1);
    };
    walk(initialState(), 6);
    for (const id of emitted) expect(CATALOG.has(id), id).toBe(true);
    expect(emitted.has(P.HANDOVER)).toBe(true);
  });

  it('when the locked catalog exists, the shipped text is byte-identical to it', () => {
    if (!existsSync(LOCKED_PATH)) return;
    const lockedDoc = JSON.parse(readFileSync(LOCKED_PATH, 'utf8')) as { prompts: Record<string, { text: Record<string, string> }> };
    expect(CATALOG_INFO.lockedPresent).toBe(true);
    expect(CATALOG_INFO.lockedNodes).toBe(CATALOG_INFO.totalNodes);
    for (const [id, e] of CATALOG) {
      expect(e.source).toBe('locked');
      for (const l of LANGS) expect(e.text[l]).toBe(lockedDoc.prompts[id]?.text[l]);
    }
  });

  it('throws instead of inventing text for unknown ids', () => {
    expect(() => textFor('FREEFORM_LLM_ADVICE', 'en')).toThrow(/R-01/);
  });
});
