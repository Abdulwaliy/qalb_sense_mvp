// server/quranService.js
// Integrates with Quran Foundation Content API v4 (https://api-docs.quran.foundation/)
// AND the local 6,236-verse SQLite + FTS5 + 768-dim semantic vector Qur'an index.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DatabaseSync } from "node:sqlite";
import { cosineSimFromBlob, embedQueryText, expandModernQueryTerms, mergeRrfLists } from "./embeddingUtils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const QURAN_DB_PATH = path.join(__dirname, "data", "hadith.db");

let quranDbInstance = null;
let cachedQuranVectors = null;

function getQuranDb() {
  if (quranDbInstance) return quranDbInstance;
  if (!fs.existsSync(QURAN_DB_PATH)) return null;
  try {
    const db = new DatabaseSync(QURAN_DB_PATH, { readOnly: true });
    const hasTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='quran_verses'")
      .get();
    if (!hasTable) {
      db.close();
      return null;
    }
    quranDbInstance = db;
    return db;
  } catch {
    return null;
  }
}

export function isLocalQuranDbConfigured() {
  return Boolean(getQuranDb());
}

export function getLocalVerseByKey(verseKey) {
  const db = getQuranDb();
  if (!db || !verseKey) return null;
  try {
    return db
      .prepare("SELECT * FROM quran_verses WHERE verseKey = ? LIMIT 1")
      .get(String(verseKey).trim()) || null;
  } catch {
    return null;
  }
}

function getCachedQuranVectors() {
  if (cachedQuranVectors !== null) return cachedQuranVectors;
  const db = getQuranDb();
  if (!db) return [];
  try {
    const hasTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='quran_embeddings'")
      .get();
    if (!hasTable) {
      cachedQuranVectors = [];
      return [];
    }
    cachedQuranVectors = db
      .prepare(`
        SELECT q.id, q.verseKey, q.surahName, q.arabic, q.translation, e.vector
        FROM quran_embeddings e
        JOIN quran_verses q ON q.id = e.verseId
      `)
      .all();
    return cachedQuranVectors;
  } catch {
    cachedQuranVectors = [];
    return [];
  }
}

export async function searchQuranHybrid(question = "", limit = 3) {
  const db = getQuranDb();
  if (!db) return [];

  const { baseTokens, expandedTokens, vectorText } = expandModernQueryTerms(question);
  const ftsTokens = expandedTokens.slice(0, 8);
  let ftsHits = [];

  if (ftsTokens.length > 0) {
    const ftsQuery = ftsTokens.map((t) => `"${t.replace(/"/g, "")}"`).join(" OR ");
    try {
      ftsHits = db
        .prepare(`
          SELECT q.*
          FROM quran_fts f
          JOIN quran_verses q ON q.id = f.rowid
          WHERE quran_fts MATCH ?
          ORDER BY bm25(quran_fts) ASC
          LIMIT ?
        `)
        .all(ftsQuery, 15);
    } catch {
      ftsHits = [];
    }
  }

  let vectorHits = [];
  const cachedVectors = getCachedQuranVectors();
  if (cachedVectors.length > 0) {
    const qVec = await embedQueryText(vectorText || question);
    if (qVec) {
      vectorHits = cachedVectors
        .map((row) => ({
          ...row,
          sim: cosineSimFromBlob(qVec, row.vector),
        }))
        .sort((a, b) => b.sim - a.sim)
        .slice(0, 12)
        .filter((x) => x.sim >= 0.45);
    }
  }

  const CONTEXT_FRAGMENT_REGEX =
    /^(?:except\s+for\s+those|except\s+those|those\s+who\s+disbeliev|they\s+ask\s+you\s+about|forbidden\s+to\s+you|and\s+when\s+(?:we|moses|pharaoh)|when\s+the\s+hypocrites)/i;

  const candidateMap = new Map();
  for (const v of [...ftsHits, ...vectorHits]) {
    if (CONTEXT_FRAGMENT_REGEX.test(String(v.translation || "").trim())) {
      const qLower = String(question || "").toLowerCase();
      if (!/\b(hypocrite|moses|pharaoh|apostasy|disbeliev|forbidden)\b/i.test(qLower)) continue;
    }
    if (!candidateMap.has(v.verseKey)) candidateMap.set(v.verseKey, v);
  }
  const localHits = [...candidateMap.values()]
    .map((v) => {
      const lower = String(v.translation || "").toLowerCase();
      let baseHitCount = 0;
      let score = 0;
      for (const t of baseTokens) {
        if (lower.includes(t)) {
          score += 3;
          baseHitCount += 1;
        }
      }
      for (const t of expandedTokens) if (lower.includes(t)) score += 1.2;
      if (v.translation.length > 35 && v.translation.length < 280) score += 0.6;
      return { v, score, baseHitCount };
    })
    .filter((x) => x.baseHitCount > 0 || (x.v.sim && x.v.sim >= 0.58))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.v);

  const validSet = new Set(localHits.map((v) => v.verseKey));
  const fused = mergeRrfLists(
    [
      { items: ftsHits.filter((v) => validSet.has(v.verseKey)), weight: 1.0 },
      { items: vectorHits.filter((v) => validSet.has(v.verseKey)), weight: 1.35 },
      { items: localHits, weight: 0.9 },
    ],
    { getId: (v) => v.verseKey }
  );

  return fused.slice(0, limit).map((v) => ({
    key: v.verseKey,
    source: `${v.surahName} ${v.verseKey}`,
    theme: `Surah ${v.surahName} · Qur’anic Guidance`,
    arabic: v.arabic,
    translation: v.translation,
  }));
}

const SURAH_NAME_TO_NUMBER = {
  "al-fatihah": 1, "fatihah": 1,
  "al-baqarah": 2, "baqarah": 2,
  "ali 'imran": 3, "al-imran": 3, "imran": 3,
  "an-nisa": 4, "nisa": 4,
  "al-ma'idah": 5, "maidah": 5,
  "al-an'am": 6, "anam": 6,
  "al-a'raf": 7, "araf": 7,
  "al-anfal": 8, "anfal": 8,
  "at-tawbah": 9, "tawbah": 9,
  "yunus": 10, "hud": 11, "yusuf": 12,
  "ar-ra'd": 13, "ra'd": 13, "rad": 13,
  "ibrahim": 14, "al-hijr": 15, "an-nahl": 16,
  "al-isra": 17, "isra": 17, "al-kahf": 18, "kahf": 18,
  "maryam": 19, "taha": 20, "ta-ha": 20,
  "al-anbiya": 21, "al-hajj": 22, "al-mu'minun": 23,
  "an-nur": 24, "al-furqan": 25, "ash-shu'ara": 26,
  "an-naml": 27, "al-qasas": 28, "al-ankabut": 29,
  "ar-rum": 30, "luqman": 31, "as-sajdah": 32,
  "al-ahzab": 33, "saba": 34, "fatir": 35,
  "yasin": 36, "ya-sin": 36, "as-saffat": 37, "sad": 38,
  "az-zumar": 39, "zumar": 39, "ghafir": 40, "fussilat": 41,
  "ash-shura": 42, "az-zukhruf": 43, "ad-dukhan": 44,
  "al-jathiyah": 45, "al-ahqaf": 46, "muhammad": 47,
  "al-fath": 48, "al-hujurat": 49, "qaf": 50,
  "adh-dhariyat": 51, "at-tur": 52, "an-najm": 53,
  "al-qamar": 54, "ar-rahman": 55, "rahman": 55,
  "al-waqi'ah": 56, "al-hadid": 57, "al-mujadila": 58,
  "al-hashr": 59, "al-mumtahanah": 60, "as-saf": 61,
  "al-jumu'ah": 62, "al-munafiqun": 63, "at-taghabun": 64,
  "at-talaq": 65, "talaq": 65, "at-tahrim": 66, "al-mulk": 67,
  "al-qalam": 68, "al-haqqah": 69, "al-ma'arij": 70,
  "nuh": 71, "al-jinn": 72, "al-muzzammil": 73, "al-muddaththir": 74,
  "al-qiyamah": 75, "al-insan": 76, "al-mursalat": 77,
  "an-naba": 78, "an-nazi'at": 79, "abasa": 80, "at-takwir": 81,
  "al-infitar": 82, "al-mutaffifin": 83, "al-inshiqaq": 84,
  "al-buruj": 85, "at-tariq": 86, "al-a'la": 87, "al-ghashiyah": 88,
  "al-fajr": 89, "al-balad": 90, "ash-shams": 91, "shams": 91,
  "al-layl": 92, "ad-duha": 93, "duha": 93,
  "ash-sharh": 94, "al-inshirah": 94, "inshirah": 94,
  "at-tin": 95, "al-alaq": 96, "al-qadr": 97, "al-bayyinah": 98,
  "az-zalzalah": 99, "al-adiyat": 100, "al-qari'ah": 101,
  "at-takathur": 102, "al-asr": 103, "al-humazah": 104,
  "al-fil": 105, "quraysh": 106, "al-ma'un": 107, "al-kawthar": 108,
  "al-kafirun": 109, "an-nasr": 110, "al-masad": 111,
  "al-ikhlas": 112, "al-falaq": 113, "an-nas": 114,
};

export const CURATED_MOOD_VERSES = {
  // Pleasant / Grounded
  Grateful: [
    { key: "14:7", source: "Ibrahim 14:7", theme: "Ash-Shukr · Gratitude", arabic: "لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ", translation: "If you are grateful, I will surely increase you in favor." },
    { key: "27:40", source: "An-Naml 27:40", theme: "Shukr & Tawāḍu‘ · Humble Gratitude", arabic: "هَٰذَا مِن فَضْلِ رَبِّي لِيَبْلُوَنِي أَأَشْكُرُ أَمْ أَكْفُرُ", translation: "This is from the favor of my Lord to test me whether I will be grateful or ungrateful." },
  ],
  Inspired: [
    { key: "16:97", source: "An-Nahl 16:97", theme: "‘Amal Ṣāliḥ · Righteous Purpose", arabic: "مَنْ عَمِلَ صَالِحًا مِّن ذَكَرٍ أَوْ أُنثَىٰ وَهُوَ مُؤْمِنٌ فَلَنُحْيِيَنَّهُ حَيَاةً طَيِّبَةً", translation: "Whoever does righteousness, whether male or female, while he is a believer—We will surely cause him to live a good life." },
    { key: "29:69", source: "Al-Ankabut 29:69", theme: "Al-Himmah · Striving with Purpose", arabic: "وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا", translation: "And those who strive for Us—We will surely guide them to Our ways." },
  ],
  Joyful: [
    { key: "10:58", source: "Yunus 10:58", theme: "Al-Faraḥ · Spiritual Joy", arabic: "قُلْ بِفَضْلِ اللَّهِ وَبِرَحْمَتِهِ فَبِذَٰلِكَ فَلْيَفْرَحُوا", translation: "In the bounty of Allah and in His mercy—in that let them rejoice." },
  ],
  Serene: [
    { key: "48:4", source: "Al-Fath 48:4", theme: "As-Sakīnah · Tranquility of Heart", arabic: "هُوَ الَّذِي أَنزَلَ السَّكِينَةَ فِي قُلُوبِ الْمُؤْمِنِينَ", translation: "It is He who sent down tranquility into the hearts of the believers." },
    { key: "26:89", source: "Ash-Shu'ara 26:89", theme: "Qalbin Salīm · The Sound Heart", arabic: "إِلَّا مَنْ أَتَى اللَّهَ بِقَلْبٍ سَلِيمٍ", translation: "Except one who comes to Allah with a sound heart." },
  ],
  Hopeful: [
    { key: "94:6", source: "Al-Inshirah 94:6", theme: "Al-Yusr · Ease After Hardship", arabic: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", translation: "Verily, with every hardship comes ease." },
    { key: "65:7", source: "At-Talaq 65:7", theme: "Ar-Rajā’ · Hope After Difficulty", arabic: "سَيَجْعَلُ اللَّهُ بَعْدَ عُسْرٍ يُسْرًا", translation: "Allah will bring about, after hardship, ease." },
  ],
  Content: [
    { key: "89:27", source: "Al-Fajr 89:27", theme: "An-Nafs al-Muṭma’innah · Reassured Soul", arabic: "يَا أَيَّتُهَا النَّفْسُ الْمُطْمَئِنَّةُ", translation: "O reassured soul..." },
    { key: "10:58", source: "Yunus 10:58", theme: "Al-Faraḥ · Spiritual Joy", arabic: "قُلْ بِفَضْلِ اللَّهِ وَبِرَحْمَتِهِ فَبِذَٰلِكَ فَلْيَفْرَحُوا", translation: "In the bounty of Allah and in His mercy—in that let them rejoice." },
  ],
  Relieved: [
    { key: "94:5", source: "Al-Inshirah 94:5", theme: "Al-Faraj · Relief Alongside Hardship", arabic: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا", translation: "For indeed, with hardship will be ease." },
  ],
  Present: [
    { key: "23:2", source: "Al-Mu'minun 23:2", theme: "Al-Khushū‘ · Humble Presence", arabic: "الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ", translation: "Those who are humbly attentive in their prayer." },
  ],
  // High-Arousal / Agitated
  Anxious: [
    { key: "13:28", source: "Ar-Ra'd 13:28", theme: "Iṭmi’nān al-Qalb · Heart Serenity", arabic: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", translation: "Surely in the remembrance of Allah do hearts find comfort." },
    { key: "65:3", source: "At-Talaq 65:3", theme: "At-Tawakkul · Sacred Reliance", arabic: "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ", translation: "And whoever relies upon Allah—then He is sufficient for them." },
  ],
  Overwhelmed: [
    { key: "2:286", source: "Al-Baqarah 2:286", theme: "Al-Wus‘ · Psychological Capacity", arabic: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", translation: "Allah does not burden a soul beyond what it can bear." },
    { key: "94:6", source: "Al-Inshirah 94:6", theme: "Al-Yusr · Relief in Constriction", arabic: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", translation: "Verily, with every hardship comes ease." },
  ],
  Frustrated: [
    { key: "3:134", source: "Ali 'Imran 3:134", theme: "Kaẓm al-Ghayẓ · Emotional Regulation", arabic: "وَالْكَاظِمِينَ الْغَيْظَ وَالْعَافِينَ عَنِ النَّاسِ", translation: "Those who restrain anger and pardon people—and Allah loves the doers of good." },
    { key: "42:37", source: "Ash-Shura 42:37", theme: "Al-‘Afw · Forgiving Strength", arabic: "وَإِذَا مَا غَضِبُوا هُمْ يَغْفِرُونَ", translation: "And when they are angry, they forgive." },
  ],
  Restless: [
    { key: "13:28", source: "Ar-Ra'd 13:28", theme: "Dhikr · Calming Scattered Thoughts", arabic: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", translation: "Surely in the remembrance of Allah do hearts find comfort." },
    { key: "73:8", source: "Al-Muzzammil 73:8", theme: "At-Tabattul · Quiet Devotion", arabic: "وَاذْكُرِ اسْمَ رَبِّكَ وَتَبَتَّلْ إِلَيْهِ تَبْتِيلًا", translation: "And remember the name of your Lord and devote yourself to Him with complete devotion." },
  ],
  // Low-Arousal / Heavy
  Grieving: [
    { key: "93:3", source: "Ad-Duha 93:3", theme: "Ar-Raḥmah · Emotional Consolation", arabic: "مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ", translation: "Your Lord has not abandoned you, nor has He become displeased." },
    { key: "12:86", source: "Yusuf 12:86", theme: "Ash-Shakwā ilallāh · Vulnerability Before Allah", arabic: "إِنَّمَا أَشْكُو بَثِّي وَحُزْنِي إِلَى اللَّهِ", translation: "I only complain of my suffering and my grief to Allah." },
  ],
  Lonely: [
    { key: "9:40", source: "At-Tawbah 9:40", theme: "Al-Ma‘iyyah · Divine Companionship", arabic: "لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا", translation: "Do not grieve; indeed Allah is with us." },
    { key: "50:16", source: "Qaf 50:16", theme: "Al-Qurb · Allah's Nearness", arabic: "وَنَحْنُ أَقْرَبُ إِلَيْهِ مِنْ حَبْلِ الْوَرِيدِ", translation: "And We are closer to him than his jugular vein." },
  ],
  Remorseful: [
    { key: "39:53", source: "Az-Zumar 39:53", theme: "At-Tawbah & Ar-Raḥmah · Mercy & Return", arabic: "قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ", translation: "Say, O My servants who have transgressed against themselves: do not despair of the mercy of Allah." },
  ],
  Discouraged: [
    { key: "65:7", source: "At-Talaq 65:7", theme: "Ar-Rajā’ · Ease After Hardship", arabic: "سَيَجْعَلُ اللَّهُ بَعْدَ عُسْرٍ يُسْرًا", translation: "Allah will bring about, after hardship, ease." },
    { key: "93:3", source: "Ad-Duha 93:3", theme: "Ar-Raḥmah · Emotional Consolation", arabic: "مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ", translation: "Your Lord has not abandoned you, nor has He become displeased." },
  ],
  Exhausted: [
    { key: "2:286", source: "Al-Baqarah 2:286", theme: "Al-Wus‘ · Psychological Capacity", arabic: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", translation: "Allah does not burden a soul beyond what it can bear." },
    { key: "2:185", source: "Al-Baqarah 2:185", theme: "Al-Yusr · Divine Ease", arabic: "يُرِيدُ اللَّهُ بِكُمُ الْيُسْرَ وَلَا يُرِيدُ بِكُمُ الْعُسْرَ", translation: "Allah intends for you ease and does not intend for you hardship." },
  ],
  Numb: [
    { key: "57:16", source: "Al-Hadid 57:16", theme: "Khushū‘ al-Qalb · Softening the Heart", arabic: "أَلَمْ يَأْنِ لِلَّذِينَ آمَنُوا أَن تَخْشَعَ قُلُوبُهُمْ لِذِكْرِ اللَّهِ", translation: "Has the time not come for those who have believed that their hearts should become humbly soft at the remembrance of Allah?" },
    { key: "39:53", source: "Az-Zumar 39:53", theme: "Ar-Raḥmah · Return Without Despair", arabic: "لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ", translation: "Do not despair of the mercy of Allah." },
  ],
  Unmotivated: [
    { key: "94:7", source: "Al-Inshirah 94:7", theme: "Al-‘Azīmah · Renewed Resolve", arabic: "فَإِذَا فَرَغْتَ فَانصَبْ", translation: "So when you have finished your duties, then stand up for worship and effort." },
  ],
  "Burnt Out": [
    { key: "73:8", source: "Al-Muzzammil 73:8", theme: "At-Tabattul · Sacred Rest & Reconnection", arabic: "وَاذْكُرِ اسْمَ رَبِّكَ وَتَبَتَّلْ إِلَيْهِ تَبْتِيلًا", translation: "And remember the name of your Lord and devote yourself to Him with complete devotion." },
  ],
  neutral: [
    { key: "91:9", source: "Ash-Shams 91:9", theme: "At-Tazkiyah · Soul Purification", arabic: "قَدْ أَفْلَحَ مَن زَكَّاهَا", translation: "He has succeeded who purifies the soul." },
    { key: "59:18", source: "Al-Hashr 59:18", theme: "Al-Muḥāsabah · Self-Reckoning", arabic: "وَلْتَنظُرْ نَفْسٌ مَّا قَدَّمَتْ لِغَدٍ", translation: "Let every soul look to what it has sent forth for tomorrow." },
  ],
};

const MOOD_ALIASES = {
  Happy: "Grateful",
  Sad: "Grieving",
  Angry: "Frustrated",
  Calm: "Serene",
  Tired: "Exhausted",
  Guilty: "Remorseful",
  Ashamed: "Remorseful",
  Depressed: "Grieving",
};

let cachedToken = null;
let tokenExpiresAt = 0;

function getEndpoints() {
  const isPrelive = process.env.QURAN_ENV === "prelive";
  return {
    oauthUrl: isPrelive
      ? "https://prelive-oauth2.quran.foundation/oauth2/token"
      : "https://oauth2.quran.foundation/oauth2/token",
    apiBase: isPrelive
      ? "https://apis-prelive.quran.foundation/content/api/v4"
      : "https://apis.quran.foundation/content/api/v4",
  };
}

export function isQuranApiConfigured() {
  return Boolean(process.env.QURAN_CLIENT_ID && process.env.QURAN_CLIENT_SECRET);
}

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) {
    return cachedToken;
  }

  const clientId = process.env.QURAN_CLIENT_ID;
  const clientSecret = process.env.QURAN_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const { oauthUrl } = getEndpoints();
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await fetch(oauthUrl, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials&scope=content.quran.read content.translations.read content.tafsirs.read content.audio.read",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Quran OAuth error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in || 3600) * 1000;
  return cachedToken;
}

function stripHtmlTags(str = "") {
  return str
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function buildFallbackAudioUrl(verseKey = "") {
  const parts = String(verseKey).split(":");
  if (parts.length !== 2) return null;
  const surah = parts[0].padStart(3, "0");
  const ayah = parts[1].padStart(3, "0");
  return `https://verses.quran.com/Alafasy/mp3/${surah}${ayah}.mp3`;
}

function resolveAudioUrl(audioObj, verseKey) {
  const raw = audioObj?.url;
  if (!raw) return buildFallbackAudioUrl(verseKey);
  if (raw.startsWith("http")) return raw;
  return `https://verses.quran.com/${raw.replace(/^\/+/, "")}`;
}

/**
 * Fetches a verified verse (Uthmani Arabic + Clear Quran translation + Alafasy audio) by key, e.g. "94:6".
 */
export async function fetchVerseByKey(verseKey, translationId = 131) {
  if (!isQuranApiConfigured()) return null;

  const token = await getAccessToken();
  const { apiBase } = getEndpoints();

  const url = `${apiBase}/verses/by_key/${encodeURIComponent(verseKey)}?fields=text_uthmani&translations=${translationId}&audio=7`;
  const res = await fetch(url, {
    headers: {
      "x-auth-token": token,
      "x-client-id": process.env.QURAN_CLIENT_ID,
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Quran API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const verse = data?.verse;
  if (!verse) return null;

  const localFallback = getLocalVerseByKey(verse.verse_key || verseKey);
  const apiTranslation = stripHtmlTags(verse.translations?.[0]?.text || "");

  return {
    verseKey: verse.verse_key,
    source: localFallback ? `${localFallback.surahName} ${localFallback.verseKey}` : verse.verse_key,
    arabic: verse.text_uthmani || localFallback?.arabic || "",
    translation: apiTranslation || localFallback?.translation || "",
    translator: apiTranslation
      ? (verse.translations?.[0]?.resource_name || "Dr. Mustafa Khattab, The Clear Quran")
      : (localFallback ? "Saheeh International (Local Verified DB)" : ""),
    audioUrl: resolveAudioUrl(verse.audio, verse.verse_key),
    verified: true,
  };
}

const tafsirCache = new Map();

function normalizeArabicWithMap(str = "") {
  let norm = "";
  const map = [];
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (/[\u064B-\u065F\u0670\u0640\u0610-\u061A\u06D6-\u06ED]/.test(ch)) continue;
    let mapped = ch;
    if (/[أإآٱ]/.test(ch)) mapped = "ا";
    else if (ch === "ى") mapped = "ي";
    else if (ch === "ة") mapped = "ه";
    norm += mapped;
    map.push(i);
  }
  return { norm, map };
}

function normalizeArabicSimple(str = "") {
  return normalizeArabicWithMap(str).norm.replace(/[^\u0621-\u064A\s]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Deterministically retrieves the slice of a multi-verse Tafsir Ibn Kathir passage
 * that directly discusses `verseKey` (matching Arabic verse quotes first, then English keywords).
 */
export function extractRelevantTafsirPassage(rawText = "", verseKey = "", maxChars = 2800) {
  const clean = String(rawText || "").trim();
  if (!clean) return "";
  if (clean.length <= maxChars) return clean;

  const localVerse = verseKey ? getLocalVerseByKey(verseKey) : null;
  const ayahNum = String(verseKey || "").split(":")[1] || "";

  // 1) Try exact Arabic 2-3 word phrase anchor from the target verse
  let bestAnchor = -1;
  if (localVerse?.arabic) {
    const { norm: normTafsir, map } = normalizeArabicWithMap(clean);
    const arWords = normalizeArabicSimple(localVerse.arabic)
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    const phrases = [];
    for (let len = Math.min(4, arWords.length); len >= 2; len--) {
      for (let i = 0; i <= arWords.length - len; i++) {
        phrases.push(arWords.slice(i, i + len).join(" "));
      }
    }

    for (const phrase of phrases) {
      const idx = normTafsir.indexOf(phrase);
      if (idx !== -1 && map[idx] !== undefined) {
        bestAnchor = map[idx];
        break;
      }
    }
  }

  // 2) Fallback: sliding-window scoring using Arabic tokens, English translation keywords, and ayah number
  if (bestAnchor === -1) {
    const enStop = new Set(["the", "and", "that", "this", "with", "from", "have", "will", "for", "are", "who", "you", "they", "their", "your", "upon", "into", "them", "been", "what", "when", "then", "allah", "lord"]);
    const enTokens = String(localVerse?.translation || "")
      .toLowerCase()
      .replace(/[^a-z\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !enStop.has(w));
    const arTokens = normalizeArabicSimple(localVerse?.arabic || "")
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    const winSize = 1400;
    const step = 350;
    let bestScore = -1;
    let bestStart = 0;

    for (let start = 0; start < clean.length; start += step) {
      const slice = clean.slice(start, start + winSize);
      const lowerSlice = slice.toLowerCase();
      const normArSlice = normalizeArabicSimple(slice);
      let score = 0;

      for (const tok of arTokens) {
        if (normArSlice.includes(tok)) score += 6;
      }
      for (const tok of enTokens) {
        if (lowerSlice.includes(tok)) score += 2;
      }
      if (ayahNum && new RegExp(`\\(${ayahNum}\\.|\\bayah\\s+${ayahNum}\\b`, "i").test(slice)) {
        score += 4;
      }

      if (score > bestScore) {
        bestScore = score;
        bestStart = start;
      }
    }
    bestAnchor = bestStart;
  }

  // Snap window cleanly around bestAnchor
  let start = Math.max(0, bestAnchor - 180);
  if (start > 0) {
    const prevBreak = clean.lastIndexOf(". ", start + 120);
    if (prevBreak !== -1 && prevBreak >= start - 140 && prevBreak < bestAnchor) {
      start = prevBreak + 2;
    }
  }
  let end = Math.min(clean.length, start + maxChars);
  if (end < clean.length) {
    const nextBreak = clean.lastIndexOf(". ", end);
    if (nextBreak > start + Math.floor(maxChars * 0.55)) {
      end = nextBreak + 1;
    }
  }

  return clean.slice(start, end).trim();
}

/**
 * Fetches Tafsir Ibn Kathir (Abridged) via UmmahAPI for a specific verseKey (e.g. "91:9").
 */
export async function fetchTafsirByKey(verseKey) {
  if (!verseKey) return null;
  const parts = String(verseKey).trim().split(":");
  if (parts.length !== 2) return null;
  const surah = Number(parts[0]);
  const ayah = Number(parts[1]);
  if (!Number.isInteger(surah) || !Number.isInteger(ayah) || surah < 1 || surah > 114 || ayah < 1) {
    return null;
  }

  const normalizedKey = `${surah}:${ayah}`;
  if (tafsirCache.has(normalizedKey)) {
    return tafsirCache.get(normalizedKey);
  }

  const headers = {};
  if (process.env.UMMAH_API_KEY) {
    headers["X-API-Key"] = process.env.UMMAH_API_KEY;
  }

  const url = `https://ummahapi.com/api/tafsir/ibn_kathir/surah/${surah}/ayah/${ayah}`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`UmmahAPI Tafsir error (${res.status}): ${errText}`);
  }

  const payload = await res.json();
  const tafsirObj = payload?.data?.tafsir;
  const rawText = typeof tafsirObj === "string" ? tafsirObj : tafsirObj?.text || "";
  const cleanText = stripHtmlTags(rawText);
  if (!cleanText) return null;

  const result = {
    verseKey: payload?.data?.verse_key || normalizedKey,
    resourceName: tafsirObj?.name || "Tafsir Ibn Kathir (Abridged)",
    text: cleanText,
  };
  tafsirCache.set(normalizedKey, result);
  return result;
}

/**
 * Extracts a Surah:Ayah key (e.g. "94:6" or "13:28") from AI reflection text.
 */
export function extractVerseKey(text = "") {
  // Match explicit numeric verse keys like 94:6, 13:28, or 94:5-6 (takes first ayah)
  const directMatch = text.match(/\b(\d{1,3}):(\d{1,3})(?:\s*[-–]\s*\d{1,3})?\b/);
  if (directMatch) {
    const surah = Number(directMatch[1]);
    const ayah = Number(directMatch[2]);
    if (surah >= 1 && surah <= 114 && ayah >= 1) {
      return `${surah}:${ayah}`;
    }
  }

  // Fallback: match Surah name + chapter:verse or verse
  const lower = text.toLowerCase();
  for (const [name, num] of Object.entries(SURAH_NAME_TO_NUMBER)) {
    const idx = lower.indexOf(name);
    if (idx !== -1) {
      const after = lower.slice(idx + name.length, idx + name.length + 20);
      const ayahMatch = after.match(/(?:ayah|verse|:|\s)\s*(\d{1,3})/i);
      if (ayahMatch) {
        return `${num}:${ayahMatch[1]}`;
      }
    }
  }

  return null;
}

const QUESTION_TOPIC_VERSES = [
  {
    keywords: ["soften", "soft", "softening", "hard heart", "numb heart", "melts", "relax at the remembrance"],
    verse: {
      key: "39:23",
      source: "Az-Zumar 39:23",
      theme: "Līn al-Qalb · Softening of Hearts by the Qur'an",
      arabic: "ٱللَّهُ نَزَّلَ أَحْسَنَ ٱلْحَدِيثِ كِتَـٰبًا مُّتَشَـٰبِهًا مَّثَانِىَ تَقْشَعِرُّ مِنْهُ جُلُودُ ٱلَّذِينَ يَخْشَوْنَ رَبَّهُمْ ثُمَّ تَلِينُ جُلُودُهُمْ وَقُلُوبُهُمْ إِلَىٰ ذِكْرِ ٱللَّهِ",
      translation: "Allah has sent down the best statement: a consistent Book wherein is reiteration. The skins shiver therefrom of those who fear their Lord; then their skins and their hearts relax at the remembrance of Allah.",
    },
  },
  {
    keywords: ["hardened", "hardness", "khushu", "submissive heart", "neglected heart", "cold heart", "soften", "soft", "hard heart"],
    verse: {
      key: "57:16",
      source: "Al-Hadid 57:16",
      theme: "Khushū‘ al-Qalb · Humility Before Truth",
      arabic: "أَلَمْ يَأْنِ لِلَّذِينَ ءَامَنُوٓا۟ أَن تَخْشَعَ قُلُوبُهُمْ لِذِكْرِ ٱللَّهِ وَمَا نَزَلَ مِنَ ٱلْحَقِّ",
      translation: "Has the time not come for those who have believed that their hearts should become humbly submissive at the remembrance of Allah and what has come down of the truth?",
    },
  },
  {
    keywords: ["waswas", "intrusive", "whisper", "satan", "shaytan"],
    verse: { key: "7:200", source: "Al-A'raf 7:200", theme: "Isti‘ādhah · Refuge From Whispers", arabic: "وَإِمَّا يَنزَغَنَّكَ مِنَ الشَّيْطَانِ نَزْغٌ فَاسْتَعِذْ بِاللَّهِ", translation: "And if an evil suggestion comes to you from Satan, then seek refuge in Allah." },
  },
  {
    keywords: ["envy", "jealous", "jealousy", "hasad", "compare", "comparison"],
    verse: { key: "113:5", source: "Al-Falaq 113:5", theme: "Al-Ḥasad · Refuge From Envy", arabic: "وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ", translation: "And from the evil of an envier when he envies." },
  },
  {
    keywords: ["parent", "parents", "mother", "father", "mom", "dad", "family", "kin"],
    verse: { key: "17:23", source: "Al-Isra 17:23", theme: "Birr al-Wālidayn · Mercy With Parents", arabic: "وَقَضَىٰ رَبُّكَ أَلَّا تَعْبُدُوا إِلَّا إِيَّاهُ وَبِالْوَالِدَيْنِ إِحْسَانًا", translation: "And your Lord has decreed that you worship none but Him, and to parents, good treatment." },
  },
  {
    keywords: ["spouse", "marriage", "husband", "wife", "partner"],
    verse: { key: "30:21", source: "Ar-Rum 30:21", theme: "Mawaddah & Raḥmah · Tranquility & Mercy", arabic: "وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً", translation: "And He placed between you affection and mercy." },
  },
  {
    keywords: ["guilt", "sin", "shame", "ashamed", "repent", "tawbah", "forgive", "relapse", "mistake", "pray again"],
    verse: { key: "39:53", source: "Az-Zumar 39:53", theme: "At-Tawbah & Ar-Raḥmah · Mercy & Return", arabic: "قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ", translation: "Say, O My servants who have transgressed against themselves: do not despair of the mercy of Allah." },
  },
  {
    keywords: ["patient", "patience", "sabr", "salah", "pray", "prayer", "endure", "persevere", "perseverance", "trial", "test", "friend"],
    verse: { key: "2:153", source: "Al-Baqarah 2:153", theme: "Aṣ-Ṣabr waṣ-Ṣalāh · Patience & Prayer", arabic: "يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ", translation: "O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient." },
  },
  {
    keywords: ["grief", "sad", "cry", "tears", "loss", "lost", "heartbreak", "bereaved", "bereavement", "hurt"],
    verse: { key: "93:3", source: "Ad-Duha 93:3", theme: "Ar-Raḥmah · Emotional Consolation", arabic: "مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ", translation: "Your Lord has not abandoned you, nor has He become displeased." },
  },
  {
    keywords: ["angry", "anger", "mad", "temper", "rage", "frustrated", "frustration", "irritated", "irritation"],
    verse: { key: "3:134", source: "Ali 'Imran 3:134", theme: "Kaẓm al-Ghayẓ · Emotional Regulation", arabic: "وَالْكَاظِمِينَ الْغَيْظَ وَالْعَافِينَ عَنِ النَّاسِ", translation: "Those who restrain anger and pardon people—and Allah loves the doers of good." },
  },
  {
    keywords: ["lonely", "alone", "isolated", "unheard", "distant", "nobody"],
    verse: { key: "50:16", source: "Qaf 50:16", theme: "Al-Qurb · Allah's Nearness", arabic: "وَنَحْنُ أَقْرَبُ إِلَيْهِ مِنْ حَبْلِ الْوَرِيدِ", translation: "And We are closer to him than his jugular vein." },
  },
  {
    keywords: ["overwhelm", "overwhelmed", "overwhelming", "burden", "burnout", "exhaust", "exhausted", "tired", "numb", "capacity", "too much"],
    verse: { key: "2:286", source: "Al-Baqarah 2:286", theme: "Al-Wus‘ · Psychological Capacity", arabic: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", translation: "Allah does not burden a soul beyond what it can bear." },
  },
  {
    keywords: ["fear", "afraid", "panic", "uncertain", "future", "overthink", "worry", "anxious", "anxiety", "control", "outcome", "tawakkul"],
    verse: { key: "65:3", source: "At-Talaq 65:3", theme: "At-Tawakkul · Sacred Reliance", arabic: "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ", translation: "And whoever relies upon Allah—then He is sufficient for them." },
  },
  {
    keywords: ["salawat", "darood", "blessings upon the prophet", "blessing upon him"],
    verse: { key: "33:56", source: "Al-Ahzab 33:56", theme: "Aṣ-Ṣalawāt · Blessings Upon the Prophet ﷺ", arabic: "إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ ۚ يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا", translation: "Indeed, Allah confers blessing upon the Prophet, and His angels [ask Him to do so]. O you who have believed, ask [Allah to confer] blessing upon him and ask [Allah to grant him] peace." },
  },
  {
    keywords: ["grateful", "gratitude", "shukr", "blessing", "blessings", "thankful", "alhamdulillah", "increase"],
    verse: { key: "14:7", source: "Ibrahim 14:7", theme: "Ash-Shukr · Gratitude & Increase", arabic: "لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ", translation: "If you are grateful, I will surely increase you in favor." },
  },
  {
    keywords: ["calm", "peace", "serene", "sakinah", "doomscroll", "night", "restless", "sleep", "sleeping", "insomnia", "nightmare", "remembrance", "dhikr"],
    verse: { key: "13:28", source: "Ar-Ra'd 13:28", theme: "Iṭmi’nān al-Qalb · Heart Serenity", arabic: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", translation: "Surely in the remembrance of Allah do hearts find comfort." },
  },
  {
    keywords: ["gentle", "gentleness", "harsh", "compassion", "self-compassion", "mercy to myself"],
    verse: { key: "3:159", source: "Ali 'Imran 3:159", theme: "Ar-Rifq · Prophetic Gentleness", arabic: "فَبِمَا رَحْمَةٍ مِّنَ اللَّهِ لِنتَ لَهُمْ", translation: "So by mercy from Allah, you were lenient with them." },
  },
];

function matchesWholeWord(text = "", kw = "") {
  const escaped = String(kw).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

async function hydratePickedVerse(picked) {
  const localVerse = picked?.key ? getLocalVerseByKey(picked.key) : null;

  let liveVerse = null;
  let tafsirSnippet = "";
  if (isQuranApiConfigured() && picked?.key) {
    const [verseRes, tafsirRes] = await Promise.allSettled([
      fetchVerseByKey(picked.key),
      fetchTafsirByKey(picked.key),
    ]);
    if (verseRes.status === "fulfilled" && verseRes.value) {
      liveVerse = verseRes.value;
    }
    if (tafsirRes.status === "fulfilled" && tafsirRes.value?.text) {
      tafsirSnippet = tafsirRes.value.text.slice(0, 320).trim();
    }
  }

  if (liveVerse) {
    return {
      ...liveVerse,
      translation: liveVerse.translation || picked.translation || localVerse?.translation,
      source: picked.source || (localVerse ? `${localVerse.surahName} ${localVerse.verseKey}` : picked.key),
      theme: picked.theme,
      tafsirSnippet,
    };
  }

  return {
    verseKey: picked.key,
    source: picked.source || (localVerse ? `${localVerse.surahName} ${localVerse.verseKey}` : picked.key),
    theme: picked.theme,
    arabic: localVerse?.arabic || picked.arabic,
    translation: picked.translation || localVerse?.translation,
    audioUrl: buildFallbackAudioUrl(picked.key),
    tafsirSnippet,
    verified: Boolean(localVerse),
  };
}

/**
 * Selects 1-2 question-appropriate Ayahs and enriches them via local DB + Quran Foundation API.
 */
export async function getVerifiedAyahsForQuestion(question = "", moodContext = "", maxVerses = 2) {
  const qText = String(question || "").toLowerCase();
  const moodText = String(moodContext || "").toLowerCase();
  const asksPluralVerses = /\b(verses|ayat|ayahs)\b/i.test(qText);

  const scored = QUESTION_TOPIC_VERSES.map((entry, idx) => {
    const qHits = entry.keywords.reduce((acc, kw) => (matchesWholeWord(qText, kw) ? acc + 2 : acc), 0);
    const mHits = entry.keywords.reduce((acc, kw) => (matchesWholeWord(moodText, kw) ? acc + 0.5 : acc), 0);
    return { entry, qHits, score: qHits + mHits, idx };
  })
    .filter((x) => x.qHits > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  let pickedList = [];
  if (scored.length > 0) {
    pickedList.push(scored[0].entry.verse);
    if (maxVerses > 1 && scored[1] && (asksPluralVerses || scored[1].qHits >= 4)) {
      pickedList.push(scored[1].entry.verse);
    }
  } else {
    const hybridQuranHits = await searchQuranHybrid(question || moodContext, asksPluralVerses ? maxVerses : 1);
    if (hybridQuranHits.length > 0) {
      pickedList = hybridQuranHits.slice(0, maxVerses);
    }
  }

  if (pickedList.length === 0) {
    const fallbackMood = moodContext || "Anxious";
    const list = getCuratedVersesForMood(fallbackMood);
    if (list[0]) pickedList.push(list[0]);
  }

  const deduped = [];
  const seenKeys = new Set();
  for (const v of pickedList) {
    if (!v?.key || seenKeys.has(v.key)) continue;
    seenKeys.add(v.key);
    deduped.push(v);
  }

  return Promise.all(deduped.slice(0, maxVerses).map(hydratePickedVerse));
}

/**
 * Selects a question-appropriate Ayah and enriches it live via Quran Foundation API
 * (Arabic, Clear Quran translation, audio URL, and optional Tafsir snippet).
 */
export async function getVerifiedAyahForQuestion(question = "", moodContext = "") {
  const verses = await getVerifiedAyahsForQuestion(question, moodContext, 1);
  return verses[0] || null;
}

export function getCuratedVersesForMood(mood = "neutral") {
  const normalizedMood = MOOD_ALIASES[mood] || mood;
  return CURATED_MOOD_VERSES[normalizedMood] || CURATED_MOOD_VERSES.neutral;
}

/**
 * Returns a mood-appropriate Ayah of the Day, using Quran Foundation API if configured,
 * or falling back cleanly to curated local verse data.
 */
export async function getMoodAyah(mood = "neutral") {
  const normalizedMood = MOOD_ALIASES[mood] || mood;
  const list = CURATED_MOOD_VERSES[normalizedMood] || CURATED_MOOD_VERSES.neutral;
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  const picked = list[dayIndex % list.length];

  if (isQuranApiConfigured()) {
    try {
      const live = await fetchVerseByKey(picked.key);
      if (live) {
        return {
          ...live,
          translation: live.translation || picked.translation,
          source: picked.source,
          theme: picked.theme,
        };
      }
    } catch (err) {
      console.warn("⚠️ Quran Foundation API fallback triggered:", err.message);
    }
  }

  return {
    verseKey: picked.key,
    source: picked.source,
    theme: picked.theme,
    arabic: picked.arabic,
    translation: picked.translation,
    audioUrl: buildFallbackAudioUrl(picked.key),
    verified: false,
  };
}
