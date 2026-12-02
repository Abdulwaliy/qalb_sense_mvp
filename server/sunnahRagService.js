// server/sunnahRagService.js
// Retrieval-Augmented Generation (RAG) index for Islamic Psychology & Tazkiyah Q&A,
// grounded in live verified Hadiths from SunnahSource.

import { fetchHadithByRef } from "./sunnahService.js";

const SYNONYM_MAP = {
  anxious: ["anxiety", "worry", "worried", "stress", "panic", "overthinking", "fear", "afraid", "future"],
  sad: ["grief", "grieving", "sorrow", "depressed", "depression", "cry", "tears", "loss", "heartbreak", "pain"],
  angry: ["anger", "furious", "mad", "temper", "irritated", "frustrated", "rage", "react"],
  guilty: ["guilt", "sin", "shame", "ashamed", "repent", "tawbah", "forgive", "forgiveness", "mistake", "relapse"],
  lonely: ["alone", "isolated", "unheard", "distant", "abandoned", "nobody"],
  tired: ["exhausted", "burnout", "drained", "fatigue", "weak", "numb", "lazy", "procrastinate", "consistent"],
  hopeful: ["hope", "mercy", "despair", "hopeless", "trust", "tawakkul"],
  quran: ["recite", "reciting", "sakinah", "peace", "calm", "tranquility", "heart"],
};

const PSYCHOLOGY_HADITH_INDEX = [
  {
    bookSlug: "bukhari",
    hadithNumber: "6369",
    theme: "Anxiety, Worry & Overthinking",
    keywords: ["anxiety", "anxious", "worry", "worried", "grief", "stress", "overwhelmed", "debt", "laziness", "helpless", "overthinking", "future"],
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
    theme: "Tranquility (Sakīnah) Through the Qur'an",
    keywords: ["quran", "sakinah", "peace", "calm", "tranquility", "rest", "heart", "recite", "anxiety"],
    summary: "Tranquility (Sakīnah) descends when the Qur'an is recited with presence of heart.",
  },
  {
    bookSlug: "hisn",
    hadithNumber: "46",
    theme: "Seeking Forgiveness in Sujūd",
    keywords: ["forgive", "guilt", "sujud", "sin", "dua", "secret", "hidden", "shame"],
    summary: "Hisn al-Muslim: 'O Allah, forgive all my sins, small and great, first and last, open and hidden.'",
  },
  {
    bookSlug: "hisn",
    hadithNumber: "49",
    theme: "Holistic Healing: Mercy, Guidance & Provision",
    keywords: ["healing", "mercy", "guidance", "provision", "repair", "broken", "dua", "peace"],
    summary: "Hisn al-Muslim: 'O Allah, forgive me, have mercy on me, guide me, mend/support me, grant me well-being, and provide for me.'",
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

/**
 * Retrieves top K relevant Islamic psychology Hadiths and hydrates them
 * live from SunnahSource API (with graceful fallback to curated summary).
 */
export async function retrievePsychologyHadiths(question, topK = 3) {
  const tokens = expandTokens(question);
  const lowerQ = String(question || "").toLowerCase();

  const scored = PSYCHOLOGY_HADITH_INDEX.map((entry) => {
    let score = 0;
    for (const kw of entry.keywords) {
      if (lowerQ.includes(kw)) score += 4;
      else if (tokens.includes(kw)) score += 2;
    }
    const themeWords = entry.theme.toLowerCase().split(/\s+/);
    for (const tw of themeWords) {
      if (tw.length > 3 && tokens.includes(tw)) score += 1.5;
    }
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // If no strong keyword match, provide balanced core mental-health Hadiths
  const selected =
    scored[0]?.score > 0
      ? scored.slice(0, topK).map((s) => s.entry)
      : [
          PSYCHOLOGY_HADITH_INDEX[0], // bukhari 6369
          PSYCHOLOGY_HADITH_INDEX[10], // qudsi40 15
          PSYCHOLOGY_HADITH_INDEX[6], // muslim 2999
        ];

  const hydrated = await Promise.allSettled(
    selected.map(async (item) => {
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
  );

  return hydrated
    .filter((r) => r.status === "fulfilled" && r.value)
    .map((r) => r.value);
}
