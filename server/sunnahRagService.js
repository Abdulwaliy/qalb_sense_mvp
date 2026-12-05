// server/sunnahRagService.js
// Hybrid Retrieval-Augmented Generation (RAG) for Islamic Psychology & Tazkiyah Q&A,
// combining modern-to-classical query expansion, SQLite FTS5 BM25, Gemini 768-dim embeddings,
// Reciprocal Rank Fusion (RRF), and xrefs/text deduplication.

import { deduplicateHadiths, fetchHadithByRef, searchHadithsHybrid } from "./sunnahService.js";
import { expandModernQueryTerms } from "./embeddingUtils.js";

const SYNONYM_MAP = {
  anxious: ["anxiety", "worry", "worried", "stress", "panic", "overthinking", "fear", "afraid", "future"],
  sad: ["grief", "grieving", "sorrow", "depressed", "depression", "cry", "tears", "loss", "heartbreak", "pain"],
  angry: ["anger", "furious", "mad", "temper", "irritated", "frustrated", "rage", "react"],
  guilty: ["guilt", "sin", "shame", "ashamed", "repent", "tawbah", "forgive", "forgiveness", "mistake", "relapse"],
  lonely: ["alone", "isolated", "unheard", "distant", "abandoned", "nobody"],
  tired: ["exhausted", "burnout", "drained", "fatigue", "weak", "numb", "lazy", "procrastinate", "consistent"],
  hopeful: ["hope", "mercy", "despair", "hopeless", "trust", "tawakkul"],
  quran: ["recite", "reciting", "recitation", "tilawah"],
  heartSoft: ["soften", "soft", "hard", "hardened", "hardness", "numb", "polished", "khushu", "submissive"],
  firmness: ["steadfast", "firm", "waver", "wavering", "steadiness", "iman"],
};

const PSYCHOLOGY_HADITH_INDEX = [
  {
    bookSlug: "bukhari",
    hadithNumber: "6369",
    theme: "Anxiety, Worry & Overthinking",
    keywords: ["anxiety", "anxious", "worry", "worried", "grief", "stress", "overwhelmed", "debt", "laziness", "helpless", "overthinking", "future", "restless", "insomnia"],
    summary: "Prophetic du'a seeking refuge in Allah from hamm (worry about the future), hazan (grief over the past), helplessness, and laziness.",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "2664",
    theme: "Striving & Letting Go of Outcomes (Tawakkul)",
    keywords: ["control", "outcome", "fail", "failure", "effort", "weak", "overthinking", "what if", "career", "plan", "anxiety"],
    summary: "Be eager for what benefits you, seek help from Allah, and do not feel helpless; trust Allah's decree rather than drowning in 'what ifs'.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "4563",
    theme: "Fear & Uncertainty",
    keywords: ["fear", "afraid", "panic", "uncertain", "crisis", "people", "threat", "scared"],
    summary: "HasbunAllahu wa ni'mal-Wakil — Allah is sufficient for us, spoken in moments of intense fear.",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "918",
    theme: "Grief, Loss & Healing",
    keywords: ["grief", "loss", "lost", "died", "death", "calamity", "hardship", "pain", "hurt", "heartbreak", "replace"],
    summary: "The du'a of Istirja' (Inna lillahi wa inna ilayhi raji'un): asking Allah to reward patience in affliction and replace loss with something better.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "1303",
    theme: "Honoring Tears Without Despair",
    keywords: ["cry", "crying", "tears", "weep", "grief", "sad", "sorrow", "heartbreak", "bereavement"],
    summary: "The eyes shed tears and the heart grieves, yet we say only what pleases our Lord — Islam honors healthy mourning without despair.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "5641",
    theme: "Meaning in Emotional Pain & Hardship",
    keywords: ["pain", "illness", "fatigue", "sorrow", "worry", "grief", "depressed", "suffering", "distress", "expiation"],
    summary: "No fatigue, illness, anxiety, sorrow, harm, or grief befalls a believer — even a thorn prick — except that Allah expiates sins by it.",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "2999",
    theme: "Emotional Resilience (Shukr & Sabr)",
    keywords: ["resilience", "grateful", "gratitude", "patient", "patience", "hardship", "ease", "balance", "mindset"],
    summary: "How wondrous is the affair of the believer: all of it is good — if ease comes, he is grateful; if hardship comes, he is patient.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "6116",
    theme: "Anger Regulation (Ghadab)",
    keywords: ["angry", "anger", "mad", "furious", "rage", "temper", "irritated", "frustrated", "snap", "argument"],
    summary: "A man asked the Prophet ﷺ for advice and he repeated: 'Do not get angry' — teaching emotional restraint before reacting.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "6114",
    theme: "True Emotional Strength",
    keywords: ["strength", "strong", "anger", "control", "self-control", "restraint", "temper", "frustrated"],
    summary: "The strong person is not the one who overpowers others, but the one who controls himself when angry.",
  },
  {
    bookSlug: "abudawud",
    hadithNumber: "1521",
    sourceLabel: "Sunan Abi Dawud 1521 · Jami‘ at-Tirmidhi 406 (Sahih)",
    arabic: "مَا مِنْ رَجُلٍ يُذْنِبُ ذَنْبًا ثُمَّ يَقُومُ فَيَتَطَهَّرُ ثُمَّ يُصَلِّي ثُمَّ يَسْتَغْفِرُ اللَّهَ إِلَّا غَفَرَ اللَّهُ لَهُ",
    theme: "Returning to Prayer After Sin or Shame (Salat at-Tawbah)",
    keywords: ["pray", "praying", "prayer", "salah", "wudu", "shame", "ashamed", "guilt", "guilty", "sin", "repent", "tawbah", "forgive", "again", "start", "begin"],
    summary: "No servant commits a sin, purifies himself (Wudu), prays two rak'ahs, and asks Allah for forgiveness except that Allah forgives him.",
  },
  {
    bookSlug: "qudsi40",
    hadithNumber: "34",
    theme: "Guilt, Shame & Boundless Forgiveness",
    keywords: ["guilt", "guilty", "sin", "sins", "shame", "ashamed", "forgive", "forgiveness", "repent", "tawbah", "relapse", "dua"],
    summary: "Hadith Qudsi: Even if your sins reach the clouds of the sky, as long as you call upon Allah and seek forgiveness, He forgives without hesitation.",
  },
  {
    bookSlug: "qudsi40",
    hadithNumber: "15",
    theme: "Hope, Self-Talk & Closeness to Allah",
    keywords: ["hope", "hopeless", "lonely", "alone", "distant", "near", "close", "dhikr", "expect", "despair", "think"],
    summary: "Hadith Qudsi: 'I am as My servant thinks of Me' — when you take one step toward Allah, He comes to you at speed.",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "2747",
    theme: "Allah's Joy When You Return",
    keywords: ["repent", "repentance", "tawbah", "guilt", "return", "slip", "mistake", "sin", "ashamed"],
    summary: "Allah rejoices more over the repentance of His servant than a traveler who finds his lost camel in the desert.",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "482",
    theme: "Loneliness & Intimacy in Sujūd",
    keywords: ["lonely", "alone", "unheard", "isolated", "sujud", "prostration", "prayer", "dua", "close"],
    summary: "The closest a servant is to his Lord is in prostration (Sujūd), so pour your heart out in Du'a there.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "6464",
    theme: "Burnout, Numbness & Steady Small Steps",
    keywords: ["burnout", "exhausted", "tired", "numb", "consistent", "consistency", "small", "habit", "overwhelmed", "worship"],
    summary: "The most beloved deeds to Allah are those done consistently, even if they are small.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "39",
    theme: "Gentleness Against Spiritual Perfectionism",
    keywords: ["perfectionism", "hard", "overwhelmed", "burnout", "ease", "gentle", "moderate", "burden"],
    summary: "Indeed, this religion is ease; no one makes it rigid except that it overwhelms him — so aim for moderation and glad tidings.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "4205",
    theme: "Fatigue & Inner Strength",
    keywords: ["tired", "exhausted", "drained", "fatigue", "weak", "strength", "energy", "helpless"],
    summary: "La hawla wa la quwwata illa billah — a treasure from Paradise when human strength runs out.",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "2593",
    theme: "Compassion & Self-Gentleness (Rifq)",
    keywords: ["gentle", "gentleness", "kind", "compassion", "harsh", "mercy", "self-compassion", "calm"],
    summary: "Allah is Gentle (Rafīq) and loves gentleness in all affairs; gentleness adorns everything it touches.",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "5018",
    theme: "Tranquility (Sakīnah) Through Reciting the Qur'an",
    keywords: ["quran", "recite", "reciting", "recitation", "tilawah", "surah", "sakinah"],
    summary: "Tranquility (Sakīnah) descended while Usaid bin Hudair recited Surat Al-Baqarah at night (Sahih al-Bukhari 5018).",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "6407",
    theme: "Remembrance of Allah: The Living and the Dead",
    keywords: ["soften", "soft", "hard", "hardened", "hardness", "numb", "dead", "alive", "dhikr", "remembrance", "heart"],
    summary: "The Prophet ﷺ said the example of the one who remembers his Lord in comparison to the one who does not is that of a living creature compared to a dead one (Sahih al-Bukhari 6407).",
  },
  {
    bookSlug: "tirmidhi",
    hadithNumber: "3334",
    theme: "Polishing the Heart After Sin (Tawbah)",
    keywords: ["soften", "soft", "hard", "hardened", "rust", "rusted", "spot", "stain", "sin", "repent", "forgiveness", "polished", "clean", "heart"],
    summary: "When a servant commits a sin, a black spot appears on his heart; if he refrains from it, seeks forgiveness, and repents, his heart is polished clean (Jami' at-Tirmidhi 3334 — Hasan).",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "2655",
    theme: "Asking Allah to Direct the Heart",
    keywords: ["soften", "soft", "steadfast", "firm", "waver", "wavering", "drift", "iman", "faith", "heart", "hearts"],
    summary: "The Prophet ﷺ taught that human hearts are between two Fingers of the Most Merciful, Who turns them as He wills, and the Prophet ﷺ himself would supplicate asking Allah to direct our hearts to His obedience (Sahih Muslim 2655).",
  },
  {
    bookSlug: "hisn",
    hadithNumber: "46",
    theme: "Seeking Forgiveness in Sujūd",
    keywords: ["forgive", "guilt", "sujud", "prostrating", "prostration", "prostrate", "sin", "dua", "secret", "hidden", "shame"],
    summary: "Hisn al-Muslim: 'O Allah, forgive all my sins, small and great, first and last, open and hidden.'",
  },
  {
    bookSlug: "muslim",
    hadithNumber: "408",
    theme: "Peace & Mercy Through Ṣalawāt",
    keywords: ["salawat", "darood", "blessings", "prophet", "loneliness", "lonely", "peace", "comfort"],
    summary: "Whoever sends one blessing upon the Prophet ﷺ, Allah sends ten blessings upon him.",
  },
  {
    bookSlug: "abudawud",
    hadithNumber: "2774",
    theme: "Gratitude & Humility When Ease Arrives",
    keywords: ["gratitude", "grateful", "thankful", "blessing", "blessings", "praise", "alhamdulillah", "ease", "relief", "sujud"],
    summary: "Whenever something pleasing happened to the Prophet ﷺ, he fell down in prostration in gratitude to Allah.",
  },
  {
    bookSlug: "hisn",
    hadithNumber: "49",
    theme: "Holistic Healing: Mercy, Guidance & Provision",
    keywords: ["healing", "mercy", "guidance", "provision", "repair", "broken", "dua", "peace"],
    summary: "Hisn al-Muslim: 'O Allah, forgive me, have mercy on me, guide me, mend/support me, grant me well-being, and provide for me.'",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "6664",
    theme: "Intrusive Thoughts & Whispers (Waswās)",
    keywords: ["waswas", "whisper", "whispers", "intrusive", "thoughts", "doubt", "doubts", "satan", "shaytan", "mind"],
    summary: "Allah forgives His followers for what their souls whisper or suggest to them so long as they do not act on it or speak it (Sahih al-Bukhari 6664).",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "5017",
    theme: "Nighttime Peace & Sleep Protection",
    keywords: ["sleep", "sleeping", "night", "nightmare", "nightmares", "insomnia", "restless", "bed", "bedtime"],
    summary: "Every night upon going to bed, the Prophet ﷺ recited Surah Al-Ikhlas, Al-Falaq, and An-Nas into his cupped palms and wiped over his body (Sahih al-Bukhari 5017).",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "6490",
    theme: "Purifying Comparison & Discontent",
    keywords: ["compare", "comparison", "comparing", "envious", "inferior", "behind", "blessing", "contentment", "wealth"],
    summary: "When looking at someone favored in wealth or appearance, look also at one who has less, so you do not belittle Allah's favors upon you (Sahih al-Bukhari 6490).",
  },
  {
    bookSlug: "bukhari",
    hadithNumber: "6065",
    theme: "Healing Envy & Resentment (Ḥasad)",
    keywords: ["envy", "jealous", "jealousy", "hasad", "hatred", "resentment", "grudge", "brotherhood"],
    summary: "Do not hate one another, do not be jealous of one another, and be servants of Allah as brothers (Sahih al-Bukhari 6065).",
  },
  {
    bookSlug: "tirmidhi",
    hadithNumber: "3895",
    theme: "Mercy & Gentleness With Family",
    keywords: ["family", "spouse", "wife", "husband", "marriage", "home", "gentleness", "kind"],
    summary: "The best of you is the one who is best to his family, and the Prophet ﷺ was the best of all to his family (Jami' at-Tirmidhi 3895 — Sahih).",
  },
];

function expandTokens(text) {
  const raw = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const expanded = new Set(raw);
  for (const token of raw) {
    for (const [root, list] of Object.entries(SYNONYM_MAP)) {
      if (token === root || list.includes(token)) {
        expanded.add(root);
        list.forEach((syn) => expanded.add(syn));
      }
    }
  }
  return Array.from(expanded);
}

/** Returns unique grounded themes from the Islamic psychology Hadith index. */
export function getPsychologyThemes() {
  return Array.from(new Set(PSYCHOLOGY_HADITH_INDEX.map((e) => e.theme)));
}

const OFF_TOPIC_CHAPTER_REGEX =
  /\b(deserts? her husband|menstruat|suckling|wet dream|spoils of war|stoning|adulter|lashing|blood money|retaliation|usury|selling|buying|camel in its bind|caused .*? to forget|forgotten such-and-such verse|hunting|slaughter(?:ing)?|inheritance share|will and testament|oaths and vows|expiring|urine|defecat)\b/i;

function isOffTopicFallbackHadith(hit, questionText = "") {
  const combinedText = `${hit.theme || ""} ${hit.englishHeading || ""} ${hit.translation || ""}`;
  const match = combinedText.match(OFF_TOPIC_CHAPTER_REGEX);
  if (!match) return false;
  const qLower = String(questionText || "").toLowerCase();
  // Only allow off-topic legal/memorization/war texts if the user's question explicitly asks about them
  if (/\b(memoriz|forget|forgot|husband|wife|marriage|fast|wudu|slaughter|inherit)\b/i.test(qLower)) {
    return false;
  }
  return true;
}

const STOPWORDS = new Set([
  "what", "when", "where", "which", "would", "could", "should", "there", "their", "about", "with", "from", "into",
  "that", "this", "have", "will", "just", "very", "more", "some", "make", "feel", "feeling", "help", "verses", "verse",
  "quickly", "allah", "prophet", "sunnah", "quran", "islam", "islamic", "teach", "says",
]);

function hasLexicalOverlap(questionText = "", hit = {}) {
  const qWords = String(questionText || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  if (qWords.length === 0) return true;
  const hitBlob = `${hit.theme || ""} ${hit.translation || ""} ${hit.summary || ""}`.toLowerCase();
  return qWords.some((w) => hitBlob.includes(w));
}
function escapeRegex(str = "") {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWholeWord(text = "", keyword = "") {
  if (!keyword) return false;
  const rx = new RegExp(`\\b${escapeRegex(keyword)}\\b`, "i");
  return rx.test(text);
}

/**
 * Retrieves top K relevant Islamic psychology Hadiths using:
 * 1) Modern-to-classical query expansion (#2)
 * 2) Curated domain index hydration from local SQLite (weighted strongly toward the actual question)
 * 3) Hybrid FTS5 + 768-dim Gemini Vector RRF search + xrefs/text deduplication (#1 & #3)
 */
export async function retrievePsychologyHadiths(question, topK = 3, contextText = "") {
  const normalizedQuestion = String(question || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const normalizedContext = String(contextText || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const tokens = expandTokens(normalizedQuestion);
  const { expandedTokens } = expandModernQueryTerms(normalizedQuestion);
  const mergedQuestionTokens = new Set([...tokens, ...expandedTokens]);
  const contextTokens = new Set([
    ...expandTokens(normalizedContext),
    ...expandModernQueryTerms(normalizedContext).expandedTokens,
  ]);
  const lowerQ = normalizedQuestion.toLowerCase();
  const lowerCtx = normalizedContext.toLowerCase();

  const scored = PSYCHOLOGY_HADITH_INDEX.map((entry) => {
    let questionScore = 0;
    let contextScore = 0;

    for (const kw of entry.keywords) {
      if (hasWholeWord(lowerQ, kw)) questionScore += 4;
      else if (mergedQuestionTokens.has(kw)) questionScore += 2;

      if (hasWholeWord(lowerCtx, kw) || contextTokens.has(kw)) {
        contextScore += 0.35;
      }
    }

    const themeWords = entry.theme.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/);
    for (const tw of themeWords) {
      if (tw.length > 3 && mergedQuestionTokens.has(tw)) questionScore += 1.5;
    }

    // Never allow mood/journal background context to overshadow a clear question mismatch
    const cappedCtxScore = questionScore > 0 ? Math.min(contextScore, 1.5) : Math.min(contextScore, 1.0);
    return { entry, questionScore, score: questionScore + cappedCtxScore };
  });

  scored.sort((a, b) => b.score - a.score);
  const hasStrongCuratedMatch = (scored[0]?.questionScore || 0) >= 4;

  const curatedPool =
    scored[0]?.score > 0
      ? scored.slice(0, topK).map((s) => s.entry)
      : [
          PSYCHOLOGY_HADITH_INDEX[0], // bukhari 6369
          PSYCHOLOGY_HADITH_INDEX[10], // qudsi40 15
          PSYCHOLOGY_HADITH_INDEX[6], // muslim 2999
        ];

  const [hydratedCurated, hybridHits] = await Promise.all([
    Promise.allSettled(
      curatedPool.map(async (item) => {
        try {
          const live = await fetchHadithByRef(item.bookSlug, item.hadithNumber);
          if (live) {
            return {
              ...live,
              theme: item.theme,
              summary: item.summary,
            };
          }
        } catch {
          // Fallback below
        }
        return {
          bookSlug: item.bookSlug,
          hadithNumber: item.hadithNumber,
          theme: item.theme,
          summary: item.summary,
          translation: item.summary,
          arabic: item.arabic || "",
          narrator: "",
          source: item.sourceLabel || `${item.bookSlug} ${item.hadithNumber}`,
          verified: Boolean(item.sourceLabel),
        };
      })
    ),
    searchHadithsHybrid(normalizedQuestion, topK + 3),
  ]);

  const curatedResults = hydratedCurated
    .filter((r) => r.status === "fulfilled" && r.value)
    .map((r) => r.value)
    .filter((h) => !/\b(?:da['’]?if|mawdu)\b/i.test(h.grading || ""));

  const formattedHybrid = hybridHits
    .map((hit) => ({
      ...hit,
      theme: hit.theme || hit.englishHeading || "Authentic Prophetic Guidance",
      summary: hit.summary || (hit.translation ? hit.translation.slice(0, 220) : ""),
    }))
    .filter((hit) => !isOffTopicFallbackHadith(hit, normalizedQuestion))
    .filter((hit) => !hasStrongCuratedMatch || hasLexicalOverlap(normalizedQuestion, hit));

  const curatedMatchesQuestion = curatedResults.filter((_, idx) => (scored[idx]?.questionScore || 0) >= 2);
  const combined =
    hasStrongCuratedMatch && curatedMatchesQuestion.length >= 2
      ? [...curatedMatchesQuestion, ...formattedHybrid]
      : hasStrongCuratedMatch
      ? [...curatedResults, ...formattedHybrid]
      : formattedHybrid.length > 0
      ? [...formattedHybrid, ...curatedResults]
      : curatedResults;

  return deduplicateHadiths(combined, topK);
}
