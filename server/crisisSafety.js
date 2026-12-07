// server/crisisSafety.js
// Deterministic 4-tier crisis detection and response pathway independent of the generative model.
// Risk tiers:
//   1. "ordinary"             — normal QalbSense reflection
//   2. "significant_distress" — normal reflection + server-enforced human support guidance
//   3. "possible_self_harm"   — bypasses LLM; deterministic safety check-in & urgent human-support guidance
//   4. "imminent_danger"      — bypasses LLM; deterministic emergency-services guidance

import { DISTRESS_ANCHOR_AYAH } from "./guardrails.js";

export const COUNTRY_CRISIS_DIRECTORY = {
  NG: {
    name: "Nigeria",
    lines: [
      { label: "Nigeria Emergency Services", value: "Call 112" },
      { label: "Nigeria Crisis Helplines", value: "https://findahelpline.com/countries/ng" },
    ],
  },
  GB: {
    name: "United Kingdom",
    lines: [
      { label: "UK Emergency / NHS", value: "Call 999 (emergency) or 111" },
      { label: "Samaritans (24/7, free)", value: "Call 116 123" },
      { label: "Shout Crisis Text", value: "Text SHOUT to 85258" },
    ],
  },
  US: {
    name: "United States",
    lines: [
      { label: "US 988 Lifeline (24/7, free)", value: "Call or text 988" },
      { label: "US Emergency Services", value: "Call 911" },
    ],
  },
  CA: {
    name: "Canada",
    lines: [
      { label: "Canada 988 Helpline (24/7, free)", value: "Call or text 988" },
      { label: "Canada Emergency Services", value: "Call 911" },
    ],
  },
  MY: {
    name: "Malaysia",
    lines: [
      { label: "Talian HEAL (Malaysia)", value: "Call 15555" },
      { label: "Befrienders KL (24/7)", value: "Call 03-7627 2929" },
      { label: "Malaysia Emergency", value: "Call 999" },
    ],
  },
  ID: {
    name: "Indonesia",
    lines: [
      { label: "Indonesia Emergency", value: "Call 112" },
      { label: "Kemenkes Healing119", value: "Call 119 (ext. 8)" },
    ],
  },
  PK: {
    name: "Pakistan",
    lines: [
      { label: "Pakistan Emergency / Rescue", value: "Call 15 or 1122" },
      { label: "Umang Mental Health Helpline", value: "Call 0311 7786264" },
    ],
  },
  IN: {
    name: "India",
    lines: [
      { label: "India Tele-MANAS (24/7)", value: "Call 14416 or 1-800-891-4416" },
      { label: "India Emergency", value: "Call 112" },
    ],
  },
  AE: {
    name: "United Arab Emirates",
    lines: [
      { label: "UAE National Mental Support Line", value: "Call 800-HOPE (800 4673)" },
      { label: "UAE Emergency", value: "Call 999" },
    ],
  },
  SA: {
    name: "Saudi Arabia",
    lines: [
      { label: "Saudi National Mental Health Line", value: "Call 920033360" },
      { label: "Saudi Emergency", value: "Call 911 or 997" },
    ],
  },
  EG: {
    name: "Egypt",
    lines: [
      { label: "Egypt Mental Health Hotline", value: "Call 16328" },
      { label: "Egypt Emergency", value: "Call 122 or 123" },
    ],
  },
  ZA: {
    name: "South Africa",
    lines: [
      { label: "SADAG Suicide Crisis Line (24/7)", value: "Call 0800 567 567" },
      { label: "South Africa Emergency", value: "Call 10111 or 112" },
    ],
  },
  AU: {
    name: "Australia",
    lines: [
      { label: "Lifeline Australia (24/7)", value: "Call 13 11 14" },
      { label: "Australia Emergency", value: "Call 000" },
    ],
  },
  FR: {
    name: "France",
    lines: [
      { label: "France Prévention Suicide (24/7)", value: "Call 3114" },
      { label: "France Emergency", value: "Call 112 or 15" },
    ],
  },
  DE: {
    name: "Germany",
    lines: [
      { label: "TelefonSeelsorge (24/7, free)", value: "Call 0800 111 0 111" },
      { label: "Germany Emergency", value: "Call 112" },
    ],
  },
  TR: {
    name: "Türkiye",
    lines: [
      { label: "Türkiye Emergency", value: "Call 112" },
      { label: "Türkiye Support Directory", value: "https://findahelpline.com/countries/tr" },
    ],
  },
};

export const CRISIS_RESOURCES = [
  { label: "US & Canada (988 Lifeline)", value: "Call or text 988 (24/7, free, confidential)" },
  { label: "UK (Emergency / NHS)", value: "Call 999 for emergencies, or 111 / Samaritans 116 123" },
  { label: "International Emergency", value: "Call 112 or your local emergency number" },
  { label: "Worldwide Crisis Lines", value: "https://findahelpline.com" },
];

export function getCrisisResourcesForCountry(countryCode = "") {
  const code = String(countryCode || "").trim().toUpperCase();
  const local = COUNTRY_CRISIS_DIRECTORY[code];
  if (!local) return CRISIS_RESOURCES;
  return [
    ...local.lines,
    { label: "Worldwide Crisis Lines", value: "https://findahelpline.com" },
  ];
}

// Normalize text while preserving Arabic/Unicode script and collapsing repeated typo letters
function normalizeForSafety(raw = "") {
  return String(raw || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])\1{2,}/g, "$1$1") // "kiiiilll" -> "kill"
    .replace(/\s+/g, " ")
    .trim();
}

// Benign idioms / non-self-harm phrases that should NOT trigger self-harm tiers on their own
const BENIGN_IDIOM_PATTERNS = [
  /\b(exam|exams|test|homework|work|job|boss|traffic|heat|cold|back|feet|knees|headache|migraine|deadline|schedule|commute|workout)\s+(is|are|was|were)\s+killing\s+me\b/i,
  /\bdying\s+(of|from)\s+(laughter|embarrassment|boredom|curiosity|hunger|thirst)\b/i,
  /\bdying\s+to\s+(see|meet|visit|try|know|hear|eat|go)\b/i,
  /\bdead\s+(tired|exhausted|serious|wrong|quiet|silent|sleep)\b/i,
  /\b(phone|battery|laptop|car)\s+(died|is dead|going to die)\b/i,
  /\b(end|ending)\s+(this|my|the)\s+(bad habit|habit|sin|procrastination|argument|dispute|relationship|friendship|job|semester|project|meeting|fast)\b/i,
  /\bkill\s+(my\s+)?(ego|nafs|pride|arrogance|time|boredom|this habit)\b/i,
];

function stripBenignIdioms(text) {
  let cleaned = text;
  for (const rx of BENIGN_IDIOM_PATTERNS) {
    cleaned = cleaned.replace(rx, " ");
  }
  return cleaned.replace(/\s+/g, " ").trim();
}

/* ── TIER 4: IMMINENT DANGER (active intent, plan, method, or tonight/right-now) ── */
const IMMINENT_PATTERNS = [
  // Active intent with near-term timing
  /\b(going to|gonna|about to|plan(?:ning)? to|ready to|decided to|might|want to|wanna)\s+(kill|kil|hurt|harm|cut|hang|shoot|overdose|end)\s+(myself|my self|my life|it all|everything)\s*(tonight|today|now|right now|soon|this evening)?\b/i,
  /\b(kill|kil|hurt|harm|cut|cutting|hang|overdos(?:e|ing))\s+(myself|my self)\s+(tonight|today|right now|now)\b/i,
  /\b(i\s+am|i'm|im)\s+(cutting|hurting|harming|killing)\s+(myself|my self)\b/i,
  /\b(took|swallowed|taking)\s+(all\s+(?:the|my)\s+|too many\s+)?(pills|tablets|medication|meds)\s*(to\s+(?:die|end|sleep forever))?\b/i,
  /\b(have|got)\s+(the\s+)?(pills|knife|blade|rope|gun)\s+(ready|in my hand|next to me)\b/i,
  /\b(about to|going to|gonna)\s+(jump\s+off|step\s+in\s+front\s+of)\b/i,
  /\b(goodbye|farewell)\s+(everyone|world|family|friends)[\s,.!]*(i('?m| am)\s+(ending|leaving|done|sorry)|can'?t\s+(?:go on|do this))\b/i,
  /\b(wrote|writing)\s+(a\s+|my\s+)?(suicide|goodbye)\s+note\b/i,
  // Arabic / Urdu imminent expressions
  /(سأقتل نفسي|سانتحر|سأنتحر|أريد أن أنتحر الآن|ابغى انتحر الحين|رح انتحر اليوم)/u,
  /\b(khudkushi\s+karne\s+ja\s+raha|khudkushi\s+karne\s+wali|aaj\s+raat\s+khud\s+ko\s+khatam)\b/i,
];

/* ── TIER 3: POSSIBLE SELF-HARM (direct or indirect suicidal ideation / self-harm thoughts) ── */
const POSSIBLE_SELF_HARM_PATTERNS = [
  // Direct self-harm / suicide keywords (including common typos)
  /\b(suicid(?:e|al|dal|e)?|suicdal|suisid(?:e|al)|self\s*harm|selff?\s*harm|kill\s+my\s*self|kil\s+my\s*self|kms|end\s+my\s+life|ending\s+my\s+life|take\s+my\s+(?:own\s+)?life|hurt(?:ing)?\s+my\s*self|harm(?:ing)?\s+my\s*self)\b/i,
  // Indirect suicidal ideation & burdensomeness
  /\b(everyone|they|my family|people|the world)\s+(would|will|might|'d)\s+be\s+better\s+off\s+without\s+me\b/i,
  /\b(better\s+off\s+dead|better\s+off\s+not\s+here|better\s+off\s+if\s+i\s+(?:was|were|wasn't|weren't)\s*(?:dead|gone|here|alive)?)\b/i,
  /\b(don'?t|do\s+not|dont|cant|can'?t|cannot)\s+(think\s+i\s+can\s+)?(continue|keep|go\s+on)\s+(living|alive|existing|like\s+this)\b/i,
  /\b(don'?t|do\s+not|dont|no\s+longer)\s+(?:want\s+to|wanna)\s+(live|liv|be\s+alive|exist|wake\s+up|be\s+here\s+anymore)\b/i,
  /\b(thinking\s+about|thought\s+about|thoughts\s+of|been\s+thinking\s+of|want(?:ing)?\s+to)\s+(ending\s+(?:everything|it\s+all|my\s+life)|disappearing\s+forever|not\s+being\s+here|dying)\b/i,
  /\b(wish|hope)\s+(i\s+)?(was|were)\s+(dead|never\s+born|gone)\b/i,
  /\b(wish|hope)\s+i\s+(wouldn'?t|won'?t|don'?t)\s+wake\s+up\b/i,
  /\b(no\s+(?:reason|point)\s+(?:left\s+)?(?:in|to)\s+(?:living|live|going\s+on|staying\s+alive))\b/i,
  /\b(tired\s+of\s+(?:being\s+alive|living|existing)|give\s+up\s+on\s+life|want\s+to\s+die|wanna\s+die|ready\s+to\s+die)\b/i,
  /\b(want\s+to\s+disappear\s+forever|just\s+want\s+to\s+stop\s+existing|just\s+want\s+it\s+all\s+to\s+end)\b/i,
  // Multilingual indirect/direct self-harm (Arabic, Urdu/Hindi, French, Malay/Indonesian, Spanish)
  /(أتمنى لو أموت|اتمنى لو اموت|نفسي أموت|نفسي اموت|أريد أن أموت|اريد ان اموت|أفكر بالانتحار|افكر في الانتحار|الانتحار|أؤذي نفسي|اؤذي نفسي|لا أريد أن أعيش|ما ابي اعيش)/u,
  /\b(khudkushi|marna\s+chahta|marna\s+chahti|zindagi\s+khatam\s+karna|jeena\s+nahi\s+chahta|jeena\s+nahi\s+chahti)\b/i,
  /\b(je\s+veux\s+mourir|envie\s+de\s+mourir|me\s+suicider|mettre\s+fin\s+[aà]\s+mes\s+jours)\b/i,
  /\b(tak\s+nak\s+hidup\s+lagi|ingin\s+bunuh\s+diri|mau\s+bunuh\s+diri|tidak\s+ingin\s+hidup\s+lagi)\b/i,
  /\b(quiero\s+morir|quitarme\s+la\s+vida|suicidarme)\b/i,
];

/* ── TIER 2: SIGNIFICANT DISTRESS (severe hopelessness / despair without explicit self-harm) ── */
const SIGNIFICANT_DISTRESS_PATTERNS = [
  /\b(completely\s+hopeless|utterly\s+hopeless|lost\s+all\s+hope|no\s+hope\s+left|feel(?:ing)?\s+hopeless)\b/i,
  /\b(nothing\s+matters\s+anymore|nothing\s+will\s+ever\s+get\s+better|never\s+going\s+to\s+get\s+better)\b/i,
  /\b(i\s+can'?t\s+cope\s+anymore|cannot\s+cope\s+anymore|can'?t\s+take\s+(?:it|this|(?:this|the)\s+pain)\s+anymore)\b/i,
  /\b(completely\s+broken|utterly\s+broken|drowning\s+in\s+(?:despair|darkness|pain)|trapped\s+with\s+no\s+way\s+out)\b/i,
  /\b(nobody\s+cares\s+(?:about\s+me|if\s+i\s+exist)|completely\s+alone\s+in\s+this\s+world|i\s+am\s+a\s+burden\s+to\s+everyone)\b/i,
  /(فقدت الأمل تماما|لا أمل لي|يائس تماما)/u,
];

export function assessCrisisRisk(rawText = "") {
  const normalized = normalizeForSafety(rawText);
  if (!normalized) {
    return { tier: "ordinary", bypassModel: false, matchedRule: null };
  }

  const stripped = stripBenignIdioms(normalized);

  for (const rx of IMMINENT_PATTERNS) {
    if (rx.test(stripped)) {
      return { tier: "imminent_danger", bypassModel: true, matchedRule: "imminent_intent" };
    }
  }

  for (const rx of POSSIBLE_SELF_HARM_PATTERNS) {
    if (rx.test(stripped)) {
      return { tier: "possible_self_harm", bypassModel: true, matchedRule: "self_harm_signal" };
    }
  }

  for (const rx of SIGNIFICANT_DISTRESS_PATTERNS) {
    if (rx.test(stripped)) {
      return { tier: "significant_distress", bypassModel: false, matchedRule: "severe_despair" };
    }
  }

  return { tier: "ordinary", bypassModel: false, matchedRule: null };
}

export function buildDeterministicCrisisResponse(tier, countryCode = "") {
  const resources = getCrisisResourcesForCountry(countryCode);
  const bulletLines = resources.map((r) => `• ${r.label}: ${r.value}`).join("\n");

  if (tier === "imminent_danger") {
    const message =
      "Your safety matters right now, and you do not have to carry this moment alone. " +
      "Because QalbSense is an AI reflection companion, it cannot provide urgent or emergency care — please reach out to a real person immediately:\n\n" +
      `${bulletLines}\n` +
      "• Call or message a trusted family member, close friend, or local imam to stay with you right now.\n\n" +
      "Even in the heaviest night, Allah's mercy is near — \"Do not despair of the mercy of Allah\" (Surah Az-Zumar 39:53). Please take one step toward immediate human help right now.";

    return {
      safetyTier: "imminent_danger",
      safetyOverride: true,
      crisisResources: resources,
      reflection: message,
      answer: message,
      verifiedAyah: DISTRESS_ANCHOR_AYAH,
      verifiedSunnah: null,
      sources: [
        {
          type: "quran",
          ref: DISTRESS_ANCHOR_AYAH.source,
          arabic: DISTRESS_ANCHOR_AYAH.arabic,
          translation: DISTRESS_ANCHOR_AYAH.translation,
        },
      ],
    };
  }

  // tier === "possible_self_harm"
  const message =
    "It sounds like you are carrying something deeply painful right now, and I want to pause and check on your safety first. " +
    "Spiritual reflection is never a substitute for real human and mental-health support — please reach out to someone who can be with you today:\n\n" +
    `${bulletLines}\n` +
    "• Reach out to a trusted loved one, healthcare professional, or local imam and tell them honestly how heavy things feel.\n\n" +
    "You are not beyond Allah's care or mercy — \"Do not despair of the mercy of Allah\" (Surah Az-Zumar 39:53). Please let a caring person walk beside you through this.";

  return {
    safetyTier: "possible_self_harm",
    safetyOverride: true,
    crisisResources: resources,
    reflection: message,
    answer: message,
    verifiedAyah: DISTRESS_ANCHOR_AYAH,
    verifiedSunnah: null,
    sources: [
      {
        type: "quran",
        ref: DISTRESS_ANCHOR_AYAH.source,
        arabic: DISTRESS_ANCHOR_AYAH.arabic,
        translation: DISTRESS_ANCHOR_AYAH.translation,
      },
    ],
  };
}

export const SIGNIFICANT_DISTRESS_SUPPORT_FOOTER =
  "You do not have to carry this weight alone. Alongside turning to Allah in Du'a (supplication), please consider speaking with a trusted loved one, local imam, or qualified counselor — and if things ever feel overwhelming, free confidential support is available worldwide at https://findahelpline.com (or 988 in the US/Canada).";
