/**
 * Deterministic yes/no/repeat lexicon for hands-free mode (or/ta/hi/en + romanised code-mix).
 * Output is only ever YES / NO / REPEAT / UNCLEAR for the current question — never text.
 * Negatives are checked first so "ji nahin" / "illai aama?" resolve to NO.
 */
export type Slot = 'YES' | 'NO' | 'REPEAT' | 'UNCLEAR';

const LATIN = {
  NO: ['no', 'nope', 'nah', 'na', 'naa', 'nahi', 'nahin', 'nai', 'naahin', 'illai', 'illa', 'venam', 'vendam', 'not'],
  YES: ['yes', 'yeah', 'yep', 'haan', 'han', 'ha', 'haa', 'hau', 'ji', 'agyan', 'ajna', 'aama', 'aamaa', 'aamam', 'ama', 'sari', 'seri', 'ok', 'okay'],
  REPEAT: ['repeat', 'again', 'phir', 'dobara', 'puni', 'marupadi', 'thirumba', 'what'],
};

const INDIC = {
  NO: ['ନାହିଁ', 'ନାଇଁ', 'ନା', 'இல்லை', 'இல்ல', 'வேண்டாம்', 'नहीं', 'नही', 'ना'],
  YES: ['ହଁ', 'ହଉ', 'ଆଜ୍ଞା', 'ஆமாம்', 'ஆமா', 'ஆம்', 'சரி', 'हाँ', 'हां', 'जी'],
  REPEAT: ['ପୁଣି', 'மறுபடி', 'திரும்ப', 'फिर से', 'दोबारा'],
};

export function normalise(t: string): string {
  return t.toLowerCase().normalize('NFC').replace(/[.,!?।॥"']/g, ' ').replace(/\s+/g, ' ').trim();
}

function hit(text: string, tokens: Set<string>, slot: keyof typeof LATIN): boolean {
  return LATIN[slot].some((w) => tokens.has(w)) || INDIC[slot].some((w) => text.includes(w));
}

export function classifyUtterance(raw: string): Slot {
  const text = normalise(raw);
  if (!text) return 'UNCLEAR';
  const tokens = new Set(text.split(' '));
  if (hit(text, tokens, 'REPEAT')) return 'REPEAT';
  if (hit(text, tokens, 'NO')) return 'NO';
  if (hit(text, tokens, 'YES')) return 'YES';
  return 'UNCLEAR';
}
