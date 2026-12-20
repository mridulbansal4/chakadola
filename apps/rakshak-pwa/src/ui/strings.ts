/**
 * UI chrome strings (labels only — NOT clinical content; clinical text comes exclusively from the
 * locked ATLS catalog). Enforces standard 0–9 emergency numerals across all 4 scripts (LOCALIZATION.md).
 */
import type { Lang } from '../clinical/atls_offline';

export const LANG_LABEL: Record<Lang, string> = { or: 'ଓଡ଼ିଆ', ta: 'தமிழ்', hi: 'हिन्दी', en: 'English' };

export type StringKey =
  | 'tabSos'
  | 'tabCoach'
  | 'tabRahveer'
  | 'yes'
  | 'no'
  | 'repeat'
  | 'call108'
  | 'cancel'
  | 'start'
  | 'question'
  | 'handover'
  | 'sosArmed'
  | 'sirenActive'
  | 'crashDetected'
  | 'countdownSub'
  | 'voiceCancelHint'
  | 'crashTitle'
  | 'crashDesc'
  | 'startSensing'
  | 'stopSensing'
  | 'reportCrashNow'
  | 'judgeTitle'
  | 'judgeDesc'
  | 'simCrash'
  | 'simPothole'
  | 'simDrop'
  | 'sendSms112'
  | 'testSmsGateway'
  | 'coachTitle'
  | 'coachDesc'
  | 'stepAirway'
  | 'stepBleeding'
  | 'stepConscious'
  | 'stepEntrapped'
  | 'answerByVoice'
  | 'stopListening'
  | 'rahveerTitle'
  | 'rahveerDesc'
  | 'createAnonKey'
  | 'emtPassTitle'
  | 'simEmtSign'
  | 'claimTitle'
  | 'signAndClaim'
  | 'forgetKey';

const S: Record<StringKey, Record<Lang, string>> = {
  tabSos: { or: 'ଜରୁରୀ SOS', ta: 'விபத்து SOS', hi: 'दुर्घटना SOS', en: 'Crash SOS' },
  tabCoach: { or: 'ସହାୟତା', ta: 'உதவி', hi: 'सहायता', en: 'Coach' },
  tabRahveer: { or: 'ରାହ-ବୀର', ta: 'ரா-வீர்', hi: 'राह-वीर', en: 'Rah-Veer' },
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
  sosArmed: {
    or: 'ସ୍ୱୟଂଚାଳିତ SOS ସକ୍ରିୟ',
    ta: 'தானியங்கி SOS தயார்',
    hi: 'स्वचालित SOS सक्रिय',
    en: 'Automatic SOS armed',
  },
  sirenActive: {
    or: 'R-08 · 105 dB ସାଇରନ୍ ଓ କମ୍ପନ ସକ୍ରିୟ',
    ta: 'R-08 · 105 dB சைரன் + அதிர்வு',
    hi: 'R-08 · 105 dB सायरन व कंपन सक्रिय',
    en: 'R-08 · 105 dB siren + haptic active',
  },
  crashDetected: {
    or: 'ଦୁର୍ଘଟଣା ଧକ୍କା ଚିହ୍ନଟ ହୋଇଛି',
    ta: 'விபத்து மோதல் கண்டறியப்பட்டது',
    hi: 'दुर्घटना की टक्कर पहचानी गई',
    en: 'Crash impact detected',
  },
  countdownSub: {
    or: 'ସମୟ ଶୂନ ହେଲେ 108 ଆମ୍ବୁଲାନ୍ସ ଓ 112 କୁ GPS ପଠାଯିବ',
    ta: 'நேரம் முடிந்ததும் 108 மற்றும் 112 க்கு GPS அனுப்பப்படும்',
    hi: 'समय शून्य होने पर 108 एम्बुलेंस और 112 को GPS भेजा जाएगा',
    en: '108 ambulance and 112 control receive GPS kinematics when the timer hits zero',
  },
  voiceCancelHint: {
    or: 'କିମ୍ବା କୁହନ୍ତୁ: “ମୁଁ ସୁରକ୍ଷିତ” / “ବାତିଲ୍”',
    ta: 'அல்லது “ரத்து” என்று சொல்லுங்கள்',
    hi: 'या बोलें: “मैं सुरक्षित हूँ” / “रद्द करें”',
    en: 'Or say “I am safe” or “Cancel” hands-free',
  },
  crashTitle: {
    or: 'ଏଜ୍ ଦୁର୍ଘଟଣା ଚିହ୍ନଟ',
    ta: 'விபத்து உணரி',
    hi: 'एज दुर्घटना संसूचक',
    en: 'Edge crash detector',
  },
  crashDesc: {
    or: 'ଗାତ ଓ ସ୍ପିଡ୍-ବ୍ରେକର୍ ଛାଡ଼ି ପ୍ରକୃତ ଧକ୍କା ଚିହ୍ନଟ କରେ',
    ta: 'பள்ளங்களைத் தவிர்த்து உண்மையான மோதலைக் கண்டறியும்',
    hi: 'गड्ढों को छोड़कर वास्तविक टक्कर पहचानता है',
    en: 'On-device IMU and acoustic crash gate rejecting potholes',
  },
  startSensing: {
    or: 'ଲାଇଭ୍ ସେନ୍ସିଂ ଆରମ୍ଭ',
    ta: 'நேரடி உணர்தல் தொடங்கு',
    hi: 'लाइव सेंसिंग शुरू करें',
    en: 'Start live sensing',
  },
  stopSensing: {
    or: 'ସେନ୍ସିଂ ବନ୍ଦ କରନ୍ତୁ',
    ta: 'உணர்தலை நிறுத்து',
    hi: 'सेंसिंग बंद करें',
    en: 'Stop live sensing',
  },
  reportCrashNow: {
    or: 'ତୁରନ୍ତ ଦୁର୍ଘଟଣା ଜଣାନ୍ତୁ',
    ta: 'இப்போதே விபத்தை அறிவி',
    hi: 'तुरंत दुर्घटना रिपोर्ट करें',
    en: 'Report crash now',
  },
  judgeTitle: {
    or: 'ସିନ୍ଥେଟିକ୍ ଟ୍ରେସ୍ ପରୀକ୍ଷା',
    ta: 'மாதிரி அலை சோதனை',
    hi: 'सिंथेटिक ट्रेस परीक्षण',
    en: 'Judge synthetic trace',
  },
  judgeDesc: {
    or: 'ଧକ୍କା ବନାମ ଗାତ ତରଙ୍ଗକୁ ଲାଇଭ୍ ଗେଟ୍‌ରେ ଚଲାନ୍ତୁ',
    ta: 'மோதல் மற்றும் பள்ள அலைகளை நேரடியாகச் சோதிக்கவும்',
    hi: 'टक्कर बनाम गड्ढे के तरंगों का लाइव परीक्षण करें',
    en: 'Replay collision vs pothole waveforms on the live classifier',
  },
  simCrash: {
    or: 'ଦୁର୍ଘଟଣା ପରୀକ୍ଷା',
    ta: 'மோதல் சோதனை',
    hi: 'दुर्घटना सिमुलेट करें',
    en: 'Simulate crash',
  },
  simPothole: {
    or: 'ଗାତ ପରୀକ୍ଷା',
    ta: 'பள்ளம் சோதனை',
    hi: 'गड्ढा सिमुलेट करें',
    en: 'Simulate pothole',
  },
  simDrop: {
    or: 'ଫୋନ୍ ଖସିବା ପରୀକ୍ଷା',
    ta: 'போன் விழுதல் சோதனை',
    hi: 'फ़ोन गिरना सिमुलेट करें',
    en: 'Simulate phone drop',
  },
  sendSms112: {
    or: '112 କୁ SMS ପଠାନ୍ତୁ',
    ta: '112 க்கு SMS அனுப்பு',
    hi: '112 पर SMS भेजें',
    en: 'Send SMS to 112',
  },
  testSmsGateway: {
    or: '2G SMS ଗେଟୱେ ପରୀକ୍ଷା (API-03)',
    ta: '2G SMS நுழைவாயில் சோதனை (API-03)',
    hi: '2G SMS गेटवे परीक्षण (API-03)',
    en: 'Test 2G SMS gateway (API-03)',
  },
  coachTitle: {
    or: 'ପ୍ଲାଟିନମ୍-10 ଭଏସ୍ ସହାୟକ',
    ta: 'பிளாட்டினம்-10 குரல் வழிகாட்டி',
    hi: 'प्लैटिनम-10 वॉइस कोच',
    en: 'Platinum-10 voice coach',
  },
  coachDesc: {
    or: '4ଟି ଲକ୍ ହୋଇଥିବା ATLS ପ୍ରଶ୍ନ — ଶୂନ ମୁକ୍ତ AI',
    ta: '4 பூட்டப்பட்ட ATLS கேள்விகள் — இலவச AI இல்லை',
    hi: '4 लॉक किए गए ATLS चरण — शून्य मुक्त AI',
    en: '4 locked ATLS voice checkpoints — zero free-form AI',
  },
  stepAirway: { or: 'ଶ୍ୱାସପଥ', ta: 'மூச்சு', hi: 'श्वासमार्ग', en: 'Airway' },
  stepBleeding: { or: 'ରକ୍ତସ୍ରାବ', ta: 'ரத்தம்', hi: 'रक्तस्राव', en: 'Bleeding' },
  stepConscious: { or: 'ଚେତନା', ta: 'நினைவு', hi: 'चेतना', en: 'Conscious' },
  stepEntrapped: { or: 'ଫସିରହିବା', ta: 'சிக்கல்', hi: 'फँसाव', en: 'Entrapped' },
  answerByVoice: {
    or: 'କଣ୍ଠରେ ଉତ୍ତର ଦିଅନ୍ତୁ',
    ta: 'குரலில் பதிலளி',
    hi: 'आवाज़ से उत्तर दें',
    en: 'Answer by voice',
  },
  stopListening: {
    or: 'ଶୁଣିବା ବନ୍ଦ କରନ୍ତୁ',
    ta: 'கேட்பதை நிறுத்து',
    hi: 'सुनना बंद करें',
    en: 'Stop listening',
  },
  rahveerTitle: {
    or: 'ରାହ-ବୀର ପ୍ରମାଣ ପତ୍ର',
    ta: 'ரா-வீர் சான்று அட்டை',
    hi: 'राह-वीर प्रमाण पास',
    en: 'Rah-Veer pass',
  },
  rahveerDesc: {
    or: 'ପ୍ରତି ଘଟଣା ପାଇଁ ଅଜ୍ଞାତ Ed25519 ଚାବି — କେବଳ SHA-256(pk_B) ରହେ',
    ta: 'சம்பவத்திற்கான Ed25519 விசை — SHA-256(pk_B) மட்டுமே பதிவாகும்',
    hi: 'प्रति-घटना अनाम Ed25519 कुंजी — केवल SHA-256(pk_B) दर्ज होता है',
    en: 'Per-incident Ed25519 keypair — logs only SHA-256(pk_B) with zero PII',
  },
  createAnonKey: {
    or: 'ମୋର ଅଜ୍ଞାତ ଚାବି ତିଆରି କରନ୍ତୁ',
    ta: 'அடையாளமில்லா விசையை உருவாக்கு',
    hi: 'मेरी अनाम कुंजी बनाएँ',
    en: 'Create my anonymous key',
  },
  emtPassTitle: {
    or: '108 EMT ହସ୍ତାନ୍ତର QR',
    ta: '108 EMT ஒப்படைப்பு QR',
    hi: '108 EMT हैंडओवर QR',
    en: '108 EMT handover pass',
  },
  simEmtSign: {
    or: '108 EMT ପ୍ରତି-ସ୍ୱାକ୍ଷର ପରୀକ୍ଷା (API-12)',
    ta: '108 EMT கையொப்ப சோதனை (API-12)',
    hi: '108 EMT प्रति-हस्ताक्षर सिमुलेट करें (API-12)',
    en: 'Simulate 108 EMT countersign (API-12)',
  },
  claimTitle: {
    or: '₹25,000 ରାହ-ବୀର ପୁରସ୍କାର ଦାବି',
    ta: '₹25,000 ரா-வீர் ஊக்கத்தொகை கோரல்',
    hi: '₹25,000 राह-वीर सम्मान दावा',
    en: 'Claim ₹25,000 Rah-Veer DBT',
  },
  signAndClaim: {
    or: 'ସ୍ୱାକ୍ଷର କରି ₹25,000 ଦାବି କରନ୍ତୁ',
    ta: 'கையொப்பமிட்டு ₹25,000 கோருங்கள்',
    hi: 'हस्ताक्षर करें और ₹25,000 दावा करें',
    en: 'Sign and claim ₹25,000',
  },
  forgetKey: {
    or: 'ମୋର ଅଜ୍ଞାତ ଚାବି ଲିଭାନ୍ତୁ',
    ta: 'என் விசையை அழி',
    hi: 'मेरी अनाम कुंजी मिटाएँ',
    en: 'Forget my anonymous key',
  },
};

export const t = (k: StringKey, lang: Lang): string => S[k][lang];
