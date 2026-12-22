/**
 * Deterministic yes/no/repeat lexicon for hands-free mode (or/ta/hi/en + romanised code-mix).
 * Output is only ever YES / NO / REPEAT / UNCLEAR for the current question - never text.
 * Symptom keywords are strictly scoped to their matching ATLS question node so e.g. "ବେହୋସ୍"
 * ("unconscious") can never invert Q1_AIRWAY ("breathing normally?").
 */
export type Slot = 'YES' | 'NO' | 'REPEAT' | 'UNCLEAR';

const LATIN = {
  NO: ['no', 'nope', 'nah', 'na', 'naa', 'nahi', 'nahin', 'nai', 'nain', 'naahin', 'illai', 'illa', 'venam', 'vendam', 'not'],
  YES: ['yes', 'yeah', 'yep', 'haan', 'han', 'ha', 'haa', 'hau', 'ji', 'agyan', 'ajna', 'aama', 'aamaa', 'aamam', 'ama', 'sari', 'seri', 'ok', 'okay'],
  REPEAT: ['repeat', 'again', 'phir', 'dobara', 'puni', 'au thare', 'aau thare', 'puni thare', 'marupadi', 'thirumba', 'what'],
};

const INDIC = {
  NO: ['ନାହିଁ', 'ନାଇଁ', 'ନା', 'இல்லை', 'இல்ல', 'வேண்டாம்', 'नहीं', 'नही', 'ना'],
  YES: ['ହଁ', 'ହଉ', 'ଆଜ୍ଞା', 'ஆமாம்', 'ஆமா', 'ஆம்', 'சரி', 'हाँ', 'हां', 'जी'],
  REPEAT: ['ପୁଣି', 'ଆଉ ଥରେ', 'ଆଉଥରେ', 'ପୁଣି ଥରେ', 'மறுபடி', 'திரும்ப', 'மீண்டும்', 'फिर से', 'दोबारा'],
};

/** Question-scoped symptom phrases: never evaluated outside their owning ATLS node. */
const NODE_SYMPTOMS: Record<string, Partial<Record<'YES' | 'NO', readonly string[]>>> = {
  Q1_AIRWAY: {
    NO: ['not breathing', 'niswas neuni', 'ନିଶ୍ୱାସ ନେଉନି', 'ନିଶ୍ୱାସ ଚାଲୁନି', 'மூச்சு விடவில்லை', 'साँस नहीं'],
  },
  Q2_HEMORRHAGE: {
    YES: ['rakta baharuchi', 'ରକ୍ତ ବାହାରୁଛି', 'खून बह रहा', 'ரத்தம் வருகிறது'],
  },
  Q3_UNCONSCIOUS: {
    YES: ['behosh', 'unconscious', 'ବେହୋସ୍', 'ଅଚେତ', 'बेहोश', 'மயக்கம்'],
  },
  Q4_ENTRAPPED: {
    YES: ['trapped', 'ଫସି ଅଛି', 'ଫସିଯାଇଛନ୍ତି', 'फँसा', 'சிக்கி'],
  },
};

const CANCEL_PHRASES = [
  'cancel',
  'i am safe',
  'im safe',
  'safe',
  'false alarm',
  'surakshita',
  'batil',
  'rathu',
  'radd',
  'ସୁରକ୍ଷିତ',
  'ବାତିଲ୍',
  'ବାତିଲ',
  'ମୁଁ ଠିକ୍',
  'ரத்து',
  'பாதுகாப்பாக',
  'रद्द',
  'सुरक्षित',
  'ठीक हूँ',
];

const CANCEL_NEGATION_TOKENS = new Set([
  'not',
  'no',
  'dont',
  'never',
  'unsafe',
  'help',
  'nahi',
  'nahin',
  'na',
  'nai',
  'nain',
  'illai',
  'illa',
  'mat',
]);

const CANCEL_NEGATION_SUBSTRINGS = [
  'do not',
  'ନାହିଁ',
  'ନାଇଁ',
  'ନା',
  'ଜମା',
  'ବଞ୍ଚାଅ',
  'ନିଶ୍ୱାସ ନେଉନି',
  'இல்லை',
  'இல்ல',
  'வேண்டாம்',
  'உதவி',
  'மூச்சு விடவில்லை',
  'नहीं',
  'नही',
  'ना',
  'मत',
  'बचाओ',
  'साँस नहीं',
];

export function normalise(t: string): string {
  return t.toLowerCase().normalize('NFC').replace(/[.,!?।॥"'’]/g, '').replace(/\s+/g, ' ').trim();
}

function hit(text: string, tokens: Set<string>, slot: keyof typeof LATIN): boolean {
  return (
    LATIN[slot].some((w) => (w.includes(' ') ? text.includes(w) : tokens.has(w))) ||
    INDIC[slot].some((w) => text.includes(w))
  );
}

export function classifyUtterance(raw: string, currentNode?: string): Slot {
  const text = normalise(raw);
  if (!text) return 'UNCLEAR';
  const tokens = new Set(text.split(' '));
  if (hit(text, tokens, 'REPEAT')) return 'REPEAT';
  if (currentNode && NODE_SYMPTOMS[currentNode]) {
    const scoped = NODE_SYMPTOMS[currentNode];
    if (scoped.NO?.some((p) => (p.includes(' ') ? text.includes(p) : tokens.has(p) || text.includes(p)))) return 'NO';
    if (scoped.YES?.some((p) => (p.includes(' ') ? text.includes(p) : tokens.has(p) || text.includes(p)))) return 'YES';
  }
  if (hit(text, tokens, 'NO')) return 'NO';
  if (hit(text, tokens, 'YES')) return 'YES';
  return 'UNCLEAR';
}

/**
 * Hands-free voice cancel check for the 15 s R-08 crash countdown window.
 * Strictly requires an explicit cancel/safe phrase AND zero negation/distress co-occurrence
 * (so "No, help!", "I am not safe!", or "ନିଶ୍ୱାସ ନେଉନି" NEVER cancels SOS).
 */
export function isCancelUtterance(raw: string): boolean {
  const text = normalise(raw);
  if (!text) return false;
  const tokens = new Set(text.split(' '));
  for (const neg of CANCEL_NEGATION_TOKENS) {
    if (tokens.has(neg)) return false;
  }
  if (CANCEL_NEGATION_SUBSTRINGS.some((sub) => text.includes(sub))) {
    return false;
  }
  return CANCEL_PHRASES.some((w) => (w.includes(' ') ? text.includes(w) : tokens.has(w) || text.includes(w)));
}
