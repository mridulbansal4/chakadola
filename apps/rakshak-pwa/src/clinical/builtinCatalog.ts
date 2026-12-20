/**
 * Built-in fallback ATLS catalog (R-01): a frozen SNAPSHOT of the needed subset of the locked
 * ai/prompts/atls_protocol.json v1.0.0 (CHAKADOLA_ATLS_PROTOCOL). At build, scripts/sync-assets.mjs
 * bundles the current locked file and it overrides these entries id-by-id, so the shipped offline
 * catalog is always the locked one; this snapshot only guarantees a working offline coach if the
 * locked file is absent. Same ids as the orchestrator so API-04 prompt ids match.
 * Review status: PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW — Odia / Tamil / Hindi strings are
 * pending native-speaker + clinician review. Nothing here is generated at runtime.
 */
export const LANGS = ['or', 'ta', 'hi', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type LangText = Record<Lang, string>;

export type NodeKind = 'safety' | 'question' | 'action' | 'clarify' | 'handover';

export interface CatalogEntry {
  id: string;
  kind: NodeKind;
  text: LangText;
}

export const BUILTIN_CATALOG_VERSION = 'builtin-snapshot-1.0.0';

export const BUILTIN_ENTRIES: readonly CatalogEntry[] = [
  {
    id: "ATLS_START_SCENE_SAFETY",
    kind: "safety",
    text: {
      or: "ସାହାଯ୍ୟ ଆସୁଛି। ପ୍ରଥମେ ନିଶ୍ଚିତ କରନ୍ତୁ ଯେ ଆପଣ ଗାଡ଼ି ଚଳାଚଳରୁ ସୁରକ୍ଷିତ ଅଛନ୍ତି। ପ୍ରତ୍ୟେକ ପ୍ରଶ୍ନର ଉତ୍ତର ହଁ କିମ୍ବା ନା ରେ ଦିଅନ୍ତୁ।",
      ta: "உதவி வந்துகொண்டிருக்கிறது. முதலில் நீங்கள் வாகனப் போக்குவரத்திலிருந்து பாதுகாப்பாக இருப்பதை உறுதி செய்யுங்கள். ஒவ்வொரு கேள்விக்கும் ஆம் அல்லது இல்லை என்று பதில் சொல்லுங்கள்.",
      hi: "मदद आ रही है। पहले ध्यान रखें कि आप ट्रैफ़िक से सुरक्षित हैं। हर सवाल का जवाब हाँ या ना में दें।",
      en: "Help is coming. First make sure you are safe from traffic. Answer each question with yes or no.",
    },
  },
  {
    id: "ATLS_Q1_AIRWAY",
    kind: "question",
    text: {
      or: "ପ୍ରଶ୍ନ ୧: ବ୍ୟକ୍ତି ଜଣକ ଘଡ଼ଘଡ଼ କିମ୍ବା ଘୁଙ୍ଗୁଡ଼ି ଶବ୍ଦ ବିନା ସ୍ୱାଭାବିକ ଭାବରେ ନିଶ୍ୱାସ ନେଉଛନ୍ତି କି?",
      ta: "கேள்வி 1: அவர் கொர்கொர் அல்லது குறட்டை சத்தம் இல்லாமல் சாதாரணமாக மூச்சு விடுகிறாரா?",
      hi: "सवाल 1: क्या व्यक्ति सामान्य रूप से साँस ले रहा है, बिना घरघराहट या खर्राटे जैसी आवाज़ के?",
      en: "Question 1: Is the person breathing normally, without gurgling or snoring sounds?",
    },
  },
  {
    id: "ATLS_ACT_JAW_THRUST",
    kind: "action",
    text: {
      or: "ମୁଣ୍ଡକୁ ପଛକୁ ଝୁକାନ୍ତୁ ନାହିଁ। ଥୋଡ଼ି ହାଡ଼ର କୋଣ ପଛରେ ଆଙ୍ଗୁଠି ରଖି ଥୋଡ଼ିକୁ ଧୀରେ ଆଗକୁ ଠେଲନ୍ତୁ, ଯେପରି ନିଶ୍ୱାସ ବାଟ ଖୋଲିବ। ବେକକୁ ସ୍ଥିର ରଖନ୍ତୁ।",
      ta: "தலையைப் பின்னால் சாய்க்காதீர்கள். தாடையின் மூலைகளுக்குப் பின்னால் விரல்களை வைத்து, மூச்சுப் பாதை திறக்க தாடையை மெதுவாக முன்னோக்கித் தள்ளுங்கள். கழுத்தை அசைக்காமல் வையுங்கள்.",
      hi: "सिर को पीछे न झुकाएँ। जबड़े के कोनों के पीछे उँगलियाँ रखकर जबड़े को धीरे से आगे की ओर धकेलें ताकि साँस का रास्ता खुले। गर्दन को स्थिर रखें।",
      en: "Do not tilt the head back. Place your fingers behind the angles of the jaw and gently push the jaw forward to open the airway. Keep the neck still.",
    },
  },
  {
    id: "ATLS_Q2_HEMORRHAGE",
    kind: "question",
    text: {
      or: "ପ୍ରଶ୍ନ ୨: କୌଣସି କ୍ଷତରୁ ରକ୍ତ ଜୋରରେ ଛିଟିକି ବାହାରୁଛି କିମ୍ବା ବହୁତ ବହୁଛି କି?",
      ta: "கேள்வி 2: ஏதாவது காயத்திலிருந்து ரத்தம் பீறிட்டு அல்லது அதிகமாகக் கொட்டுகிறதா?",
      hi: "सवाल 2: क्या किसी घाव से खून तेज़ी से बह रहा है या फव्वारे की तरह निकल रहा है?",
      en: "Question 2: Is blood spurting or pouring heavily from any wound?",
    },
  },
  {
    id: "ATLS_ACT_DIRECT_PRESSURE",
    kind: "action",
    text: {
      or: "ରକ୍ତ ବାହାରୁଥିବା କ୍ଷତ ଉପରେ ସଫା କପଡ଼ାରେ ଜୋରରେ ଓ ଲଗାତାର ଚାପ ଦିଅନ୍ତୁ। ଦେଖିବା ପାଇଁ କପଡ଼ା ଉଠାନ୍ତୁ ନାହିଁ। ରକ୍ତ ଭିଜିଗଲେ ଉପରେ ଆଉ କପଡ଼ା ରଖି ଚାପ ଦେଉଥାନ୍ତୁ।",
      ta: "ரத்தம் வரும் காயத்தின் மீது சுத்தமான துணியால் உறுதியாகத் தொடர்ந்து அழுத்துங்கள். பார்ப்பதற்காகத் துணியை எடுக்காதீர்கள். ரத்தம் ஊறினால் மேலே இன்னொரு துணி வைத்து அழுத்திக்கொண்டே இருங்கள்.",
      hi: "खून बहते घाव पर साफ़ कपड़े से ज़ोर से और लगातार दबाएँ। देखने के लिए कपड़ा न हटाएँ। खून रिसे तो ऊपर और कपड़ा रखकर दबाते रहें।",
      en: "Press firmly and continuously on the bleeding wound with a clean cloth. Do not lift the cloth to check. If blood soaks through, add more cloth on top and keep pressing.",
    },
  },
  {
    id: "ATLS_Q3_UNCONSCIOUS",
    kind: "question",
    text: {
      or: "ପ୍ରଶ୍ନ ୩: ବ୍ୟକ୍ତି ଜଣକ ବେହୋସ୍ ଅଛନ୍ତି କିମ୍ବା ସାଡ଼ା ଦେଉନାହାନ୍ତି, କିମ୍ବା ତାଙ୍କ ମୁଣ୍ଡରେ ଜୋରରେ ଆଘାତ ଲାଗିଛି କି?",
      ta: "கேள்வி 3: அவர் மயக்கமாக அல்லது பதில் சொல்லாமல் இருக்கிறாரா, அல்லது தலையில் பலமாக அடிபட்டதா?",
      hi: "सवाल 3: क्या व्यक्ति बेहोश है या जवाब नहीं दे रहा, या उसके सिर पर ज़ोर से चोट लगी है?",
      en: "Question 3: Is the person unconscious or not responding, or did their head hit hard?",
    },
  },
  {
    id: "ATLS_ACT_DO_NOT_REMOVE_HELMET",
    kind: "safety",
    text: {
      or: "ହେଲମେଟ୍ ଜମା ଖୋଲନ୍ତୁ ନାହିଁ। ବେକକୁ ହଲାନ୍ତୁ ନାହିଁ କି ବଙ୍କା କରନ୍ତୁ ନାହିଁ। ଆମ୍ବୁଲାନ୍ସ ଦଳ ଆସିବା ପର୍ଯ୍ୟନ୍ତ ମୁଣ୍ଡକୁ ଦେହ ସହିତ ସିଧା ସ୍ଥିର ଧରି ରଖନ୍ତୁ।",
      ta: "ஹெல்மெட்டைக் கழற்றாதீர்கள். கழுத்தை அசைக்கவோ வளைக்கவோ வேண்டாம். ஆம்புலன்ஸ் குழு வரும் வரை தலையை உடலுக்கு நேராக அசையாமல் பிடித்திருங்கள்.",
      hi: "हेलमेट बिल्कुल न उतारें। गर्दन को न हिलाएँ, न मोड़ें। एम्बुलेंस टीम आने तक सिर को शरीर की सीध में स्थिर पकड़े रखें।",
      en: "Do not remove the helmet. Do not move or bend the neck. Hold the head still, in line with the body, until the ambulance team arrives.",
    },
  },
  {
    id: "ATLS_ACT_RECOVERY_POSITION",
    kind: "action",
    text: {
      or: "ଯଦି ବାନ୍ତି ହେଉଛି କିମ୍ବା ନିଶ୍ୱାସ ବାଟ ବନ୍ଦ ହେଉଛି, ମୁଣ୍ଡ, ବେକ ଓ ପିଠିକୁ ଗୋଟିଏ ସିଧାରେ ରଖି ପୂରା ଦେହକୁ ଏକାସାଙ୍ଗରେ କଡ଼ ଲେଉଟାନ୍ତୁ। ନଚେତ୍ ତାଙ୍କୁ ସ୍ଥିର ରଖନ୍ତୁ।",
      ta: "வாந்தி எடுத்தால் அல்லது மூச்சுப் பாதை அடைபட்டால், தலை, கழுத்து, முதுகு ஒரே நேர்கோட்டில் இருக்கும்படி முழு உடலையும் ஒன்றாக ஒருபக்கமாகத் திருப்புங்கள். இல்லையெனில் அசையாமல் வையுங்கள்.",
      hi: "अगर उल्टी हो रही है या साँस का रास्ता रुका है, तो सिर, गर्दन और पीठ को एक सीध में रखते हुए पूरे शरीर को एक साथ करवट दिलाएँ। वरना उन्हें स्थिर रहने दें।",
      en: "If they are vomiting or the airway is blocked, roll them onto their side as one unit, keeping the head, neck and back in a straight line. Otherwise keep them still.",
    },
  },
  {
    id: "ATLS_Q4_ENTRAPPED",
    kind: "question",
    text: {
      or: "ପ୍ରଶ୍ନ ୪: ବ୍ୟକ୍ତି ଜଣକ କୌଣସି ଗାଡ଼ି ଭିତରେ କିମ୍ବା ତଳେ ଫସି କିମ୍ବା ଚାପି ହୋଇ ରହିଛନ୍ତି କି?",
      ta: "கேள்வி 4: அவர் வாகனத்தின் உள்ளே அல்லது அடியில் சிக்கி அல்லது நசுங்கி இருக்கிறாரா?",
      hi: "सवाल 4: क्या व्यक्ति किसी वाहन के अंदर या नीचे फँसा या दबा हुआ है?",
      en: "Question 4: Is the person trapped or pinned inside or under a vehicle?",
    },
  },
  {
    id: "ATLS_ACT_DO_NOT_MOVE_ENTRAPPED",
    kind: "action",
    text: {
      or: "ବ୍ୟକ୍ତି ଜଣକଙ୍କୁ ଟାଣି ବାହାର କରନ୍ତୁ ନାହିଁ। କାଟିବା ଯନ୍ତ୍ର ଥିବା ଉଦ୍ଧାର ଦଳକୁ ଡକାଯାଇଛି। ତାଙ୍କୁ ସ୍ଥିର ରଖନ୍ତୁ ଓ ତାଙ୍କ ସହ କଥା ହେଉଥାନ୍ତୁ।",
      ta: "அவரை வெளியே இழுக்காதீர்கள். வெட்டும் கருவிகளுடன் மீட்புக் குழு அழைக்கப்பட்டுள்ளது. அவரை அசையாமல் வைத்து, அவரிடம் பேசிக்கொண்டே இருங்கள்.",
      hi: "व्यक्ति को खींचकर बाहर न निकालें। काटने के उपकरण वाली बचाव टीम बुलाई गई है। उन्हें स्थिर रखें और उनसे बात करते रहें।",
      en: "Do not pull the person out. A rescue team with cutting equipment has been requested. Keep them still and keep talking to them.",
    },
  },
  {
    id: "ATLS_ACT_DO_NOT_MOVE",
    kind: "safety",
    text: {
      or: "ନିଆଁ କିମ୍ବା ଅନ୍ୟ ତୁରନ୍ତ ବିପଦ ନ ଥିଲେ ବ୍ୟକ୍ତି ଜଣକଙ୍କୁ ହଲାନ୍ତୁ ନାହିଁ, ଉଠାନ୍ତୁ ନାହିଁ କି ବସାନ୍ତୁ ନାହିଁ। ମୁଣ୍ଡ ଓ ବେକକୁ ସ୍ଥିର ରଖନ୍ତୁ।",
      ta: "தீ அல்லது உடனடி ஆபத்து இல்லாவிட்டால் அவரை அசைக்கவோ, தூக்கவோ, உட்கார வைக்கவோ வேண்டாம். தலையையும் கழுத்தையும் அசையாமல் வையுங்கள்.",
      hi: "आग या किसी तात्कालिक ख़तरे के बिना व्यक्ति को न हिलाएँ, न उठाएँ, न बिठाएँ। सिर और गर्दन को स्थिर रखें।",
      en: "Do not move, lift or sit the person up unless there is fire or other immediate danger. Keep the head and neck still.",
    },
  },
  {
    id: "ATLS_ACT_NO_WATER_NO_MEDS",
    kind: "safety",
    text: {
      or: "ପାଟିରେ ପାଣି, ଖାଦ୍ୟ କିମ୍ବା କୌଣସି ଔଷଧ ଦିଅନ୍ତୁ ନାହିଁ। ତାଙ୍କର ଜରୁରୀ ଅସ୍ତ୍ରୋପଚାର ଆବଶ୍ୟକ ହୋଇପାରେ।",
      ta: "வாய் வழியாகத் தண்ணீர், உணவு அல்லது எந்த மருந்தும் கொடுக்காதீர்கள். அவருக்கு அவசர அறுவை சிகிச்சை தேவைப்படலாம்.",
      hi: "मुँह से पानी, खाना या कोई दवा न दें। उन्हें आपातकालीन ऑपरेशन की ज़रूरत हो सकती है।",
      en: "Do not give water, food or any medicine by mouth. They may need emergency surgery.",
    },
  },
  {
    id: "ATLS_ACT_FIRE_EVACUATE",
    kind: "safety",
    text: {
      or: "ନିଆଁ କିମ୍ବା ଇନ୍ଧନ ଲିକ୍ ହେଉଥିଲେ, ସୁରକ୍ଷିତ ହେଲେ ହିଁ, ବେକକୁ ଯଥାସମ୍ଭବ ସିଧା ରଖି ନିଜକୁ ଓ ବ୍ୟକ୍ତି ଜଣକଙ୍କୁ ଗାଡ଼ିଠାରୁ ଦୂରକୁ ନିଅନ୍ତୁ।",
      ta: "தீ அல்லது எரிபொருள் கசிவு இருந்தால், பாதுகாப்பாக இருந்தால் மட்டும், கழுத்தை முடிந்தவரை நேராக வைத்து, நீங்களும் அவரும் வாகனத்திலிருந்து விலகிச் செல்லுங்கள்.",
      hi: "आग या ईंधन रिसाव हो तो, सुरक्षित हो तभी, गर्दन को जितना हो सके सीधा रखते हुए खुद को और व्यक्ति को वाहन से दूर ले जाएँ।",
      en: "If there is fire or leaking fuel, move yourself and the person away from the vehicle only if it is safe to do so, keeping the neck as straight as possible.",
    },
  },
  {
    id: "ATLS_ACT_KEEP_WARM_WAIT",
    kind: "action",
    text: {
      or: "ବ୍ୟକ୍ତି ଜଣକଙ୍କୁ ସ୍ଥିର ଓ ଗରମ ରଖନ୍ତୁ। ତାଙ୍କୁ ଛାଡ଼ି ଯାଆନ୍ତୁ ନାହିଁ। ଆମ୍ବୁଲାନ୍ସ ବାଟରେ ଅଛି।",
      ta: "அவரை அசையாமலும் கதகதப்பாகவும் வையுங்கள். அவரைத் தனியே விட்டுச் செல்லாதீர்கள். ஆம்புலன்ஸ் வந்துகொண்டிருக்கிறது.",
      hi: "व्यक्ति को स्थिर और गर्म रखें। उन्हें अकेला न छोड़ें। एम्बुलेंस रास्ते में है।",
      en: "Keep the person still and warm. Do not leave them. The ambulance is on the way.",
    },
  },
  {
    id: "ATLS_CLARIFY_YES_NO",
    kind: "clarify",
    text: {
      or: "କ୍ଷମା କରିବେ, ମୁଁ ବୁଝିପାରିଲି ନାହିଁ। ଦୟାକରି ହଁ କିମ୍ବା ନା ବଟନ୍ ଦବାନ୍ତୁ, କିମ୍ବା ହଁ ବା ନା କୁହନ୍ତୁ।",
      ta: "மன்னிக்கவும், எனக்குப் புரியவில்லை. ஆம் அல்லது இல்லை பொத்தானை அழுத்துங்கள், அல்லது ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.",
      hi: "माफ़ कीजिए, मैं समझ नहीं पाया। कृपया हाँ या ना बटन दबाएँ, या हाँ या ना बोलें।",
      en: "Sorry, I did not understand. Please press the YES or NO button, or say yes or no.",
    },
  },
  {
    id: "ATLS_DONE_HANDOVER",
    kind: "handover",
    text: {
      or: "ଧନ୍ୟବାଦ। ଆମ୍ବୁଲାନ୍ସ ଆସିବା ପର୍ଯ୍ୟନ୍ତ ବ୍ୟକ୍ତି ଜଣକଙ୍କ ପାଖରେ ରୁହନ୍ତୁ, ତା'ପରେ ଆପଣଙ୍କ ସ୍କ୍ରିନ୍‌ର QR କୋଡ୍ ଆମ୍ବୁଲାନ୍ସ ଦଳକୁ ଦେଖାନ୍ତୁ।",
      ta: "நன்றி. ஆம்புலன்ஸ் வரும் வரை அவருடன் இருங்கள், பிறகு உங்கள் திரையில் உள்ள QR குறியீட்டை ஆம்புலன்ஸ் குழுவிடம் காட்டுங்கள்.",
      hi: "धन्यवाद। एम्बुलेंस आने तक व्यक्ति के साथ रहें, फिर अपनी स्क्रीन का QR कोड एम्बुलेंस टीम को दिखाएँ।",
      en: "Thank you. Stay with the person until the ambulance arrives, then show the QR code on your screen to the ambulance team.",
    },
  },
];
