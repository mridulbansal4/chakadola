/**
 * UI chrome strings (labels only — NOT clinical content; clinical text comes exclusively from the
 * locked ATLS catalog). Odia / Tamil / Hindi labels pending native-speaker review.
 */
import type { Lang } from '../clinical/atls_offline';

export const LANG_LABEL: Record<Lang, string> = { or: 'ଓଡ଼ିଆ', ta: 'தமிழ்', hi: 'हिन्दी', en: 'English' };

export type StringKey = 'yes' | 'no' | 'repeat' | 'call108' | 'cancel' | 'start' | 'question' | 'handover';

const S: Record<StringKey, Record<Lang, string>> = {
  yes: { or: 'ହଁ', ta: 'ஆம்', hi: 'हाँ', en: 'Yes' },
  no: { or: 'ନା', ta: 'இல்லை', hi: 'नहीं', en: 'No' },
  repeat: { or: 'ପୁଣି ଶୁଣନ୍ତୁ', ta: 'மீண்டும் கேள்', hi: 'फिर से सुनें', en: 'Repeat prompt' },
  call108: { or: '108 ଆମ୍ବୁଲାନ୍ସ କଲ୍', ta: '108 அழைப்பு', hi: '108 कॉल करें', en: 'Call 108' },
  cancel: {
    or: 'ମୁଁ ସୁରକ୍ଷିତ ଅଛି — ବାତିଲ୍ କରନ୍ତୁ',
    ta: 'நான் பாதுகாப்பாக உள்ளேன் — ரத்து',
    hi: 'मैं सुरक्षित हूँ — SOS रद्द करें',
    en: 'I am safe — cancel SOS',
  },
  start: { or: 'ସହାୟତା ଆରମ୍ଭ କରନ୍ତୁ', ta: 'உதவியைத் தொடங்கு', hi: 'मदद शुरू करें', en: 'Start first-aid coach' },
  question: { or: 'ପ୍ରଶ୍ନ', ta: 'கேள்வி', hi: 'प्रश्न', en: 'Question' },
  handover: { or: 'ହସ୍ତାନ୍ତର ପ୍ରସ୍ତୁତ', ta: 'ஒப்படைப்பு தயார்', hi: 'हैंडओवर तैयार', en: 'Handover ready' },
};

export const t = (k: StringKey, lang: Lang): string => S[k][lang];
