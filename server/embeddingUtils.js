// Shared 768-dim Gemini embedding, modern-to-classical query expansion,
// local weighted lexical scoring, and Reciprocal Rank Fusion (RRF) helpers.

export const EMBED_DIM = 768;
const EMBED_MODEL = "gemini-embedding-001";
const queryVectorCache = new Map();

const QUERY_EXPANSION_RULES = [
  { pattern: /\b(doomscroll|scroll|phone|screen|social media|distract|waste time|procrastinat|lazy|sloth)\b/i, terms: ["laziness", "helplessness", "time", "heedless", "vain", "moderation", "consistency"] },
  { pattern: /\b(burnout|burnt out|exhaust|drain|fatigue|overwhelm|numb|too much|collapse)\b/i, terms: ["ease", "moderation", "burden", "weakness", "helpless", "strength", "consistency", "rest"] },
  { pattern: /\b(anxious|anxiety|worry|worried|panic|overthink|what if|uncertain|stress|tense|future)\b/i, terms: ["worry", "grief", "hamm", "hazan", "refuge", "trust", "rely", "sufficient", "peace"] },
  { pattern: /\b(intrusive|waswas|whisper|doubt|obsess|bad thought)\b/i, terms: ["whisper", "whispers", "satan", "shaytan", "refuge", "heart", "doubt"] },
  { pattern: /\b(shame|ashamed|guilt|guilty|self[- ]hate|sin|sinned|relapse|slip|fallback|forgive|repent|tawbah|pray again)\b/i, terms: ["repent", "repentance", "forgiveness", "forgive", "mercy", "purify", "ablution", "good deed"] },
  { pattern: /\b(imposter|not good enough|inadequate|compare|comparison|envy|jealous|jealousy|hasad)\b/i, terms: ["envy", "jealousy", "contentment", "sincerity", "intention", "favor", "blessing"] },
  { pattern: /\b(lonely|alone|isolated|unheard|abandoned|nobody cares|rejected)\b/i, terms: ["near", "closer", "prostration", "companion", "stranger", "remember", "invocation"] },
  { pattern: /\b(grief|grieving|sad|sorrow|cry|crying|tears|loss|died|death|heartbreak|affliction)\b/i, terms: ["grief", "tears", "affliction", "calamity", "patience", "reward", "thorn", "return"] },
  { pattern: /\b(angry|anger|mad|rage|temper|snap|yell|irritated|frustrat|unfair)\b/i, terms: ["angry", "anger", "restrain", "forgive", "pardon", "strong", "gentle", "gentleness"] },
  { pattern: /\b(parent|parents|mother|father|mom|dad|family|spouse|marriage|husband|wife|argument|conflict)\b/i, terms: ["parents", "kindness", "mercy", "family", "kinship", "gentle", "gentleness", "ties"] },
  { pattern: /\b(money|debt|job|career|rent|bills|provision|rizq|unemployed|fail|failure)\b/i, terms: ["debt", "provision", "sufficiency", "trust", "effort", "benefit", "relief"] },
  { pattern: /\b(sleep|insomnia|night|nightmare|awake|restless)\b/i, terms: ["sleep", "bed", "night", "refuge", "tranquility", "remembrance"] },
  { pattern: /\b(backbit|gossip|rumor|critic|judg|arrogant|pride|ego)\b/i, terms: ["backbite", "tongue", "humble", "humility", "arrogance", "conceal", "honor"] },
];

const GENERIC_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "what", "how", "when", "why",
  "does", "did", "can", "could", "should", "would", "will", "are", "was", "were", "been",
  "feel", "feeling", "feels", "felt", "allah", "islam", "islamic", "sunnah", "prophetic",
  "prophet", "quran", "heart", "soul", "mind", "myself", "yourself", "others", "someone",
  "people", "person", "toward", "towards", "about", "into", "over", "after", "before",
  "between", "against", "purify", "help", "overcome", "deal", "handle", "cope", "make",
  "want", "need", "find", "stop", "start", "begin", "keep", "stay", "still", "more",
  "most", "much", "many", "even", "being", "their", "them", "they", "there", "here",
]);

/**
 * Expands a modern user question into clean search tokens + classical domain terms
 * for FTS5 BM25 and local semantic scoring.
 */
export function expandModernQueryTerms(question = "") {
  const q = String(question || "").trim();
  const baseTokens = q
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !GENERIC_STOPWORDS.has(w));

  const expanded = new Set(baseTokens);
  for (const rule of QUERY_EXPANSION_RULES) {
    if (rule.pattern.test(q)) {
      for (const term of rule.terms) {
        expanded.add(term);
      }
    }
  }

  return {
    baseTokens,
    expandedTokens: Array.from(expanded).slice(0, 12),
    vectorText: expanded.size > baseTokens.length
      ? `${q} (${Array.from(expanded).slice(0, 8).join(", ")})`
      : q,
  };
}

/**
 * Generates a 768-dim normalized query embedding via Gemini API (cached in memory).
 */
export async function embedQueryText(text) {
  const key = String(text || "").trim().slice(0, 600);
  if (!key || !process.env.GEMINI_API_KEY) return null;

  if (queryVectorCache.has(key)) {
    return queryVectorCache.get(key);
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:embedContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outputDimensionality: EMBED_DIM,
        content: { parts: [{ text: key }] },
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;

    const data = await res.json();
    const vals = data?.embedding?.values;
    if (!Array.isArray(vals) || vals.length !== EMBED_DIM) return null;

    const vec = new Float32Array(vals);
    if (queryVectorCache.size >= 250) {
      const oldestKey = queryVectorCache.keys().next().value;
      queryVectorCache.delete(oldestKey);
    }
    queryVectorCache.set(key, vec);
    return vec;
  } catch {
    return null;
  }
}

/**
 * Computes cosine similarity between a Float32Array query vector and a SQLite BLOB Float32 buffer.
 */
export function cosineSimFromBlob(queryVec, blobBytes) {
  if (!queryVec || !blobBytes || blobBytes.byteLength !== queryVec.byteLength) return 0;
  const candidate = new Float32Array(
    blobBytes.buffer,
    blobBytes.byteOffset,
    blobBytes.byteLength / 4
  );

  let dot = 0;
  let normQ = 0;
  let normC = 0;
  for (let i = 0; i < queryVec.length; i++) {
    const q = queryVec[i];
    const c = candidate[i];
    dot += q * c;
    normQ += q * q;
    normC += c * c;
  }
  const denom = Math.sqrt(normQ) * Math.sqrt(normC);
  return denom ? dot / denom : 0;
}

/**
 * Merges multiple ranked lists of items via Reciprocal Rank Fusion (RRF).
 */
export function mergeRrfLists(lists = [], { k = 60, getId = (x) => x.id } = {}) {
  const scores = new Map();
  const itemById = new Map();

  for (const { items = [], weight = 1 } of lists) {
    items.forEach((item, rankIdx) => {
      const id = getId(item);
      if (id == null) return;
      if (!itemById.has(id)) itemById.set(id, item);
      const rrf = weight / (k + rankIdx + 1);
      scores.set(id, (scores.get(id) || 0) + rrf);
    });
  }

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, rrfScore]) => ({ ...itemById.get(id), rrfScore }));
}
