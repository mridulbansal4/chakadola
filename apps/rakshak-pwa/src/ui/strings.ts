/**
 * UI chrome strings (labels only — NOT clinical content; clinical text comes exclusively from the
 * locked ATLS catalog). Odia / Tamil / Hindi labels pending native-speaker review.
 */
import type { Lang } from '../clinical/atls_offline';

export const LANG_LABEL: Record<Lang, string> = { or: 'ଓଡ଼ିଆ', ta: 'தமிழ்', hi: 'हिन्दी', en: 'English' };

type Key = 'yes' | 'no' | 'repeat' | 'cancel' | 'start' | 'question';

const S: Record<Key, Record<Lang, string>> = {
  yes: { or: 'ହଁ', ta: 'ஆம்', hi: 'हाँ', en: 'Yes' },
  no: { or: 'ନା', ta: 'இல்லை', hi: 'नहीं', en: 'No' },
  repeat: { or: 'ପୁଣି ଶୁଣନ୍ତୁ', ta: 'மீண்டும்', hi: 'फिर से', en: 'Repeat' },
  cancel: { or: 'ମୁଁ ଠିକ୍ ଅଛି — ବାତିଲ୍', ta: 'நான் நலம் — ரத்து', hi: 'मैं ठीक हूँ — रद्द करें', en: "I'm OK — cancel" },
  start: { or: 'ସହାୟତା ଆରମ୍ଭ କରନ୍ତୁ', ta: 'உதவியைத் தொடங்கு', hi: 'मदद शुरू करें', en: 'Start first-aid coach' },
  question: { or: 'ପ୍ରଶ୍ନ', ta: 'கேள்வி', hi: 'प्रश्न', en: 'Question' },
};

export const t = (k: Key, lang: Lang): string => S[k][lang];
