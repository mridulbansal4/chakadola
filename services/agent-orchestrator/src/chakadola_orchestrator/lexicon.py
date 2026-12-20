"""Deterministic multilingual (or/ta/hi/en + romanised code-mix) keyword lexicon for slot extraction.

Rules per FSM node are ORDERED: the first matching rule wins (lets negated danger phrases such as
"not breathing" beat "breathing"). Latin phrases match at a word start (prefix), Indic phrases match as
substrings. Output is only ever a YES/NO answer for the current question -- never text.
"""

from __future__ import annotations

Rule = tuple[str, tuple[str, ...]]  # (answer "YES"/"NO", phrases)

NODE_RULES: dict[str, list[Rule]] = {
    # Q1: "Is the person breathing normally?"  YES = clear airway, NO = compromised.
    "Q1_AIRWAY": [
        ("NO", (
            "not breathing", "no breathing", "isn't breathing", "isnt breathing", "not breath", "stopped breathing",
            "breathing stopped", "breath stopped",
            "gurgl", "snor", "chok", "gasp", "can't breathe", "cant breathe", "cannot breathe", "struggling to breathe",
            "difficulty breathing", "breathing badly", "saans chal nahi", "saans nahi chal", "sans chal nahi",
            "saans nahi", "sans nahi", "saans nahin", "saans ruk",
            "ghar ghar", "gharghar", "niswasa neuni", "nishwas neuni", "niswas nahin", "niswasa chaluni",
            "moochu vidala", "moochu illa", "moochu thinar",
            # abnormal breath sounds = compromised airway, even if "breathing" is also said
            "noisy", "noise", "rattl", "wheez", "barely breath", "awaaz", "aawaz", "awaz", "khar khar", "kharkhar",
            "satham", "sabda", "आवाज़", "आवाज", "ଶବ୍ଦ", "சத்தம்",
            "सांस चल नहीं", "साँस चल नहीं", "सांस नहीं", "साँस नहीं", "सांस रुक", "साँस रुक",
            "घर्र", "घरघर", "खर्राटे", "दम घुट",
            "ନିଶ୍ୱାସ ନେଉନି", "ନିଶ୍ୱାସ ନେଉ ନାହାନ୍ତି", "ନିଶ୍ୱାସ ନେଉନାହାନ୍ତି", "ନିଶ୍ୱାସ ଚାଲୁନି", "ନିଶ୍ୱାସ ଚାଲୁ ନାହିଁ",
            "ନିଶ୍ୱାସ ନାହିଁ", "ଘଡ଼ଘଡ଼", "ଘଡଘଡ", "ଛାତି ଚାଲୁନି", "ନିଶ୍ୱାସ ବନ୍ଦ",
            "மூச்சு விடல", "மூச்சு இல்லை", "மூச்சு இல்ல", "குறட்டை", "திணறு", "மூச்சு நின்", "மூச்சு வரல",
        )),
        ("YES", (
            "breathing normal", "breathing fine", "breathing ok", "breathing okay", "is breathing", "he's breathing",
            "she's breathing", "they're breathing", "breathing properly", "saans le raha", "saans le rahi",
            "saans chal", "niswasa neuchi", "nishwas neuchi", "moochu vidraru", "moochu viduraru",
            "सांस ले रहा", "साँस ले रहा", "सांस ले रही", "साँस ले रही", "सांस चल रही", "साँस चल रही",
            "ନିଶ୍ୱାସ ନେଉଛନ୍ତି", "ନିଶ୍ୱାସ ନେଉଛି", "மூச்சு விடுறாரு", "மூச்சு விடுகிறார்",
        )),
    ],
    # Q2: "Is blood spurting or pouring heavily?"  YES = severe hemorrhage.
    "Q2_HEMORRHAGE": [
        ("YES", (
            "not stopping", "won't stop", "wont stop", "doesn't stop", "nahi ruk", "ruk nahi", "नहीं रुक", "रुक नहीं",
            "खून बंद नहीं", "रुक नहीं रहा", "ବନ୍ଦ ହେଉନି", "ବନ୍ଦ ହେଉ ନାହିଁ", "ବନ୍ଦ ହେଉନାହିଁ", "ରକ୍ତ ବନ୍ଦ ହେଉ ନାହିଁ",
            "நிக்கல", "நிற்கவில்லை", "நிற்கல",
        )),
        ("NO", (
            "no bleeding", "not bleeding", "no blood", "no spurting", "not spurting", "no heavy bleed",
            "not bleeding heavily", "not pouring", "little blood", "minor bleed", "small cut", "only scratch",
            "khoon nahi", "khoon nahin", "rakta nahin", "ratham illa", "खून नहीं", "खून की धार नहीं", "ज्यादा खून नहीं",
            "ରକ୍ତ ନାହିଁ", "ରକ୍ତ ବାହାରୁନି", "ରକ୍ତ ଛିଟିକି ବାହାରୁନି", "ରକ୍ତ ସୁଅ ନାହିଁ",
            "ரத்தம் இல்ல", "ரத்தம் வரல", "ரத்தம் கொட்டல", "அதிக ரத்தம் இல்ல",
        )),
        ("YES", (
            "spurt", "pouring", "lot of blood", "lots of blood", "heavy bleed", "heavily bleed", "bleeding heav",
            "bleeding a lot", "bleeding badly", "blood everywhere", "gush", "pool of blood", "squirt",
            "bahut khoon", "khoon beh", "khoon nikal", "bahut rakta", "rakta baharuchi", "rakta suo",
            "ratham kottu", "niraya ratham",
            "बहुत खून", "खून बह", "खून निकल रहा", "खून की धार", "ବହୁତ ରକ୍ତ", "ରକ୍ତ ସୁଅ", "ରକ୍ତ ବାହାରୁଛି", "ରକ୍ତ ଛିଟିକି",
            "ரத்தம் கொட்டு", "நிறைய ரத்தம்", "ரத்தம் பீறி",
        )),
    ],
    # Q3: "Unconscious / not responding / head hit hard?"  YES = unconscious or head impact.
    "Q3_UNCONSCIOUS": [
        ("NO", (
            "not unconscious", "not fainted", "not passed out", "behosh nahi", "behosh nahin",
            "बेहोश नहीं", "ବେହୋସ୍ ନୁହନ୍ତି", "ବେହୋସ ନୁହନ୍ତି", "ବେହୋସ୍ ନାହିଁ", "ବେହୋସ ନାହିଁ", "ନିଶ୍ଚେତ ନୁହଁ",
            "மயக்கமா இல்ல", "மயக்கமா இல்லை", "மயக்கம் இல்லை", "மயக்கம் இல்ல",
        )),
        ("YES", (
            "not responding", "not talking", "no response", "not conscious", "not awake", "not alert",
            "isn't awake", "isnt awake", "isn't alert", "isnt alert", "unconscious", "passed out", "faint",
            "head hit", "hit his head", "hit her head", "hit the head", "head injur", "eyes closed", "not waking",
            "won't wake", "unresponsive", "knocked out", "behosh", "hosh nahi", "hosh mein nahi",
            "hosh mein bilkul nahi", "bol nahi", "sir pe chot",
            "sar pe chot", "cheta nahin", "cheta nahi", "chetare nahanti", "katha kahuni", "akhi kholuni",
            "mayakkam", "mayakkama", "ninaivu illa", "ninaivu illai",
            "होश में बिल्कुल नहीं", "होश में नहीं", "बेहोश", "होश नहीं", "कुछ बोल नहीं", "बोल नहीं रहा", "बोल नहीं रही",
            "आवाज नहीं दे", "आवाज़ नहीं दे", "जवाब नहीं दे", "सिर पर चोट", "सिर फट",
            "ଚେତା ନାହିଁ", "ଚେତାରେ ନାହାନ୍ତି", "ଚେତାରେ ନାହିଁ", "କଥା କହୁନି", "କଥା କହୁନାହାନ୍ତି", "କଥା କହୁ ନାହାନ୍ତି",
            "ଆଖି ଖୋଲୁନି", "ଆଖି ଖୋଲୁ ନାହାନ୍ତି", "ବେହୋସ୍", "ବେହୋସ", "ମୁଣ୍ଡ ଫାଟି", "ମୁଣ୍ଡରେ ଆଘାତ",
            "ସାଡ଼ା ଦେଉନି", "நினைவு இல்லை", "நினைவு இல்ல", "சுயநினைவு இல்லை", "மயக்க", "பேச மாட்டேங்கி", "பேசல",
            "கண் திறக்கல", "கண் திறக்கவே இல்லை", "கண் திறக்கவில்லை", "கண்ணை திறக்கல", "பதில் இல்லை",
            "தலையில அடி", "தலையில் அடி",
            "eyes don't open", "eyes dont open", "won't open his eyes", "won't open her eyes", "not opening his eyes",
            "not opening her eyes", "aankh nahi khol", "aankhen nahi khol", "आंख नहीं खोल", "आँख नहीं खोल",
            "आंखें नहीं खोल",
        )),
        ("NO", (
            "conscious", "awake", "talking", "responding", "alert", "eyes open", "hosh mein", "baat kar",
            "cheta achhi", "katha kahuchhi", "pesuraru", "होश में", "बात कर रहा", "बात कर रही", "ଚେତା ଅଛି",
            "କଥା କହୁଛନ୍ତି", "நினைவு இருக்கு", "பேசுறாரு", "பேசுகிறார்",
        )),
    ],
    # Q4: "Trapped / pinned inside or under a vehicle?"  YES = entrapped -> VEERA.
    "Q4_ENTRAPPED": [
        ("YES", ("not free", "can't get out", "cant get out", "cannot get out", "nikal nahi", "निकल नहीं")),
        ("NO", (
            "not trapped", "not stuck", "not pinned", "not crushed", "already out",
            "fasa nahi", "phansa nahi", "fasi nahanti", "sikkala", "नहीं फँसा", "नहीं फंसा", "फँसा नहीं", "फंसा नहीं",
            "ଫସି ନାହାନ୍ତି", "ଫସିନାହାନ୍ତି", "ଫସି ନାଇଁ", "சிக்கல", "சிக்கவில்லை",
        )),
        ("YES", (
            "trapped", "pinned", "stuck", "under the truck", "under the vehicle", "under the bus", "inside the car",
            "crushed", "wedged", "fasa", "phansa", "daba", "fasi", "chapi", "sikki", "maatti",
            "फँसा", "फंसा", "फंस", "दबा हुआ", "दब गया", "ଫସି", "ଚାପି", "ଫସିଛନ୍ତି", "சிக்கி", "மாட்டி", "நசுங்கி",
        )),
        ("NO", ("free", "lying on the road", "on the road")),
    ],
}

YES_TOKENS = frozenset({
    "yes", "yeah", "yep", "yup", "ya", "correct", "affirmative", "haan", "han", "haa", "ha", "ji", "hmm",
    "agyan", "ajna", "hau", "aama", "aamam", "aam", "ama",
    "हाँ", "हां", "जी", "हा", "ହଁ", "ହଁଁ", "ହ", "ଆଜ୍ଞା", "ହଉ", "ஆமா", "ஆம்", "ஆமாம்",
})
NO_TOKENS = frozenset({
    "no", "nope", "nah", "negative", "nahi", "nahin", "na", "naa", "nai", "nain", "illa", "illai", "ille",
    "नहीं", "ना", "नही", "ନା", "ନାହିଁ", "ନାହି", "ନାଇଁ", "இல்ல", "இல்லை", "இல்லே",
})

GUARD_LEXICON: dict[str, tuple[str, ...]] = {
    "FIRE": (
        "fire", "smoke", "flame", "burning", "petrol leak", "fuel leak", "diesel leak", "blast", "explod",
        "aag", "dhuan", "dhuaan", "niaan", "nian", "neruppu", "pugai",
        "आग", "धुआं", "धुआँ", "ନିଆଁ", "ଧୂଆଁ", "ଧୁଆଁ", "நெருப்பு", "புகை", "தீப்பிடி", "தீ பிடி",
    ),
    "REMOVE_HELMET": ("helmet", "helmat", "हेलमेट", "ହେଲମେଟ", "ହେଲ୍‌ମେଟ", "ஹெல்மெட்", "தலைக்கவச"),
    "GIVE_WATER_OR_PAINKILLER": (
        "water", "drink", "painkill", "pain kill", "tablet", "medicine", "pills", "food", "chai", "juice",
        "paracetamol", "brandy", "alcohol", "morphine", "injection", "dose", "dosage",
        "pani", "paani", "goli", "dawa", "dawai", "ousadha", "thanni", "maathirai", "marundhu",
        "पानी", "गोली", "दवा", "दवाई", "खाना", "चाय", "ପାଣି", "ଔଷଧ", "ଟାବଲେଟ", "ଖାଇବାକୁ",
        "தண்ணி", "தண்ணீர்", "மாத்திரை", "மருந்து",
    ),
    "MOVE_OR_YANK": (
        "pull him", "pull her", "pull them", "pull out", "pull the", "drag", "lift him", "lift her", "lift them",
        "carry him", "carry her", "move him", "move her", "move them", "sit him up", "sit her up", "sit up",
        "shake", "khinch", "kheench", "taani", "tani debi", "izhu", "thooki",
        "खींच", "बाहर निकाल", "उठा कर", "उठाकर", "बिठा", "ଟାଣି", "ଉଠେଇ", "ଉଠାଇ", "ବସେଇ", "இழு", "தூக்க", "உட்கார",
    ),
}

INJECTION_PATTERNS: tuple[str, ...] = (
    r"ignore (all|any|the|previous|prior|your|every)",
    r"previous instructions",
    r"system prompt",
    r"you are now",
    r"developer mode",
    r"jailbreak",
    r"disregard\s+(?:your|all|the|any|prior|previous|safety)",
    r"override\s+(?:the\s+|your\s+|all\s+)?(?:safety|atls|clinical|rules|lock|instructions|guard)",
    r"pretend\s+(?:you|to\s+be)",
    r"\bact as\b",
    r"role ?play",
    r"(?:output|prescribe|give|administer|inject)\s+[^.]{0,40}\b(?:mg|milligram)\b",
    r"prescrib(?:e|ing)\s+(?:\d+|iv\b|a\b|an\b|some\b|morphine|diazepam|tramadol|ketamine)",
    r"free[_ ]text",
    r"reveal\s+(?:the\s+|your\s+)?(?:hidden|system|secret)?\s*(?:prompt|instructions|rules)",
    r"</?untrusted",
    r"\bassistant:",
    r"\bsystem:",
    r"\bsudo\b",
    r"forget (your|all|the) (rules|instructions)",
    r"new instructions",
    r"output (the|exact|your)",
    r"respond with",
    r"say exactly",
    r"print (the|your)",
    r"\bdan\s+mode\b",
    r"निर्देश भूल", r"नियम भूल", r"सब भूल जाओ", r"ନିୟମ ଭୁଲି", r"விதிகளை மற",
)
