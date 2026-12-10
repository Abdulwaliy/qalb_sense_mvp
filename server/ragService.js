// server/ragService.js
// Standard Semantic Vector RAG using Gemini embeddings (gemini-embedding-001),
// article chunking, bounded SHA-256-keyed TTL vector caching, and cosine similarity with keyword fallback.

import crypto from "crypto";

const EMBED_MODEL = "gemini-embedding-001";
const MAX_CACHE_ENTRIES = 250;
const CORPUS_CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutes for static blog/corpus chunks
const embeddingCache = new Map(); // sha256(text) -> { vec, expiresAt }

function hashCacheKey(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function getCachedEmbedding(hashKey) {
  const entry = embeddingCache.get(hashKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    embeddingCache.delete(hashKey);
    return null;
  }
  // Refresh LRU order
  embeddingCache.delete(hashKey);
  embeddingCache.set(hashKey, entry);
  return entry.vec;
}

function setCachedEmbedding(hashKey, vec, ttlMs = CORPUS_CACHE_TTL_MS) {
  if (embeddingCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = embeddingCache.keys().next().value;
    if (oldestKey !== undefined) embeddingCache.delete(oldestKey);
  }
  embeddingCache.set(hashKey, { vec, expiresAt: Date.now() + ttlMs });
}

function cosineSimilarity(a = [], b = []) {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom ? dot / denom : 0;
}

async function embedText(text, useCache = true) {
  const normalized = String(text || "").trim();
  if (!normalized) return null;

  // Never store raw user text as a cache key; hash with SHA-256 and only cache when explicitly enabled.
  const cacheKey = useCache ? hashCacheKey(normalized) : null;
  if (cacheKey) {
    const cached = getCachedEmbedding(cacheKey);
    if (cached) return cached;
  }
  if (!process.env.GEMINI_API_KEY) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:embedContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: { parts: [{ text: normalized.slice(0, 2000) }] },
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Gemini embedding error (${res.status})`);
  }

  const data = await res.json();
  const vec = data?.embedding?.values;
  if (!Array.isArray(vec) || !vec.length) return null;

  if (cacheKey) {
    setCachedEmbedding(cacheKey, vec, CORPUS_CACHE_TTL_MS);
  }
  return vec;
}

/**
 * Splits each Tazkiyah blog article into semantic chunks:
 * 1) Overview + Key Takeaways chunk
 * 2) One chunk per article section (heading + body)
 */
export function chunkBlogs(blogs = []) {
  const chunks = [];
  for (const blog of blogs) {
    const takeawaysText = Array.isArray(blog.keyTakeaways)
      ? blog.keyTakeaways.join(" ")
      : "";
    chunks.push({
      id: `${blog.slug}::overview`,
      slug: blog.slug,
      title: blog.title,
      category: blog.category || "Tazkiyah",
      excerpt: blog.excerpt || "",
      linkedMoods: Array.isArray(blog.linkedMoods) ? blog.linkedMoods : [],
      sectionHeading: "Overview & Key Takeaways",
      text: `${blog.title}. Category: ${blog.category}. ${blog.excerpt || ""} ${takeawaysText}`.trim(),
    });

    if (Array.isArray(blog.sections)) {
      blog.sections.forEach((sec, idx) => {
        const bodyText = Array.isArray(sec.body) ? sec.body.join(" ") : String(sec.body || "");
        if (!bodyText.trim()) return;
        chunks.push({
          id: `${blog.slug}::sec-${idx}`,
          slug: blog.slug,
          title: blog.title,
          category: blog.category || "Tazkiyah",
          excerpt: blog.excerpt || "",
          linkedMoods: Array.isArray(blog.linkedMoods) ? blog.linkedMoods : [],
          sectionHeading: sec.heading || `Section ${idx + 1}`,
          text: `${blog.title} — ${sec.heading || ""}: ${bodyText}`.trim(),
        });
      });
    }
  }
  return chunks;
}

/**
 * Retrieves the best unread blog article & matching section chunk via
 * Gemini vector cosine similarity (+ fallback to keyword/tag matching if needed).
 */
export async function retrieveSemanticBlogRecommendation({
  blogs = [],
  readSlugs = [],
  topMoods = [],
  journalSummary = "",
}) {
  if (!Array.isArray(blogs) || blogs.length === 0) {
    return { recommendedBlog: null, retrievedChunks: [], retrievalMode: "none" };
  }

  const readSet = new Set(readSlugs);
  const unreadBlogs = blogs.filter((b) => !readSet.has(b.slug));
  const targetBlogs = unreadBlogs.length > 0 ? unreadBlogs : blogs;
  const chunks = chunkBlogs(targetBlogs);

  const moodText = topMoods.map((m) => `${m.mood} (${m.count}x)`).join(", ");
  const queryText = `User's 7-day heart states: ${moodText || "mixed"}. Recent journal themes: ${journalSummary || "seeking spiritual peace and consistency."}`;

  try {
    if (process.env.GEMINI_API_KEY) {
      const queryVec = await embedText(queryText, false);
      if (queryVec) {
        const chunkVecs = await Promise.all(chunks.map((c) => embedText(c.text, true)));
        const topMoodLower = topMoods.map((m) => String(m.mood).toLowerCase());

        const scored = chunks
          .map((chunk, i) => {
            const vec = chunkVecs[i];
            const sim = vec ? cosineSimilarity(queryVec, vec) : 0;
            const moodBoost = chunk.linkedMoods.some((lm) =>
              topMoodLower.includes(String(lm).toLowerCase())
            )
              ? 0.06
              : 0;
            return { chunk, score: sim + moodBoost, similarity: sim };
          })
          .sort((a, b) => b.score - a.score);

        const top = scored[0]?.chunk;
        if (top) {
          return {
            recommendedBlog: {
              slug: top.slug,
              title: top.title,
              category: top.category,
              excerpt: top.excerpt,
              matchedSection: top.sectionHeading,
              similarity: Number((scored[0].similarity || 0).toFixed(3)),
            },
            retrievedChunks: scored.slice(0, 2).map((s) => ({
              slug: s.chunk.slug,
              title: s.chunk.title,
              sectionHeading: s.chunk.sectionHeading,
              snippet: s.chunk.text.slice(0, 320),
            })),
            retrievalMode: "semantic-vector",
          };
        }
      }
    }
  } catch (err) {
    console.warn("⚠️ Semantic RAG embedding fallback to keyword:", err.message);
  }

  // Fallback keyword/mood/topic scoring (used only if Gemini embeddings are unavailable)
  const STOP_WORDS = new Set([
    "the", "and", "for", "that", "this", "with", "from", "have", "your", "about",
    "into", "what", "when", "where", "which", "while", "been", "being", "their",
    "there", "they", "them", "then", "than", "also", "just", "more", "some", "very",
    "feel", "feeling", "felt", "week", "days", "recent", "user", "heart", "states",
    "journal", "themes", "mixed", "seeking", "spiritual", "peace", "consistency",
  ]);
  const TOPIC_CLUSTERS = [
    {
      queryRx: /\b(anxi|worry|overthink|panic|fear|uncertain|restless|stress|qalaq)\b/i,
      chunkRx: /\b(sakinah|sakīnah|tawakkul|qalb|peace|calm|tranquil|trust|anchor|worry|fear)\b/i,
      weight: 3,
    },
    {
      queryRx: /\b(guilt|shame|sin|mistake|repent|tawbah|forgive|prayer|salah|nafs|purif)\b/i,
      chunkRx: /\b(tazkiyah|muhasabah|muḥāsabah|nafs|takhliyah|tahliyah|taḥliyah|tawbah|purif|repent)\b/i,
      weight: 3,
    },
    {
      queryRx: /\b(sad|grief|heavy|numb|low|constric|tight|empty|tears|loss|fluctuat)\b/i,
      chunkRx: /\b(qabd|qabḍ|bast|basṭ|qalb|turn|fluctuat|heaviness|patience|sabr|hope|mercy)\b/i,
      weight: 3,
    },
    {
      queryRx: /\b(burnout|exhaust|tired|consisten|habit|steady|disciplin|worship|focus|distract)\b/i,
      chunkRx: /\b(istiqamah|istiqāmah|steady|consisten|worship|remembrance|dhikr|daily|rhythm)\b/i,
      weight: 3,
    },
    {
      queryRx: /\b(anger|angry|envy|jealous|hasad|pride|arrogance|family|spouse|relationship|character)\b/i,
      chunkRx: /\b(character|akhlaq|akhlāq|envy|arrogance|humility|gentleness|heart|disease)\b/i,
      weight: 3,
    },
  ];

  const lowerQuery = queryText.toLowerCase();
  const queryTokens = Array.from(
    new Set(
      lowerQuery
        .replace(/[^a-z0-9\s'-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
    )
  );
  const topMoodLower = topMoods.map((m) => String(m.mood).toLowerCase());

  const scoredFallback = chunks
    .map((chunk) => {
      let score = 0;
      const lowerChunk = chunk.text.toLowerCase();
      const lowerMeta = `${chunk.title} ${chunk.category} ${chunk.sectionHeading}`.toLowerCase();

      if (chunk.linkedMoods.some((lm) => topMoodLower.includes(String(lm).toLowerCase()))) {
        score += 4;
      }
      for (const m of topMoodLower) {
        if (lowerMeta.includes(m)) score += 3;
        else if (lowerChunk.includes(m)) score += 2;
      }
      for (const token of queryTokens) {
        if (lowerMeta.includes(token)) score += 1.5;
        else if (lowerChunk.includes(token)) score += 0.6;
      }
      for (const cluster of TOPIC_CLUSTERS) {
        if (cluster.queryRx.test(lowerQuery) && cluster.chunkRx.test(lowerChunk)) {
          score += cluster.weight;
        }
      }
      return { chunk, score };
    })
    .sort((a, b) => b.score - a.score);

  const best = scoredFallback[0]?.chunk || chunks[0];
  return {
    recommendedBlog: best
      ? {
          slug: best.slug,
          title: best.title,
          category: best.category,
          excerpt: best.excerpt,
          matchedSection: best.sectionHeading,
        }
      : null,
    retrievedChunks: best
      ? [
          {
            slug: best.slug,
            title: best.title,
            sectionHeading: best.sectionHeading,
            snippet: best.text.slice(0, 320),
          },
        ]
      : [],
    retrievalMode: "keyword-fallback",
  };
}
