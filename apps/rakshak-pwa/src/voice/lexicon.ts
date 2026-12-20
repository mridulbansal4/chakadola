/**
 * Deterministic yes/no/repeat lexicon for hands-free mode (or/ta/hi/en + romanised code-mix).
 * Output is only ever YES / NO / REPEAT / UNCLEAR for the current question — never text.
 * Negatives are checked first so "ji nahin" / "illai aama?" resolve to NO.
 */
export type Slot = 'YES' | 'NO' | 'REPEAT' | 'UNCLEAR';

const LATIN = {
  NO: [
    'no',
    'nope',
    'nah',
    'na',
    'naa',
    'nahi',
    'nahin',
    'nai',
    'nain',
    'naahin',
    'illai',
    'illa',
    'venam',
    'vendam',
    'not',
    'not breathing',
    'niswas neuni',
  ],
  YES: [
    'yes',
    'yeah',
    'yep',
    'haan',
    'han',
    'ha',
    'haa',
    'hau',
    'ji',
    'agyan',
    'ajna',
    'aama',
    'aamaa',
    'aamam',
    'ama',
    'sari',
    'seri',
    'ok',
    'okay',
    'behosh',
    'rakta baharuchi',
  ],
  REPEAT: ['repeat', 'again', 'phir', 'dobara', 'puni', 'au thare', 'aau thare', 'puni thare', 'marupadi', 'thirumba', 'what'],
};

const INDIC = {
  NO: [
    'ନାହିଁ',
    'ନାଇଁ',
    'ନା',
    'ନିଶ୍ୱାସ ନେଉନି',
    'ନିଶ୍ୱାସ ଚାଲୁନି',
    'இல்லை',
    'இல்ல',
    'வேண்டாம்',
    'மூச்சு விடவில்லை',
    'नहीं',
    'नही',
    'ना',
    'साँस नहीं',
  ],
  YES: [
    'ହଁ',
    'ହଉ',
    'ଆଜ୍ଞା',
    'ରକ୍ତ ବାହାରୁଛି',
    'ବେହୋସ୍',
    'ଅଚେତ',
    'ଫସି ଅଛି',
    'ଫସିଯାଇଛନ୍ତି',
    'ஆமாம்',
    'ஆமா',
    'ஆம்',
    'சரி',
    'ரத்தம் வருகிறது',
    'மயக்கம்',
    'हाँ',
    'हां',
    'जी',
    'खून बह रहा',
    'बेहोश',
    'फँसा',
  ],
  REPEAT: ['ପୁଣି', 'ଆଉ ଥରେ', 'ଆଉଥରେ', 'ପୁଣି ଥରେ', 'மறுபடி', 'திரும்ப', 'மீண்டும்', 'फिर से', 'दोबारा'],
};

const CANCEL_PHRASES = [
  'cancel',
  'safe',
  'i am safe',
  'im safe',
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

export function normalise(t: string): string {
  return t.toLowerCase().normalize('NFC').replace(/[.,!?।॥"']/g, ' ').replace(/\s+/g, ' ').trim();
}

function hit(text: string, tokens: Set<string>, slot: keyof typeof LATIN): boolean {
  return (
    LATIN[slot].some((w) => (w.includes(' ') ? text.includes(w) : tokens.has(w))) ||
    INDIC[slot].some((w) => text.includes(w))
  );
}

/** Hands-free voice cancel check for the 15 s R-08 crash countdown window. */
export function isCancelUtterance(raw: string): boolean {
  const text = normalise(raw);
  if (!text) return false;
  const tokens = new Set(text.split(' '));
  if (CANCEL_PHRASES.some((w) => (w.includes(' ') ? text.includes(w) : tokens.has(w) || text.includes(w)))) {
    return true;
  }
  return hit(text, tokens, 'NO');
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
