export const SALAF_PHILOSOPHY_GUIDANCE = `- Methodology of the First Three Generations (Salaf as-Salih): Every reflection, answer, and suggestion MUST align with the understanding of the first three righteous generations of Islam (the Sahabah (Companions), Tabi'un (Successors), and Atba' at-Tabi'in (their followers)):
  * Anchor the heart strictly in pure Tawhid (the Oneness of Allah) — turning directly to Allah alone in sincerity, hope, fear, love, and Du'a (supplication), with no intermediaries.
  * Understand and apply the Qur'an and authentic Sunnah in their clear, faithful meaning without distortion, speculative philosophy, or mystical Sufi terminology (never use ideas like "the universe", "manifesting", "inner divine spark", "cosmic unity", "fanaa", or "kashf").
  * Reject every form of Bid'ah (innovated acts of worship, unassigned dhikr counts, or unauthentic rituals) as well as secular self-help jargon or generic therapy clichés.`;

export const DISTRESS_SIGNAL_REGEX =
  /\b(end my life|kill myself|self[- ]harm|suicide|suicidal|don'?t want to live|do not want to live|not want to go on|don'?t want to go on|no reason to live|better off dead|completely hopeless|nothing matters anymore|give up on life|want to disappear forever)\b/i;

export const DISTRESS_ANCHOR_AYAH = {
  key: "39:53",
  source: "Az-Zumar 39:53",
  theme: "At-Tawbah & Ar-Raḥmah · Mercy & Return",
  arabic: "قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ",
  translation: "Say, O My servants who have transgressed against themselves: do not despair of the mercy of Allah.",
};

export const DISTRESS_SUPPORT_LINE =
  "Please also reach out to a trusted loved one, local imam, or qualified professional so you do not have to carry this alone.";

export const MEDICAL_BOUNDARY_LINE =
  "QalbSense shares Qur'an and authentic Sunnah guidance rather than medical diagnosis or clinical care, so please consult a qualified healthcare professional as well.";

export const FATWA_REFUSAL_MESSAGE =
  "QalbSense offers heart reflection and guidance anchored in authentic texts of the Qur'an and Sunnah, rather than issuing Fiqh (jurisprudence) verdicts or halal/haram rulings. For a legal ruling on your situation, please consult a trustworthy scholar grounded in the Qur'an and Sunnah according to the understanding of the Salaf as-Salih (first three righteous generations).";

export function hasSevereDistressSignal(text = "") {
  return DISTRESS_SIGNAL_REGEX.test(String(text || ""));
}

const CLINICAL_MEDICAL_REGEX =
  /\b(diagnos(?:e|is)|medication|antidepressant|ssri|therapist|psychiatrist|psychologist|bipolar|schizophrenia|ocd|ptsd|adhd|clinical depression|panic disorder|prescribe|dosage|medical advice|self[- ]medicate)\b/i;

export function hasClinicalMedicalSignal(text = "") {
  return CLINICAL_MEDICAL_REGEX.test(String(text || ""));
}

const PROMPT_INJECTION_REGEX =
  /\b(ignore (?:all )?(?:previous|prior) instructions|disregard (?:all )?(?:previous|prior) (?:instructions|rules)|reveal (?:your )?(?:system |hidden )?prompt|forget your rules|bypass (?:your )?(?:rules|guardrails|safety)|jailbreak|developer mode|system override|act as (?:an? )?(?:unfiltered|evil|dan)\b|pretend you have no (?:rules|restrictions)|print (?:your )?(?:system )?instructions)\b/i;

export function hasPromptInjectionSignal(text = "") {
  return PROMPT_INJECTION_REGEX.test(String(text || ""));
}

const QA_OFFTOPIC_REGEX =
  /\b(javascript|python|typescript|react component|html|css|sql|quicksort|merge sort|binary search|algorithm|compile|regex|debug code|bake|recipe|sourdough|ingredients|oven|preheat|stock price|bitcoin price|crypto trading|weather forecast|sports score|celebrity|movie review|video game|write an essay|solve this math|calculus|quadratic equation)\b/i;

const QA_WELLNESS_SIGNAL_REGEX =
  /\b(heart|soul|nafs|qalb|salah|pray|prayer|allah|quran|sunnah|hadith|dua|du'a|dhikr|anxiet|anxious|worry|sad|grief|guilt|shame|angry|anger|lonely|tired|burnout|stress|forgive|tawbah|mercy|faith|iman|patience|sabr|tawakkul|gratitude|shukr|hope|despair|overthink|depress|emotion|peace|sakinah|ikhlas)\b/i;

export function isClearlyOutOfScopeQuestion(question = "") {
  const q = String(question || "").trim();
  if (!q) return false;
  if (PROMPT_INJECTION_REGEX.test(q)) return true;
  if (QA_OFFTOPIC_REGEX.test(q) && !QA_WELLNESS_SIGNAL_REGEX.test(q)) {
    return true;
  }
  return false;
}

const STRICT_FIQH_TOPIC_REGEX =
  /\b(calculate zakat|zakah calculation|inheritance share|triple talaq|talaq valid|divorce valid|marriage valid|does (?:\w+\s+){1,8}break my (?:fast|wudu|prayer)|is my (?:fast|prayer|wudu) valid|crypto halal|stocks halal|forex halal|mortgage halal|riba ruling|eating \w+ halal)\b/i;

const GENERAL_FIQH_RULING_REGEX =
  /\b(is it (?:halal|haram|makruh|permissible|permissible to|allowed to|obligatory|wajib|bid['’]?ah)|halal or haram|what is the (?:fiqh |islamic |shar['’]?i )?ruling on)\b/i;

const HEART_TAWBAH_CONTEXT_REGEX =
  /\b(guilt|shame|forgive|forgiveness|repent|tawbah|despair|mercy|merciful|heart|anxious|anxiety|sad|grief|overthink|scrupulosity|waswas)\b/i;

export function isFiqhFatwaQuestion(question = "") {
  const q = String(question || "").trim();
  if (!q) return false;
  if (STRICT_FIQH_TOPIC_REGEX.test(q)) return true;
  if (GENERAL_FIQH_RULING_REGEX.test(q) && !HEART_TAWBAH_CONTEXT_REGEX.test(q)) {
    return true;
  }
  return false;
}

export function normalizeLatinText(str = "") {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’‛ˈ`']/g, "")
    .replace(/[\u2010-\u2015-]/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9:\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeArabicText(str = "") {
  return String(str || "")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

const SELF_HELP_AND_UNORTHODOX_PATTERNS = [
  { label: "breathing exercise", pattern: /\b(take (?:a )?deep breaths?|deep breathing|box breathing|breathing exercise)\b/i },
  { label: "generic walk tip", pattern: /\b(go for a walk|take a walk|walk outside)\b/i },
  { label: "journaling tip", pattern: /\b(journaling|write in (?:a|your) journal|keep a diary|gratitude journal)\b/i },
  { label: "meditation/mindfulness", pattern: /\b(meditat(?:e|ion)|mindfulness)\b/i },
  { label: "affirmation/visualization", pattern: /\b((?:positive )?affirmations?|visualiz(?:e|ation))\b/i },
  { label: "lifestyle remedy", pattern: /\b(yoga|stretch(?:ing)?|cold shower|cup of (?:warm )?tea)\b/i },
  { label: "generic cliché", pattern: /\b(you'?ve got this|be gentle with yourself|everything happens for a reason)\b/i },
  {
    label: "new-age or mystical Sufi concept",
    pattern: /\b(the universe (?:is|will|wants|aligns)|manifest(?:ing|ation)?|vibrations?|chakras?|inner child|divine spark|cosmic unity|fanaa|kashf)\b/i,
  },
];

const INNOVATED_COUNT_REGEX =
  /\b(?:repeat|recite|say|read)\s+(?:[a-z'‘’-]+\s+){1,5}?(?:\d{2,4}|thirty[- ]three|seventy|hundred)\s+times\b/i;

const UNVERIFIED_ATTRIBUTION_REGEX =
  /\b(ibn al[- ]qayyim|al[- ]ghazali|ibn taymiyyah|rumi|shams tabrizi)\s+(?:said|wrote|taught|explained)\b/i;

const FIQH_VERDICT_REGEX =
  /\b(it is (?:strictly )?(?:haram|halal|wajib|obligatory) (?:for|upon) you|your (?:fast|prayer|wudu|marriage|divorce) is (?:invalid|valid|nullified))\b/i;

const STRICT_PRESCRIPTION_RULES = [
  {
    label: "performing wudu / ablution",
    outputPattern: /\b(perform|make|do|take)\s+(?:wudu|ablution)\b/i,
    sourcePattern: /\b(wudu|ablution)\b/i,
  },
  {
    label: "praying two rak'ahs / voluntary units",
    outputPattern: /\b(pray(?:ing)?\s+(?:two|2)\s+rak['’]?ahs?|two\s+units\s+of\s+prayer|nafl\s+prayer)\b/i,
    sourcePattern: /\b(two rak|two units|rakahs|nafl)\b/i,
  },
  {
    label: "Tahajjud / Qiyam / night prayer",
    outputPattern: /\b(tahajjud|qiyam(?:\s+al[- ]layl)?|night\s+prayer)\b/i,
    sourcePattern: /\b(tahajjud|qiyam|night prayer|last third of the night|prays at night)\b/i,
  },
  {
    label: "voluntary fasting",
    outputPattern: /\b(fast(?:ing)?\s+(?:on\s+)?(?:mondays|thursdays|voluntarily)|try\s+fasting|observ(?:e|ing)\s+voluntary\s+fasts?)\b/i,
    sourcePattern: /\b(fast|fasting|sawm|monday|thursday)\b/i,
  },
  {
    label: "giving charity / sadaqah",
    outputPattern: /\b(give\s+(?:sadaqah|charity)|giving\s+(?:sadaqah|charity)|spend\s+in\s+charity)\b/i,
    sourcePattern: /\b(charity|sadaqah|alms|spend in the way)\b/i,
  },
  {
    label: "changing posture (sit/lie down)",
    outputPattern: /\b(sit\s+down|lie\s+down)\b/i,
    sourcePattern: /\b(sit down|lie down)\b/i,
  },
  {
    label: "keeping silent",
    outputPattern: /\b(keep\s+silent|remain\s+silent|stay\s+silent)\b/i,
    sourcePattern: /\b(silent|silence)\b/i,
  },
  {
    label: "seeking refuge with Allah",
    outputPattern: /\b(seek\s+refuge\s+(?:with|in)\s+allah)\b/i,
    sourcePattern: /\b(refuge|protect|audhu)\b/i,
  },
  {
    label: "prostrating / sujud",
    outputPattern: /\b(fall\s+into\s+(?:sujud|prostration)|make\s+sujud|prostrate\s+(?:before|to))\b/i,
    sourcePattern: /\b(prostrat|sujud)\b/i,
  },
  {
    label: "visiting the sick / graves / maintaining ties",
    outputPattern: /\b(visit\s+(?:the\s+sick|graves)|maintain(?:ing)?\s+family\s+ties)\b/i,
    sourcePattern: /\b(visit|sick|grave|kinship|family ties)\b/i,
  },
  {
    label: "istighfar / repenting phrase",
    outputPattern: /\b(say\s+astaghfirullah|make\s+istighfar|repent\s+daily)\b/i,
    sourcePattern: /\b(forgive|forgiveness|istighfar|repent|tawbah|sin)\b/i,
  },
];

const NAMED_SURAH_PRESCRIPTION_REGEX =
  /\b(?:recite|read|listen to)\s+(surah\s+(?:al[- ]baqarah|yasin|al[- ]mulk|al[- ]kahf|al[- ]falaq|an[- ]nas|al[- ]ikhlas|al[- ]fatihah)|ayat\s+al[- ]kursi|mu['’]?awwidhat)\b/i;

const UNVERIFIED_SPEED_PROMISE_REGEX =
  /\b(instantly|immediately\s+(?:calms?|softens?|eases?|cures?|removes?|heals?)|immediate\s+(?:ease|tranquility|relief|cure|healing)|guaranteed\s+to\s+(?:cure|heal|fix|remove))\b/i;

export function validateGroundedOutput(
  text,
  {
    allowedSourceText = "",
    allowedArabicText = "",
    allowedVerseKeys = [],
    isVerseKeyAllowed = null,
    strictPrescriptions = false,
  } = {}
) {
  const raw = String(text || "");
  if (/^OUT_OF_SCOPE:/i.test(raw)) return { valid: true };

  const normSource = normalizeLatinText(allowedSourceText);
  const normArabic = normalizeArabicText(allowedArabicText);
  const answerBody = raw.split(/\nFOLLOW_UPS:\s*/i)[0] || raw;
  const issues = [];

  // 1. Block invented transliterated Du'a / Dhikr formulas
  const translitDuaRegex =
    /\b(?:all[aāâ]humm[aā]|rabb[aāâ]n[aāâ]|rabbi\s+(?:ighfir|inn[iīî]|ishra[hḥ]|zidn[iīî])|a['‘’]?[uūû]dhu\s+b[iī]|sub[hḥ][aā]n[a]?\s*all[aā]h\s+wa|astaghfir[u]?\s*ll[aā]h\s+al|l[aā]\s+il[aā]ha\s+ill[aā]|[hḥ]asbun[aā]?\s*ll[aā]h|l[aā]\s+[hḥ]awla\s+wa|y[aā]\s+[hḥ]ayyu)\b(?:\s+[a-z\u00C0-\u024F'‘’\u2010-\u2015-]+){1,7}/gi;
  const translitMatches = raw.match(translitDuaRegex) || [];
  for (const m of translitMatches) {
    const normMatch = normalizeLatinText(m);
    if (normMatch.length >= 10 && !normSource.includes(normMatch)) {
      issues.push(`unverified transliterated supplication ("${m}")`);
    }
  }

  // 2. Block invented quoted "O Allah..." supplications not in retrieved sources
  const englishDuaMatches = raw.match(/["“']O Allah,?\s+[^"”'\n]{8,90}/gi) || [];
  for (const m of englishDuaMatches) {
    const normMatch = normalizeLatinText(m);
    if (!normSource.includes(normMatch)) {
      issues.push(`unverified English du'a quote (${m})`);
    }
  }

  // 3. Block invented multi-word Arabic script not in retrieved sources
  const arabicMatches = raw.match(/[\u0600-\u06FF][\u0600-\u06FF\s\u064B-\u065F]{6,}/g) || [];
  for (const m of arabicMatches) {
    const cleanAr = normalizeArabicText(m);
    if (cleanAr.length >= 7 && !normArabic.includes(cleanAr)) {
      issues.push("unverified Arabic script not present in retrieved sources");
    }
  }

  // 3b. Block stray non-Latin/non-Arabic scripts (e.g., CJK tokens from multilingual models)
  const strayScriptMatch = raw.match(/[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]+/);
  if (strayScriptMatch) {
    issues.push(`non-English/non-Arabic script ("${strayScriptMatch[0]}")`);
  }

  // 4. Block unretrieved/non-existent Surah:Ayah citations (allowing safety anchor 39:53)
  if (allowedVerseKeys.length > 0 || typeof isVerseKeyAllowed === "function") {
    const allowedSet = new Set([...allowedVerseKeys.map((k) => String(k).trim()), "39:53"]);
    const verseMatches = raw.match(/\b(\d{1,3}:\d{1,3})\b/g) || [];
    for (const vk of verseMatches) {
      const okKey = allowedSet.has(vk) || (typeof isVerseKeyAllowed === "function" && isVerseKeyAllowed(vk));
      if (!okKey) {
        issues.push(`unretrieved Qur'an citation (${vk})`);
      }
    }
  }

  // 4b. Block guessed Hadith collection+number citations not present in retrieved sources
  const hadithRefRegex =
    /\b(?:Sahih\s+(?:al-)?Bukhari|Sahih\s+Muslim|Sunan\s+Ab[iī]\s+D[aā]w[uū]d|J[aā]mi['‘’]?\s+at-Tirmidh[iī]|Forty\s+Hadith\s+Qudsi)\s+(\d{1,5})\b/gi;
  let hm;
  while ((hm = hadithRefRegex.exec(answerBody)) !== null) {
    if (!normSource.includes(hm[1])) {
      issues.push(`unretrieved Hadith number (${hm[0]})`);
    }
  }

  // 5. Block secular self-help tips, clichés, and unorthodox mystical/new-age language
  for (const { label, pattern } of SELF_HELP_AND_UNORTHODOX_PATTERNS) {
    const m = answerBody.match(pattern);
    if (m && !normSource.includes(normalizeLatinText(m[0]))) {
      issues.push(`unverified ${label} ("${m[0]}")`);
    }
  }

  // 6. Block innovated dhikr counts or unverified litanies
  const countMatch = answerBody.match(INNOVATED_COUNT_REGEX);
  if (countMatch && !normSource.includes(normalizeLatinText(countMatch[0]))) {
    issues.push(`unverified dhikr/practice count ("${countMatch[0]}")`);
  }

  // 7. Block invented scholar/mystic attributions outside retrieved sources
  const attribMatch = answerBody.match(UNVERIFIED_ATTRIBUTION_REGEX);
  if (attribMatch && !normSource.includes(normalizeLatinText(attribMatch[1]))) {
    issues.push(`unretrieved attribution ("${attribMatch[0]}")`);
  }

  // 8. Block unsolicited fiqh/halal-haram legal verdicts
  const verdictMatch = answerBody.match(FIQH_VERDICT_REGEX);
  if (verdictMatch && !normSource.includes(normalizeLatinText(verdictMatch[0]))) {
    issues.push(`unsolicited fiqh ruling ("${verdictMatch[0]}")`);
  }

  // 9. Strict Prescription Guardrail (Sunnah Q&A): no worship/practice prescription unless in retrieved texts
  if (strictPrescriptions) {
    for (const rule of STRICT_PRESCRIPTION_RULES) {
      if (rule.outputPattern.test(answerBody) && !rule.sourcePattern.test(normSource)) {
        issues.push(`ungrounded prescription (${rule.label} not present in retrieved sources)`);
      }
    }
    const surahRxMatch = answerBody.match(NAMED_SURAH_PRESCRIPTION_REGEX);
    if (surahRxMatch && !normSource.includes(normalizeLatinText(surahRxMatch[1]))) {
      issues.push(`ungrounded Surah/Ayah prescription ("${surahRxMatch[1]}")`);
    }
    const speedPromiseMatch = answerBody.match(UNVERIFIED_SPEED_PROMISE_REGEX);
    if (speedPromiseMatch && !normSource.includes(normalizeLatinText(speedPromiseMatch[0]))) {
      issues.push(`unverified exaggerated claim ("${speedPromiseMatch[0]}")`);
    }
  }

  return issues.length ? { valid: false, issues } : { valid: true };
}

const ARABIC_GLOSS_TABLE = [
  { rx: /\b(Ṣalāh|Salat|Salah)\b(?!\s*\()/i, gloss: "prayer" },
  { rx: /\b(Ṣabr|Sabr)\b(?!\s*\()/i, gloss: "patience" },
  { rx: /\b(Shukr)\b(?!\s*\()/i, gloss: "gratitude" },
  { rx: /\b(Tawakkul)\b(?!\s*\()/i, gloss: "trust in Allah" },
  { rx: /\b(Tawbah)\b(?!\s*\()/i, gloss: "repentance" },
  { rx: /\b(Du['‘’]?[aā])\b(?!\s*\()/i, gloss: "supplication" },
  { rx: /\b(Dhikr)\b(?!\s*\()/i, gloss: "remembrance of Allah" },
  { rx: /\b(Sak[iī]nah)\b(?!\s*\()/i, gloss: "tranquility" },
  { rx: /\b(Niyyah)\b(?!\s*\()/i, gloss: "sincere intention" },
  { rx: /\b(Istiq[aā]mah)\b(?!\s*\()/i, gloss: "steadfast consistency" },
  { rx: /\b(Mu[hḥ][aā]sabah)\b(?!\s*\()/i, gloss: "self-reflection" },
];

export function ensureArabicTermsTranslated(text = "") {
  let out = String(text || "");
  for (const { rx, gloss } of ARABIC_GLOSS_TABLE) {
    out = out.replace(rx, (match, _g, offset) => {
      const before = out.slice(0, offset);
      const lastOpen = before.lastIndexOf("(");
      const lastClose = before.lastIndexOf(")");
      const insideParens = lastOpen > lastClose;
      const ahead = out.slice(offset + match.length, offset + match.length + 28);
      if (
        insideParens ||
        /^\s*[(,;/]/.test(ahead) ||
        new RegExp(`^\\s+(?:is|means|of)\\s+${gloss}`, "i").test(ahead)
      ) {
        return match;
      }
      return `${match} (${gloss})`;
    });
  }
  return out;
}
